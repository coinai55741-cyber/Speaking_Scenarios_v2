/**
 * ============================================================================
 * Vercel Serverless Function: /api/dev-unlock
 * ============================================================================
 * 開發者模式內部密碼驗證。
 * 密碼只存在後端環境變數 DEV_PASSWORD（Vercel 環境變數；本機由 dev-server.js 從 .env 載入），
 * 前端程式碼中不會出現密碼。
 */

const crypto = require("crypto");
const { BODY_LIMITS, guardRequest, sendJson, sendError, readJsonBody } = require("./_lib/http");

const CORS = { methods: "POST,OPTIONS", headers: "Content-Type" };

// 以雜湊後比對，避免因長度或逐字比對造成的時間差
function isSamePassword(input, expected) {
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = async function handler(req, res) {
  if (guardRequest(req, res, CORS)) return;
  if (req.method !== "POST") {
    sendJson(req, res, 405, { ok: false, error: "請使用 POST。" }, CORS);
    return;
  }

  const expected = process.env.DEV_PASSWORD || "";
  if (!expected) {
    sendJson(req, res, 503, { ok: false, error: "尚未設定內部密碼（DEV_PASSWORD）。" }, CORS);
    return;
  }

  try {
    const body = await readJsonBody(req, BODY_LIMITS.TEXT);
    const ok = isSamePassword(body.password || "", expected);
    if (!ok) {
      // 密碼錯誤時稍微延遲，降低連續猜密碼的速度
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    sendJson(req, res, ok ? 200 : 401, { ok }, CORS);
  } catch (error) {
    sendError(req, res, error, "dev-unlock", "驗證服務暫時無法使用。", CORS);
  }
};
