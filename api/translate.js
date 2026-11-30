/**
 * Vercel Serverless Function: /api/translate（vercel.json 也把 /translate 導到這裡）
 * 客委會 MT：華語→客語漢字、客語漢字→拼音。POST { text, mode }。
 */

const { BODY_LIMITS, HttpError, guardRequest, sendJson, sendError, readJsonBody } = require("./_lib/http");
const { hakkaFetch } = require("./_lib/hakka");

const DEFAULT_HAKKA_MT_URL = "https://hkrtasr.bronci.com.tw";

function getMtBaseUrl() {
  return (
    process.env.HAKKA_MT_BASE_URL ||
    process.env.HK_MT_HOST ||
    process.env.HAKKA_REALTIME_ASR_BASE_URL ||
    process.env.HK_HOST ||
    DEFAULT_HAKKA_MT_URL
  ).replace(/\/+$/, "");
}

function getCredentials() {
  const username = process.env.HAKKA_MT_USERNAME || process.env.HK_MT_USER || process.env.HAKKA_API_USERNAME || process.env.HK_USER || "";
  const password = process.env.HAKKA_MT_PASSWORD || process.env.HK_MT_PASS || process.env.HAKKA_API_PASSWORD || process.env.HK_PASS || "";
  return { username, password };
}

// 客委會 MT API 可用的轉換模式（見 API 使用手冊 (4) 文字翻譯、漢字轉拼音）
const MT_MODES = new Set([
  "hakka_zh_hk",            // 華語 → 客語漢字（四縣）
  "hakka_hailu_zh_hk",      // 華語 → 客語漢字（海陸）
  "hakka_hk_py",            // 客語漢字（四縣）→ 拼音數字調
  "hakka_hailu_hk_py",      // 客語漢字（海陸）→ 拼音數字調
  "hakka_hk_py_tone",       // 客語漢字（四縣）→ 拼音調型符號
  "hakka_hailu_hk_py_tone"  // 客語漢字（海陸）→ 拼音調型符號
]);

async function translate(text, mode = "hakka_zh_hk") {
  const baseUrl = getMtBaseUrl();
  const response = await hakkaFetch(baseUrl, `${baseUrl}/MT/translate/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input: text })
  }, { flavor: "mt", credentials: getCredentials(), timeoutMs: 15000 });

  const respText = await response.text();
  let payload = {};
  try { payload = respText ? JSON.parse(respText) : {}; } catch (e) {}

  if (!response.ok || typeof payload.output !== "string") {
    throw new HttpError(502, "客語翻譯暫時無法使用，請稍後再試。", `MT ${mode} HTTP ${response.status}: ${respText.slice(0, 300)}`);
  }

  return payload.output;
}

module.exports = async function handler(req, res) {
  if (guardRequest(req, res)) return;

  if (req.method === "GET") {
    sendJson(req, res, 200, {
      ok: true,
      service: "hakka-translate-api",
      description: "客語文字翻譯／轉拼音 API。請使用 POST 傳送 { text, mode }；mode 預設 hakka_zh_hk（華語→客語），hakka_hk_py 為客語漢字→拼音數字調（四縣）。",
      modes: [...MT_MODES]
    });
    return;
  }

  if (req.method !== "POST") {
    sendJson(req, res, 405, { error: "Method Not Allowed，請使用 POST。" });
    return;
  }

  try {
    const body = await readJsonBody(req, BODY_LIMITS.TEXT);
    const text = String(body.text || body.input || "").trim();

    if (!text) {
      sendJson(req, res, 400, { ok: false, error: "請在 body 提供 text 欄位（欲翻譯的華語內容）。" });
      return;
    }

    if (text.length > 200) {
      sendJson(req, res, 400, { ok: false, error: "文字長度過長（單次上限 200 字）。" });
      return;
    }

    const mode = String(body.mode || "hakka_zh_hk").trim();
    if (!MT_MODES.has(mode)) {
      sendJson(req, res, 400, { ok: false, error: "不支援的 mode。" });
      return;
    }

    const hakka = await translate(text, mode);
    sendJson(req, res, 200, {
      ok: true,
      text,
      mode,
      hakka,
      output: hakka
    });
  } catch (error) {
    sendError(req, res, error, "translate", "客語翻譯暫時無法使用。");
  }
};
