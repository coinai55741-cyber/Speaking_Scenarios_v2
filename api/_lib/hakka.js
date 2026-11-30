/**
 * 客委會 API 登入與 token 快取（ASR 檔案辨識、即時辨識取票、MT 翻譯共用）
 *
 * - token 依「登入種類 + base URL」分開快取在模組層級（同一個函式實例重複使用）
 * - 到期前 60 秒就重新登入
 * - hakkaFetch 遇到 401 會強制重新登入並重試一次
 */

const { HttpError, fetchWithTimeout } = require("./http");

const REFRESH_MARGIN_MS = 60 * 1000;
const LOGIN_TIMEOUT_MS = 10 * 1000;

// asr：ASR 系列（/api/v1/login）；mt：翻譯（/api/v1/tts/login，回傳 expiration 秒數）
const LOGIN_FLAVORS = {
  asr: {
    path: "/api/v1/login",
    body: (username, password) => ({ username, password, rememberMe: 0 }),
    useExpiration: false
  },
  mt: {
    path: "/api/v1/tts/login",
    body: (username, password) => ({ username, password }),
    useExpiration: true
  }
};

const tokenCache = new Map();

function payloadData(payload) {
  const data = payload && payload.data;
  if (Array.isArray(data) && data.length) return data[0] || {};
  if (data && typeof data === "object") return data;
  return {};
}

function defaultCredentials() {
  return {
    username: process.env.HAKKA_API_USERNAME || "",
    password: process.env.HAKKA_API_PASSWORD || ""
  };
}

async function hakkaLogin(baseUrl, options = {}) {
  const flavorName = options.flavor || "asr";
  const flavor = LOGIN_FLAVORS[flavorName];
  const { username, password } = options.credentials || defaultCredentials();
  if (!username || !password) {
    throw new HttpError(503, "伺服器尚未設定客語 API 帳號。", "missing Hakka API credentials");
  }

  const key = `${flavorName}|${baseUrl}`;
  const cached = tokenCache.get(key);
  const now = Date.now();
  if (!options.force && cached && now < cached.expiresAt - REFRESH_MARGIN_MS) return cached.token;

  const response = await fetchWithTimeout(`${baseUrl}${flavor.path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(flavor.body(username, password))
  }, LOGIN_TIMEOUT_MS);
  const text = await response.text();
  let payload = {};
  try { payload = text ? JSON.parse(text) : {}; } catch (e) {}

  const token = payload.token || payloadData(payload).token;
  if (!response.ok || !token || payload.error || (payload.code !== undefined && payload.code !== 200 && flavorName === "mt")) {
    tokenCache.delete(key);
    throw new HttpError(502, "客語 API 登入失敗。", `login ${flavorName} HTTP ${response.status}: ${text.slice(0, 300)}`);
  }

  const lifetimeSeconds = flavor.useExpiration && Number(payload.expiration) > 0
    ? Number(payload.expiration)
    : Number(process.env.HAKKA_TOKEN_CACHE_SECONDS || 1500);
  tokenCache.set(key, { token, expiresAt: now + lifetimeSeconds * 1000 });
  return token;
}

/**
 * 帶 token 呼叫客委會 API；401 時重新登入再試一次。
 */
async function hakkaFetch(baseUrl, url, init = {}, options = {}) {
  const timeoutMs = options.timeoutMs || 15000;
  const send = (token) => fetchWithTimeout(url, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` }
  }, timeoutMs);

  let response = await send(await hakkaLogin(baseUrl, options));
  if (response.status === 401) {
    response = await send(await hakkaLogin(baseUrl, { ...options, force: true }));
  }
  return response;
}

module.exports = { hakkaLogin, hakkaFetch, payloadData };
