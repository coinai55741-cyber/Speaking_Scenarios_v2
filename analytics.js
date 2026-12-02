/**
 * Google 代碼（GA4，透過 GTM 容器 GTM-PQFR43KZ）— 全站共用
 * 用法：在每頁 <head> 最前面引用 <script src="/analytics.js?v=..."></script>
 *
 * 不送資料的情況（避免內部測試灌水）：
 * - 本機開發（localhost / 127.0.0.1）
 * - 網址帶 ?dev，或本分頁已解鎖開發者模式（dev-lock.js 的 sessionStorage "devModeUnlocked"）
 * 這些情況下 track() 只在 console 印出 [track]，方便測試。
 *
 * 使用者是中小學生：預設拒絕所有廣告相關儲存與個人化，只保留統計。
 * 不要送出姓名、學號、Email、學生打的文字、許願池內容等個人資料。
 *
 * 學習事件（頁面程式呼叫 window.track(name, params)）：
 *   select_accent    {accent}   ← 由本檔自動偵測（button.dialect[data-dialect]），頁面不用寫
 *   lesson_start     {lesson}
 *   lesson_complete  {lesson, correct?, total?, score?}
 *   answer_result    {lesson, question, result: "correct" | "wrong"}
 *   skip_question    {lesson, question}
 *   replay_audio     {lesson, question}
 *   wish_submit      {topic}
 *   vote_submit      {item_count}
 *   mic_denied       {reason}   ← 由本檔自動偵測，頁面不用寫
 *   go_to_platform   {destination, placement, lesson?}  ← 點到來上客 12basic 連結時自動記錄（最重要的轉換指標）
 *                    lesson 取自連結的 data-lesson（例如 "4-1-2" = 四年級上學期第2課），見 laishangke-cta.js
 * 每個事件都會自動帶 page（例如 "classroom-stage-2"）。
 */
(function () {
  var CONTAINER_ID = "GTM-PQFR43KZ";

  var page = location.pathname.replace(/^\/+|\.html$/g, "").replace(/\/index$/, "").replace(/\/+$/, "") || "index";

  var host = location.hostname;
  var enabled = !(host === "localhost" || host === "127.0.0.1" || host === "[::1]")
    && !/[?&]dev(=|&|$)/.test(location.search);
  try {
    if (sessionStorage.getItem("devModeUnlocked") === "1") enabled = false;
  } catch (e) {}

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  /* 學習事件：參數只收字串、數字、布林，字串截到 100 字，避免誤送長文字 */
  window.track = function (name, params) {
    try {
      var clean = { page: page };
      if (params) {
        for (var k in params) {
          var v = params[k];
          if (v === undefined || v === null || v === "") continue;
          if (typeof v === "string") clean[k] = v.slice(0, 100);
          else if (typeof v === "number" || typeof v === "boolean") clean[k] = v;
        }
      }
      if (enabled) gtag("event", name, clean);
      else if (window.console) console.debug("[track]", name, clean);
    } catch (e) {}
  };

  /* 麥克風被拒或不支援：包住 getUserMedia，全站自動記錄 mic_denied */
  try {
    var md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      var original = md.getUserMedia.bind(md);
      md.getUserMedia = function (constraints) {
        var p = original(constraints);
        if (constraints && constraints.audio) {
          p.catch(function (err) {
            window.track("mic_denied", { reason: (err && err.name) || "error" });
          });
        }
        return p;
      };
    }
  } catch (e) {}

  /* 選腔調：各單元選單的 <button class="dialect" data-dialect="..."> 全站自動記錄 */
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest && e.target.closest("button.dialect[data-dialect]");
    if (btn && !btn.disabled) window.track("select_accent", { accent: btn.getAttribute("data-dialect") });
  }, true);

  /* 導流到來上客（12basic）：全站自動記錄 go_to_platform，並在連結加上 UTM，
     讓來上客那邊的 GA 也看得出是從這個遊戲站導過去的 */
  var PLATFORM_HOST = "12basic.hakka.gov.tw";
  function tagPlatformLinks() {
    var links = document.querySelectorAll('a[href*="' + PLATFORM_HOST + '"]');
    for (var i = 0; i < links.length; i++) {
      try {
        var u = new URL(links[i].href);
        if (u.hostname !== PLATFORM_HOST || u.searchParams.has("utm_source")) continue;
        u.searchParams.set("utm_source", "laishangke_lab");
        u.searchParams.set("utm_medium", "minigame");
        u.searchParams.set("utm_campaign", page);
        links[i].href = u.toString();
      } catch (e) {}
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagPlatformLinks);
  else tagPlatformLinks();
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    try {
      var u = new URL(a.href);
      if (u.hostname === PLATFORM_HOST) {
        window.track("go_to_platform", {
          destination: u.pathname,
          placement: a.getAttribute("data-placement") || "",
          lesson: a.getAttribute("data-lesson") || ""
        });
      }
    } catch (e2) {}
  }, true);

  if (!enabled) return;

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
