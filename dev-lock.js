/**
 * 開發者模式環境變數隔離與密碼鎖（全站共用）
 * - 由後端環境變數（ENABLE_DEV_MODE / DEV_PASSWORD）決定當前部署環境是否開放開發者模式。
 * - 未解鎖或環境關閉時：隱藏所有標了 data-dev-toggle / data-dev-panel / data-dev-only 的元素，
 *   且 DEV MODE（內部顯示與即時比對）不會寫入前端靜態 DOM。
 * - 內部人員：在開放環境下網址加 ?dev → 輸入內部密碼 → /api/dev-unlock 驗證簽發 token → 動態掛載面板。
 */
(function () {
  var STORAGE_KEY = "devModeUnlocked";
  var TOKEN_KEY = "devModeToken";
  var root = document.documentElement;

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function isUnlocked() {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === "1" && Boolean(getToken());
    } catch (e) {
      return false;
    }
  }

  function applyState() {
    root.classList.toggle("dev-unlocked", isUnlocked());
  }

  var DEV_ONLY_KEYS = [
    "speakingDemoDebugMode",
    "chainQuest_devModeOpen",
    "speakingDemoScoreMode",
    "speakingDemoRecognitionMode",
    "speakingDemoSpeechEndpoint",
    "speakingDemoRealtimeTicketEndpoint",
    "speakingDemoAsrProvider",
    "speakingDemoAsrLanguage",
    "breakfastSpeechProvider"
  ];

  function clearDevSettings() {
    try {
      DEV_ONLY_KEYS.forEach(function (key) { localStorage.removeItem(key); });
      var progressKey = "scene-game-1-2-progress";
      var progress = JSON.parse(localStorage.getItem(progressKey) || "null");
      if (progress && progress.debugMode) {
        progress.debugMode = false;
        localStorage.setItem(progressKey, JSON.stringify(progress));
      }
    } catch (e) {}
  }

  function lockSession() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
    clearDevSettings();
    applyState();
    window.dispatchEvent(new CustomEvent("devlock:locked"));
  }

  if (!isUnlocked()) clearDevSettings();

  // 未解鎖時隱藏開關、面板與「僅限內部」的按鈕（!important 以蓋過各頁自己的顯示樣式）
  var style = document.createElement("style");
  style.textContent =
    "html:not(.dev-unlocked) [data-dev-toggle]," +
    "html:not(.dev-unlocked) [data-dev-panel]," +
    "html:not(.dev-unlocked) [data-dev-only]{display:none !important;}";
  (document.head || root).appendChild(style);
  applyState();

  function removeDevParam() {
    var params = new URLSearchParams(location.search);
    params.delete("dev");
    var query = params.toString();
    history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + location.hash);
  }

  function verifyEnvironmentStatus() {
    var token = getToken();
    if (!token) return Promise.resolve(false);
    return fetch("/api/dev-unlock", {
      method: "GET",
      headers: { "X-Dev-Token": token }
    })
      .then(function (res) { return res.json().catch(function () { return {}; }); })
      .then(function (data) {
        if (!data.enabled || !data.valid) {
          lockSession();
          return false;
        }
        return true;
      })
      .catch(function () { return isUnlocked(); });
  }

  function fetchPanel(panelName) {
    var token = getToken();
    if (!isUnlocked() || !token) return Promise.resolve(null);
    return fetch("/api/dev-unlock?panel=" + encodeURIComponent(panelName), {
      method: "GET",
      headers: { "X-Dev-Token": token }
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data.ok || !data.enabled || !data.valid) {
            lockSession();
            return null;
          }
          return data.panelHtml || null;
        });
      })
      .catch(function () { return null; });
  }

  function requestUnlock() {
    removeDevParam();
    if (isUnlocked()) return;

    // 先檢查環境變數是否開放開發者模式，若已關閉則不跳出密碼框
    fetch("/api/dev-unlock", { method: "GET" })
      .then(function (res) { return res.json().catch(function () { return {}; }); })
      .then(function (status) {
        if (status && status.enabled === false) {
          return;
        }
        var password = window.prompt("請輸入內部密碼以開啟開發者模式：");
        if (!password) return;

        return fetch("/api/dev-unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: password })
        })
          .then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
              return { res: res, data: data };
            });
          })
          .then(function (result) {
            if (result.res.ok && result.data.ok && result.data.token) {
              try {
                sessionStorage.setItem(STORAGE_KEY, "1");
                sessionStorage.setItem(TOKEN_KEY, result.data.token);
              } catch (e) {}
              applyState();
              window.dispatchEvent(new CustomEvent("devlock:unlocked"));
            } else {
              window.alert(result.res.status === 401 ? "內部密碼錯誤。" : (result.data.error || "無法驗證內部密碼。"));
            }
          });
      })
      .catch(function () {
        window.alert("無法連線驗證內部密碼，請稍後再試。");
      });
  }

  window.DevLock = {
    isUnlocked: isUnlocked,
    getToken: getToken,
    fetchPanel: fetchPanel
  };

  if (isUnlocked()) {
    verifyEnvironmentStatus();
  }

  if (new URLSearchParams(location.search).has("dev")) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () { setTimeout(requestUnlock, 0); });
    } else {
      setTimeout(requestUnlock, 0);
    }
  }
})();
