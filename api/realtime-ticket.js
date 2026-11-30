/**
 * Vercel Serverless Function: /api/realtime-ticket（vercel.json 也把 /ticket 導到這裡）
 * 向客委會即時辨識服務取得 WebSocket URL 與 ticket，回傳 { url, ticket, language, provider }。
 */

const { BODY_LIMITS, HttpError, guardRequest, sendJson, sendError, readJsonBody, parseQuery } = require("./_lib/http");
const { hakkaFetch, payloadData } = require("./_lib/hakka");

const DEFAULT_HAKKA_REALTIME_URL = "https://hkrtasr.bronci.com.tw";

function baseUrlFor(language) {
  const lang = String(language || "hak").toLowerCase();
  if (lang === "zh" || lang === "mandarin") {
    return (process.env.HAKKA_REALTIME_ZH_ASR_BASE_URL || "https://zhrtasr.bronci.com.tw").replace(/\/+$/, "");
  }
  return (process.env.HAKKA_REALTIME_ASR_BASE_URL || process.env.HAKKA_REALTIME_HAK_ASR_BASE_URL || DEFAULT_HAKKA_REALTIME_URL).replace(/\/+$/, "");
}

module.exports = async function handler(req, res) {
  if (guardRequest(req, res)) return;
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return sendJson(req, res, 405, { error: "Method Not Allowed" });
  }

  try {
    const body = await readJsonBody(req, BODY_LIMITS.TEXT);
    const query = parseQuery(req);
    const language = body.language || query.language || "hak";
    const baseUrl = baseUrlFor(language);
    const response = await hakkaFetch(baseUrl, `${baseUrl}/api/v1/streaming/transcript/access-info`, { method: "GET" });
    const text = await response.text();
    let payload = {};
    try { payload = text ? JSON.parse(text) : {}; } catch (e) {}

    if (!response.ok) {
      throw new HttpError(502, "即時辨識取票失敗，請稍後再試。", `access-info HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const data = payloadData(payload);
    const url = payload.url || data.url;
    const ticket = payload.ticket || data.ticket;
    if (!url || !ticket) {
      throw new HttpError(502, "即時辨識取票失敗，請稍後再試。", `access-info missing url/ticket: ${text.slice(0, 300)}`);
    }

    return sendJson(req, res, 200, { url, ticket, language, provider: "hakka_realtime_asr" });
  } catch (error) {
    return sendError(req, res, error, "realtime-ticket", "取票服務暫時無法使用。");
  }
};
