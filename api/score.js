// api/score.js
// Vercel Serverless Function & Node.js dev-server — 客語發音評量系統（GOP）安全代理
//
// 前端不會直接呼叫長問科技的評分 API，而是呼叫這支後端代理。
// 功能：
//   1. 接收前端上傳之 16kHz Mono 16-bit PCM WAV 音訊（上限約 2 MB）。
//   2. 轉發予長問科技評分系統（網址只留在伺服器端，不回給瀏覽器）。
//   3. 統一處理 CORS、逾時保護（25 秒）、錯誤解析與回傳標準分數格式。

const https = require("https");
const crypto = require("crypto");
const { BODY_LIMITS, HttpError, guardRequest, sendJson, sendError, readRawBody, parseQuery } = require("./_lib/http");
const { CA_WITH_CERTUM } = require("./_lib/extra-ca");

const SCORE_API_URL = "https://hakka-score.bronci.com.tw/api/v1/hakka_wav_score";
const UPSTREAM_TIMEOUT_MS = 25000;
const NO_SPEECH_PATTERN = /沒有任何語音/;
const CORS = { headers: "Content-Type" };

/* 用 https 自己送 multipart：長問的憑證鏈缺中繼憑證，要帶上 CA_WITH_CERTUM 才驗得過（見 _lib/extra-ca.js） */
function postMultipart(url, fields, file, timeoutMs) {
  const boundary = "----hakkaScore" + crypto.randomBytes(12).toString("hex");
  const CRLF = "\r\n";
  const parts = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}${CRLF}Content-Disposition: form-data; name="${name}"${CRLF}${CRLF}${value}${CRLF}`, "utf8"));
  }
  parts.push(Buffer.from(`--${boundary}${CRLF}Content-Disposition: form-data; name="${file.name}"; filename="${file.filename}"${CRLF}Content-Type: ${file.type}${CRLF}${CRLF}`, "utf8"));
  parts.push(file.data, Buffer.from(`${CRLF}--${boundary}--${CRLF}`, "utf8"));
  const body = Buffer.concat(parts);

  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method: "POST",
      ca: CA_WITH_CERTUM,
      headers: { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": body.length }
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const status = res.statusCode || 0;
        resolve({ ok: status >= 200 && status < 300, status, text: Buffer.concat(chunks).toString("utf8") });
      });
      res.on("error", reject);
    });
    req.setTimeout(timeoutMs, () => req.destroy(new HttpError(504, "上游服務逾時未回應。", `timeout after ${timeoutMs} ms: ${url}`)));
    req.on("error", reject);
    req.end(body);
  });
}

async function handler(req, res) {
  if (guardRequest(req, res, CORS)) return;

  if (req.method === "GET") {
    return sendJson(req, res, 200, {
      ok: true,
      service: "hakka-scoring-proxy",
      description: "客語發音評量系統（GOP）後端安全代理服務"
    }, CORS);
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return sendJson(req, res, 405, { error: "Method not allowed，請使用 POST。" }, CORS);
  }

  try {
    const audioBuffer = await readRawBody(req, BODY_LIMITS.AUDIO);
    if (!audioBuffer || audioBuffer.length === 0) {
      return sendJson(req, res, 400, { error: "沒有收到音檔內容" }, CORS);
    }

    const query = parseQuery(req);
    const pinyin = String(query.pinyin || "").replace(/[\uff0c\u3002\uff01\uff1f,.!?;:()\[\]「」『』"'\\]/g, " ").replace(/\s+/g, " ").trim();
    const accentId = query.accentId || "1"; // 預設四縣腔
    const text = String(query.text || "").replace(/[\uff0c\u3002\uff01\uff1f,.!?;:()\[\]「」『』"'\\]/g, "").trim();

    if (!pinyin) {
      return sendJson(req, res, 400, { error: "缺少 pinyin 參數（正確答案的客語拼音數字調字串）" }, CORS);
    }

    // file 欄位需為 wav：Mono, 16KHz, 16bit Linear PCM（由前端轉檔）
    const upstream = await postMultipart(SCORE_API_URL, { text, pinyin, accent_id: accentId },
      { name: "file", filename: "recording.wav", type: "audio/wav", data: audioBuffer }, UPSTREAM_TIMEOUT_MS);
    const rawText = upstream.text;
    let data = null;
    try { data = JSON.parse(rawText); } catch (e) {}

    // 沒講話時長問回 200＋score 0＋「沒有偵測到任何語音」：當成沒聽到，讓前端請孩子再唸一次，不算答錯
    const noSpeech = data && typeof data.detail === "string" && /沒有.*任何語音/.test(data.detail);
    if (!upstream.ok || !data || typeof data.score !== "number" || noSpeech) {
      console.error("[score] upstream", upstream.status, rawText.slice(0, 300));
      // 前端（hakka-score.js）用 detail 判斷「沒有任何語音」，只保留這個固定提示
      const upstreamDetail = data && typeof data.detail === "string" ? data.detail : "";
      const payload = { ok: false, error: "評分服務回應異常" };
      if (noSpeech || NO_SPEECH_PATTERN.test(upstreamDetail)) payload.detail = "沒有任何語音";
      return sendJson(req, res, 502, payload, CORS);
    }

    return sendJson(req, res, 200, {
      ok: true,
      score: data.score,
      detail: data.detail || null,
      words: data.words || null
    }, CORS);
  } catch (err) {
    if (err && err.statusCode === 504) err.publicMessage = "評分服務逾時未回應";
    return sendError(req, res, err, "score", "伺服器內部錯誤", CORS);
  }
}

module.exports = handler;
module.exports.default = handler;
