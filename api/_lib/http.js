/**
 * 共用 HTTP 工具（api/_lib 底下的檔案不會被 Vercel 當成路由部署）
 *
 * - 來源檢查（isAllowedOrigin）：所有 API 用同一套規則
 * - JSON 回應 + CORS 標頭（sendJson）
 * - 讀取請求內容並限制大小（readRawBody / readJsonBody，超過回 413）
 * - 有逾時的 fetch（fetchWithTimeout）
 * - 簡單的每 IP 次數限制（createRateLimiter）
 */

const { needsExtraCa, fetchWithExtraCa } = require("./extra-ca");

const BODY_LIMITS = {
  AUDIO: 2 * 1024 * 1024, // 錄音檔路由（score、speech/recognize）
  TEXT: 64 * 1024 // 一般文字路由（translate、realtime-ticket、dev-unlock）
};

class HttpError extends Error {
  /**
   * @param {number} statusCode 回給瀏覽器的狀態碼
   * @param {string} publicMessage 回給瀏覽器的簡短中文訊息
   * @param {string} [detail] 只寫進伺服器紀錄的細節
   */
  constructor(statusCode, publicMessage, detail) {
    super(detail || publicMessage);
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
  }
}

function requestOrigin(req) {
  return String((req.headers && req.headers.origin) || "").trim().replace(/\/+$/, "");
}

function extraAllowedOrigins() {
  return String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((v) => v.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function isAllowedOriginValue(origin) {
  if (!origin) return false;
  let host;
  try {
    host = new URL(origin).hostname;
  } catch (e) {
    return false;
  }
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (host === "speaking-scenarios-v2.vercel.app") return true;
  if (origin === "https://speaking-scenarios-v3.vercel.app") return true; // 來上客客庄（v3）共用這裡的 API
  if (/^speaking-scenarios-v2-[a-z0-9-]+\.vercel\.app$/.test(host)) return true;
  return extraAllowedOrigins().includes(origin);
}

/**
 * 只接受本站、Vercel 預覽網址、本機開發與 ALLOWED_ORIGINS 額外列出的來源。
 * 瀏覽器同站 GET 不會帶 Origin，這時改看瀏覽器自動加上的 Sec-Fetch-Site: same-origin。
 * 完全沒有來源資訊（例如直接用 curl 呼叫）一律拒絕。
 */
function isAllowedOrigin(req) {
  const origin = requestOrigin(req);
  if (origin) return isAllowedOriginValue(origin);
  const site = String((req.headers && req.headers["sec-fetch-site"]) || "").toLowerCase();
  return site === "same-origin";
}

function applyCors(req, res, options = {}) {
  const origin = requestOrigin(req);
  if (origin && isAllowedOriginValue(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", options.methods || "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", options.headers || "Content-Type,Authorization");
}

function sendJson(req, res, statusCode, payload, options = {}) {
  if (res.headersSent || res.writableEnded) return;
  applyCors(req, res, options);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = statusCode;
  res.end(statusCode === 204 ? "" : JSON.stringify(payload));
}

/**
 * 處理 OPTIONS 與來源檢查。回傳 true 代表已經回應，handler 應直接結束。
 */
function guardRequest(req, res, options = {}) {
  const allowed = isAllowedOrigin(req);
  if (req.method === "OPTIONS") {
    sendJson(req, res, allowed ? 204 : 403, allowed ? {} : { ok: false, error: "這個來源不允許呼叫本服務。" }, options);
    return true;
  }
  if (!allowed) {
    sendJson(req, res, 403, { ok: false, error: "這個來源不允許呼叫本服務。" }, options);
    return true;
  }
  return false;
}

async function readRawBody(req, maxBytes = BODY_LIMITS.TEXT) {
  const declared = Number(req.headers && req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new HttpError(413, "上傳內容太大。", `content-length ${declared} > ${maxBytes}`);
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new HttpError(413, "上傳內容太大。", `body exceeded ${maxBytes} bytes`);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function parseJsonText(text) {
  const raw = String(text || "").trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}

/**
 * 讀取 JSON 內容。Vercel 可能已經把 body 解析好放在 req.body，這時直接沿用並檢查大小。
 */
async function readJsonBody(req, maxBytes = BODY_LIMITS.TEXT) {
  if (req.method !== "POST") return {};
  let preParsed;
  try {
    preParsed = req.body;
  } catch (e) {
    return {}; // Vercel 解析 JSON 失敗時 getter 會丟錯
  }
  if (preParsed !== undefined && preParsed !== null) {
    if (Buffer.isBuffer(preParsed)) {
      if (preParsed.length > maxBytes) throw new HttpError(413, "上傳內容太大。");
      return parseJsonText(preParsed.toString("utf8"));
    }
    if (typeof preParsed === "string") {
      if (Buffer.byteLength(preParsed) > maxBytes) throw new HttpError(413, "上傳內容太大。");
      return parseJsonText(preParsed);
    }
    if (typeof preParsed === "object") {
      if (Buffer.byteLength(JSON.stringify(preParsed)) > maxBytes) throw new HttpError(413, "上傳內容太大。");
      return preParsed;
    }
  }
  const buffer = await readRawBody(req, maxBytes);
  return parseJsonText(buffer.toString("utf8"));
}

/**
 * 有逾時的 fetch。逾時會丟出 HttpError(504)。
 */
async function fetchWithTimeout(url, opts = {}, ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    // 長問（*.bronci.com.tw）有些主機憑證鏈不完整，要帶補上的中繼憑證連（見 extra-ca.js）
    const doFetch = needsExtraCa(url) ? fetchWithExtraCa : fetch;
    return await doFetch(url, { ...opts, signal: controller.signal });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new HttpError(504, "上游服務逾時未回應。", `timeout after ${ms} ms: ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function createRateLimiter(limit, windowMs = 60000) {
  const buckets = new Map();
  return function isRateLimited(req) {
    const ip = String((req.headers && req.headers["x-forwarded-for"]) || (req.socket && req.socket.remoteAddress) || "unknown")
      .split(",")[0]
      .trim();
    const now = Date.now();
    const recent = (buckets.get(ip) || []).filter((t) => now - t < windowMs);
    recent.push(now);
    buckets.set(ip, recent);
    if (buckets.size > 5000) buckets.clear();
    return recent.length > limit;
  };
}

/**
 * 把錯誤細節寫進伺服器紀錄，只回簡短訊息給瀏覽器。
 */
function sendError(req, res, error, tag, fallbackMessage, options) {
  console.error(`[${tag}]`, (error && error.message) || error);
  const statusCode = (error && error.statusCode) || 502;
  const message = (error && error.publicMessage) || fallbackMessage;
  sendJson(req, res, statusCode, { ok: false, error: message }, options);
}

function parseQuery(req) {
  if (req.query && typeof req.query === "object") return req.query;
  try {
    const urlObj = new URL(req.url || "", `http://${(req.headers && req.headers.host) || "localhost"}`);
    return Object.fromEntries(urlObj.searchParams);
  } catch (e) {
    return {};
  }
}

module.exports = {
  BODY_LIMITS,
  HttpError,
  isAllowedOrigin,
  applyCors,
  sendJson,
  guardRequest,
  readRawBody,
  readJsonBody,
  fetchWithTimeout,
  createRateLimiter,
  sendError,
  parseQuery
};
