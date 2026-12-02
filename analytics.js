/**
 * Google 代碼（GA4，透過 GTM 容器 GTM-PQFR43KZ）— 全站共用
 * 用法：在每頁 <head> 最前面引用 <script src="/analytics.js?v=..."></script>
 *
 * 不送資料的情況（避免內部測試灌水）：
 * - 本機開發（localhost / 127.0.0.1）
 * - 網址帶 ?dev，或本分頁已解鎖開發者模式（dev-lock.js 的 sessionStorage "devModeUnlocked"）
 *
 * 使用者是中小學生：預設拒絕所有廣告相關儲存與個人化，只保留統計。
 * 不要用 gtag/dataLayer 送出姓名、學號、Email、許願池內容等個人資料。
 */
(function () {
  var CONTAINER_ID = "GTM-PQFR43KZ";

  var host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return;
  if (/[?&]dev(=|&|$)/.test(location.search)) return;
  try {
    if (sessionStorage.getItem("devModeUnlocked") === "1") return;
  } catch (e) {}

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted"
  });
  gtag("set", {
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });
  gtag("js", new Date());

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=" + CONTAINER_ID;
  document.head.appendChild(s);
})();
