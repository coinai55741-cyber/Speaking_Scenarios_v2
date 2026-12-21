/**
 * ============================================================================
 * Vercel Serverless Function: /api/dev-unlock
 * ============================================================================
 * 開發者模式環境變數隔離與內部密碼驗證。
 * - 由後端環境變數 ENABLE_DEV_MODE 與 DEV_PASSWORD 控制是否開放：
 *   1. ENABLE_DEV_MODE=false（或 0）：強制關閉開發者模式，前端完全不載入 DEV MODE DOM。
 *   2. ENABLE_DEV_MODE=true（或未設定但有設定 DEV_PASSWORD）：允許以內部密碼解鎖並動態載入面板。
 *   3. 未設定 DEV_PASSWORD：一律關閉。
 * - DEV MODE（內部顯示與即時比對）面板 HTML 僅存於後端，未通過環境變數與密碼驗證不會下發至前端 DOM。
 */

const crypto = require("crypto");
const { BODY_LIMITS, guardRequest, sendJson, sendError, readJsonBody } = require("./_lib/http");

const CORS = { methods: "GET,POST,OPTIONS", headers: "Content-Type,X-Dev-Token" };
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 小時有效

function isDevEnvEnabled() {
  const flag = String(process.env.ENABLE_DEV_MODE || "").trim().toLowerCase();
  const expected = String(process.env.DEV_PASSWORD || "");
  if (!expected) return false;
  if (flag === "false" || flag === "0" || flag === "off" || flag === "no") return false;
  return true;
}

// 以雜湊後比對，避免因長度或逐字比對造成的時間差
function isSamePassword(input, expected) {
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadStr, secret) {
  return crypto.createHmac("sha256", `dev-unlock:${secret}`).update(payloadStr).digest("hex");
}

function createDevToken(secret) {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(8).toString("hex");
  const payload = `${exp}.${nonce}`;
  return `${payload}.${signPayload(payload, secret)}`;
}

function verifyDevToken(token, secret) {
  if (!token || !secret || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = signPayload(payload, secret);
  const a = Buffer.from(parts[2], "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const CHAIN_QUEST_DEV_DOCK_HTML = `
    <aside class="dev-dock-sidebar" id="devDockSidebar" data-dev-panel>
      <div class="dev-panel-inner">
        <div class="dev-panel-header">
          <div class="dev-title-wrap">
            <span class="dev-panel-badge">DEV MODE</span>
            <h3>內部顯示與即時比對</h3>
          </div>
          <button id="closeDevDockBtn" class="dev-close-btn" type="button" title="關閉開發者模式">✕</button>
        </div>

        <div class="dev-item">
          <span class="dev-label">⚡ 快速測試工具</span>
          <div class="dev-actions-grid">
            <button id="devSkipNextBtn" class="dev-btn btn-skip" type="button">⏩ 直接跳下一關</button>
            <button id="devAutoFillSuccessBtn" class="dev-btn btn-auto-success" type="button">✨ 模擬辨識成功</button>
            <button id="devAutoFillFailBtn" class="dev-btn btn-auto-fail" type="button">⚠️ 模擬辨識失敗</button>
            <button id="devCustomInputBtn" class="dev-btn btn-custom" type="button">✍️ 自訂文字測試</button>
          </div>
        </div>

        <div class="dev-item" id="devBranchSection" hidden>
          <span class="dev-label">🔀 分支路線切換（免口說直通）</span>
          <div class="dev-branch-grid" id="devBranchGrid"></div>
        </div>

        <div class="dev-item">
          <span class="dev-label">📌 當前節點狀態</span>
          <div class="dev-status-info">
            <p>節點 ID：<strong id="devNodeIdText">--</strong></p>
            <p>節點類型：<span class="kw-tag" id="devNodeTypeTag">--</span></p>
            <p>指定移動點：<span id="devTargetLocText">--</span></p>
          </div>
        </div>

        <div class="dev-item target-answer-box">
          <span class="dev-label">🎯 換你開口說客語（標準答案）</span>
          <strong class="dev-target-hakka" id="devTargetHakka"></strong>
          <span class="dev-target-mandarin" id="devTargetMandarin"></span>
        </div>

        <div class="dev-item">
          <span class="dev-label">🔍 辨識命中目標詞（關鍵字比對）</span>
          <div class="dev-keywords-list" id="devKeywordsList"></div>
        </div>

        <div class="dev-item">
          <span class="dev-label">🔌 流水線即時監控（Pipeline Inspector）</span>
          <div class="pipeline-steps-box">
            <div class="pipeline-step-card" id="pipeStep1Card">
              <div class="pipeline-step-header">
                <span class="pipeline-step-title">1️⃣ 客語 ASR 語音轉文字</span>
                <span class="pipeline-badge" id="pipeAsrBadge">待錄音</span>
              </div>
              <div class="pipeline-step-body">
                客語輸出：<strong id="pipeAsrText">（等待發音...）</strong>
              </div>
            </div>

            <div class="pipeline-step-card" id="pipeStep2Card">
              <div class="pipeline-step-header">
                <span class="pipeline-step-title">2️⃣ 客轉華語意正規化 (MT)</span>
                <span class="pipeline-badge" id="pipeMtBadge">待處理</span>
              </div>
              <div class="pipeline-step-body">
                華語意圖：<strong id="pipeMtText">（等待翻譯...）</strong>
              </div>
            </div>

            <div class="pipeline-step-card" id="pipeStep3Card">
              <div class="pipeline-step-header">
                <span class="pipeline-step-title">3️⃣ LLM-as-a-Judge 邊界評審</span>
                <span class="pipeline-badge" id="pipeLlmBadge">待評估</span>
              </div>
              <div class="pipeline-step-body">
                <p>判定結果：<span id="pipeLlmResult">尚未判定</span></p>
                <p>意圖識別：<strong id="pipeLlmIntent">無</strong>（精確度: <span id="pipeLlmScore">--</span>）</p>
                <p>動態 NPC：<span class="npc-preview" id="pipeLlmNpc">（待生成...）</span></p>
              </div>
            </div>
          </div>
        </div>

        <div class="dev-item">
          <span class="dev-label">☁️ 雲端 AI 連線狀態</span>
          <div class="dev-status-info">
            <p>ASR 辨識：<span class="kw-tag" style="background:#e0f2fe;color:#0369a1;">客委會 ASR / 瀏覽器雙軌</span></p>
            <p>客華轉譯：<span class="kw-tag" style="background:#fef3c7;color:#92400e;">客委會 MT (/api/translate)</span></p>
            <p>LLM 判定：<span id="devLlmStatusTag" class="kw-tag" style="background:#dcfce7;color:#15803d;">連線偵測中 (/api/judge)</span></p>
          </div>
        </div>

        <div class="dev-item">
          <button id="toggleLlmBtn" class="dev-toggle-json-btn" type="button">🤖 展開本題 LLM Prompt 與語意結構</button>
          <pre id="llmViewer" class="dev-llm-viewer" hidden></pre>
        </div>

        <div class="dev-item">
          <button id="toggleJsonBtn" class="dev-toggle-json-btn" type="button">📋 展開本題 Live JSON 結構</button>
          <pre id="jsonViewer" hidden></pre>
        </div>
      </div>
      <div class="dev-resizer" id="devResizer" title="左右拖移調整面板寬度"></div>
    </aside>`;

module.exports = async function handler(req, res) {
  if (guardRequest(req, res, CORS)) return;

  const enabled = isDevEnvEnabled();
  const expected = process.env.DEV_PASSWORD || "";

  if (req.method === "GET") {
    const urlObj = new URL(req.url, "http://localhost");
    const panel = urlObj.searchParams.get("panel");
    const token = req.headers["x-dev-token"] || "";
    const valid = enabled && verifyDevToken(token, expected);

    if (panel === "chain-quest") {
      if (!valid) {
        sendJson(req, res, enabled ? 401 : 403, { ok: false, enabled, valid: false }, CORS);
        return;
      }
      sendJson(req, res, 200, { ok: true, enabled: true, valid: true, panelHtml: CHAIN_QUEST_DEV_DOCK_HTML }, CORS);
      return;
    }

    sendJson(req, res, 200, { ok: true, enabled, valid }, CORS);
    return;
  }

  if (req.method !== "POST") {
    sendJson(req, res, 405, { ok: false, error: "請使用 GET 或 POST。" }, CORS);
    return;
  }

  if (!enabled) {
    sendJson(req, res, 403, { ok: false, enabled: false, error: "此環境已透過環境變數關閉開發者模式。" }, CORS);
    return;
  }

  try {
    const body = await readJsonBody(req, BODY_LIMITS.TEXT);
    const ok = isSamePassword(body.password || "", expected);
    if (!ok) {
      // 密碼錯誤時稍微延遲，降低連續猜密碼的速度
      await new Promise((resolve) => setTimeout(resolve, 800));
      sendJson(req, res, 401, { ok: false, enabled: true }, CORS);
      return;
    }
    const token = createDevToken(expected);
    const payload = { ok: true, enabled: true, token };
    if (body.panel === "chain-quest") {
      payload.panelHtml = CHAIN_QUEST_DEV_DOCK_HTML;
    }
    sendJson(req, res, 200, payload, CORS);
  } catch (error) {
    sendError(req, res, error, "dev-unlock", "驗證服務暫時無法使用。", CORS);
  }
};
