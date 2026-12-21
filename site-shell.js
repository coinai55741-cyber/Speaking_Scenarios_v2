/* 共用頁首：來上客實驗室 / 學習區 / 模組 / 單元，含返回鈕。
   放在 <body> 的第一個子元素：<script src="/site-shell.js?v=..."></script>
   同步插入，不會閃一下。各頁原本的返回鈕由 HIDE 選擇器隱藏。 */
(function () {
  var AREA = {
    basic: { t: "基礎學習", h: "/index.html#basic" },
    classroom: { t: "課堂互動測驗", h: "/index.html#classroom" },
    assessment: { t: "認證模擬評分", h: "/index.html#assessment" },
    situations: { t: "情境應用", h: "/index.html#situations" }
  };
  var VOCAB = { t: "口說詞彙卡", h: "/Vocabulary.html" };
  var QUIZ = { t: "單元快問快答", h: "/classroom.html" };
  var LISTEN = { t: "聽音辨字", h: "/listening-practice.html" };
  var READ = { t: "繪本朗讀任務", h: "/reading.html" };

  var stage = (location.search.match(/stage=(\d)/) || [])[1];
  // 每頁：[學習區, 中間層..., 本頁名稱]
  var PAGES = {
    "Vocabulary.html": ["basic", "口說詞彙卡"],
    "listening-practice.html": ["basic", "聽音辨字"],
    "classroom.html": ["classroom", "單元快問快答"],
    "reading.html": ["classroom", "繪本朗讀任務"],
    "reading-story-1.html": ["classroom", READ, "𠊎中意讀書"],
    "speaking-exam.html": ["assessment", "分級測驗"],
    "holiday.html": ["situations", "休假日"],
    "scene-game-1-2.html": ["situations", "你家在哪"],
    "chain-quest-prototype/": ["situations", "連鎖生活任務"],
    "classroom-stage-1.html": ["basic", VOCAB, "客語互動場景"],
    "field-trip.html": ["basic", VOCAB, "戶外教學趣"],
    "classroom-stage-3.html": ["basic", VOCAB, "拼音磚"],
    "classroom-stage-4.html": ["basic", VOCAB, "課文朗誦"],
    "basic-listening.html": ["basic", LISTEN, ({ 1: "聽音辨字・基礎篇", 2: "聽音辨字・進階篇" })[stage] || "聽音辨字"],
    "breakfast.html": ["classroom", QUIZ, "我要吃早餐"],
    "classroom-stage-2.html": ["classroom", QUIZ, "字磚拼拼樂"],
    "Vocabulary-High-1-v2.html": ["classroom", QUIZ, "客庄廣播電台"],
    "networld/": ["classroom", QUIZ, "網路世界"],
    "village-walk/": ["classroom", QUIZ, "巷口帶路"],
    "participation.html": [null, "一起參與"],
    "privacy.html": [null, "隱私權說明"]
  };
  // 各頁原本的返回鈕（改由頁首的返回鈕取代）
  var HIDE = ".back-link,.menu-back,#menuBack,.participation-back-link,body>header>a[href*='index.html#assessment']";

  var path = location.pathname.replace(/^\/+/, "").replace(/index\.html$/, "");
  var conf = PAGES[path];
  document.documentElement.classList.add("site-font");
  if (!conf) return;

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var crumbs = [];
  var area = conf[0] && AREA[conf[0]];
  if (area) crumbs.push(area);
  for (var i = 1; i < conf.length - 1; i++) crumbs.push(conf[i]);
  var current = conf[conf.length - 1];
  var parent = crumbs.length ? crumbs[crumbs.length - 1] : { t: "首頁", h: "/index.html" };

  var html = '<div class="site-shell" role="banner">' +
    '<a class="site-shell-brand" href="/index.html"><img src="/assets/logo-speaking-book.svg" alt="" width="34" height="34"><span>來上客實驗室</span></a>' +
    '<div class="site-shell-crumbs" role="navigation" aria-label="目前位置"><ol>' +
    crumbs.map(function (c) { return '<li><a href="' + c.h + '">' + esc(c.t) + "</a></li>"; }).join("") +
    '<li aria-current="page"><span>' + esc(current) + "</span></li></ol></div>" +
    '<a class="site-shell-back" href="' + parent.h + '" aria-label="返回' + esc(parent.t) + '"><span aria-hidden="true">←</span>返回</a>' +
    "</div>";

  var me = document.currentScript;
  if (me && me.parentNode === document.body) me.insertAdjacentHTML("afterend", html);
  else document.addEventListener("DOMContentLoaded", function () { document.body.insertAdjacentHTML("afterbegin", html); });
  document.documentElement.classList.add("has-site-shell");
  document.documentElement.setAttribute("data-shell-page", path.replace(/\.html$/, "").replace(/\/$/, "").replace(/[^\w-]/g, "-"));

  // 遊戲頁最下方：許願池 / 票選遊戲（一起參與、隱私權說明本身不加）
  if (path !== "participation.html" && path !== "privacy.html") {
    var foot = '<div class="site-foot"><a class="site-foot-link" href="/participation.html" aria-label="前往許願池與票選遊戲">' +
      '<span class="site-foot-avatar" aria-hidden="true"><img src="/assets/participation-girl-megaphone-avatar-96.webp" alt="" width="40" height="40"><i></i></span>' +
      '<span class="site-foot-label">許願池 / 票選遊戲</span><span class="site-foot-arrow" aria-hidden="true">›</span></a></div>';
    var addFoot = function () { if (!document.querySelector(".site-foot")) document.body.insertAdjacentHTML("beforeend", foot); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addFoot); else addFoot();
    document.documentElement.classList.add("has-site-foot");
  }

  var st = document.createElement("style");
  st.textContent = "html.has-site-shell :is(" + HIDE + "){display:none!important}html.has-site-shell :is(" + HIDE + ")::before,html.has-site-shell :is(" + HIDE + ")::after{content:none!important}";
  document.head.appendChild(st);
})();
