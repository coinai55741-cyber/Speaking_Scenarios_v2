/* 共用頁首與字型：來上客實驗室 / 學習區 / 模組 / 單元，含返回鈕與全站快速切換選單。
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

  // 全站快速切換選單結構
  var NAV_GROUPS = [
    {
      area: AREA.basic,
      sections: [
        {
          parent: VOCAB,
          items: [
            { t: "客語互動場景", h: "/classroom-stage-1.html" },
            { t: "戶外教學趣", h: "/field-trip.html" },
            { t: "拼音磚", h: "/classroom-stage-3.html" },
            { t: "課文朗誦", h: "/classroom-stage-4.html" }
          ]
        },
        {
          parent: LISTEN,
          items: [
            { t: "基礎篇", h: "/basic-listening.html?stage=1" },
            { t: "進階篇", h: "/basic-listening.html?stage=2" }
          ]
        }
      ]
    },
    {
      area: AREA.classroom,
      sections: [
        {
          parent: QUIZ,
          items: [
            { t: "我要吃早餐", h: "/breakfast.html" },
            { t: "字磚拼拼樂", h: "/classroom-stage-2.html" },
            { t: "客庄廣播電台", h: "/Vocabulary-High-1-v2.html" },
            { t: "網路世界", h: "/networld/" },
            { t: "巷口帶路", h: "/village-walk/" }
          ]
        },
        {
          parent: READ,
          items: [
            { t: "𠊎中意讀書", h: "/reading-story-1.html" }
          ]
        }
      ]
    },
    {
      area: AREA.assessment,
      sections: [
        {
          items: [
            { t: "分級測驗", h: "/speaking-exam.html" }
          ]
        }
      ]
    },
    {
      area: AREA.situations,
      sections: [
        {
          items: [
            { t: "休假日", h: "/holiday.html" },
            { t: "你家在哪", h: "/scene-game-1-2.html" },
            { t: "連鎖生活任務", h: "/chain-quest-prototype/" }
          ]
        }
      ]
    }
  ];

  // 各頁原本的返回鈕（改由頁首的返回鈕取代）
  var HIDE = ".back-link,.menu-back,#menuBack,.participation-back-link,body>header>a[href*='index.html#assessment']";

  var path = location.pathname.replace(/^\/+/, "").replace(/index\.html$/, "");
  var conf = PAGES[path];
  document.documentElement.classList.add("site-font");
  if (!conf) return;

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var currentHref = "/" + path + (stage && path === "basic-listening.html" ? "?stage=" + stage : "");
  var isCurrent = function (href) { return href === currentHref; };

  var crumbs = [];
  var area = conf[0] && AREA[conf[0]];
  if (area) crumbs.push(area);
  for (var i = 1; i < conf.length - 1; i++) crumbs.push(conf[i]);
  var current = conf[conf.length - 1];
  var parent = crumbs.length ? crumbs[crumbs.length - 1] : { t: "首頁", h: "/index.html" };

  var menuIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 6h16M4 12h16M4 18h16"/></svg>';

  var html = '<div class="site-shell" role="banner">' +
    '<a class="site-shell-brand" href="/index.html"><img src="/assets/logo-speaking-book.svg" alt="" width="34" height="34"><span>來上客實驗室</span></a>' +
    '<div class="site-shell-crumbs" role="navigation" aria-label="目前位置"><ol>' +
    crumbs.map(function (c) { return '<li><a href="' + c.h + '">' + esc(c.t) + "</a></li>"; }).join("") +
    '<li aria-current="page"><span>' + esc(current) + "</span></li></ol></div>" +
    '<div class="site-shell-actions">' +
    '<a class="site-shell-back" href="' + parent.h + '" aria-label="返回' + esc(parent.t) + '"><span aria-hidden="true">←</span>返回</a>' +
    '<button class="site-shell-menu-btn" type="button" id="siteShellMenuBtn" aria-expanded="false" aria-controls="siteShellDrawer" aria-label="開啟全站快速切換選單">' +
    menuIcon + '<span>選單</span></button>' +
    '</div>' +
    '</div>';

  var me = document.currentScript;
  if (me && me.parentNode === document.body) me.insertAdjacentHTML("afterend", html);
  else document.addEventListener("DOMContentLoaded", function () { document.body.insertAdjacentHTML("afterbegin", html); });
  document.documentElement.classList.add("has-site-shell");
  document.documentElement.setAttribute("data-shell-page", path.replace(/\.html$/, "").replace(/\/$/, "").replace(/[^\w-]/g, "-"));

  // 快速切換選單抽屜（掛在 body 尾端，避免被頁面 stacking context 裁切）
  function buildDrawerHtml() {
    var groups = NAV_GROUPS.map(function (g) {
      var sections = g.sections.map(function (sec) {
        var parentHtml = sec.parent
          ? '<a class="site-drawer-parent' + (isCurrent(sec.parent.h) ? " is-current" : "") + '" href="' + sec.parent.h + '">' + esc(sec.parent.t) + '</a>'
          : "";
        var itemsHtml = sec.items && sec.items.length
          ? '<div class="site-drawer-grid">' + sec.items.map(function (it) {
              return '<a class="site-drawer-link' + (isCurrent(it.h) ? " is-current" : "") + '" href="' + it.h + '">' + esc(it.t) + '</a>';
            }).join("") + '</div>'
          : "";
        return '<div class="site-drawer-sub">' + parentHtml + itemsHtml + '</div>';
      }).join("");
      return '<section class="site-drawer-group">' +
        '<div class="site-drawer-group-head"><span>' + esc(g.area.t) + '</span><a href="' + g.area.h + '">前往總覽 →</a></div>' +
        sections +
        '</section>';
    }).join("");

    return '<div class="site-drawer-backdrop" id="siteShellBackdrop" aria-hidden="true"></div>' +
      '<aside class="site-drawer" id="siteShellDrawer" role="dialog" aria-modal="true" aria-label="全站快速切換選單" aria-hidden="true">' +
      '<div class="site-drawer-head">' +
      '<p class="site-drawer-title"><img src="/assets/logo-speaking-book.svg" alt="" width="28" height="28">快速前往單元</p>' +
      '<button class="site-drawer-close" type="button" id="siteShellCloseBtn" aria-label="關閉選單">×</button>' +
      '</div>' +
      '<div class="site-drawer-body">' + groups + '</div>' +
      '<div class="site-drawer-foot">' +
      '<a class="site-drawer-foot-icon" href="/index.html" aria-label="回首頁" title="回首頁">' +
      '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><!--! Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc. --><path d="M575.8 255.5c0 18-15 32.1-32 32.1l-32 0 .7 160.2c0 2.7-.2 5.4-.5 8.1l0 16.2c0 22.1-17.9 40-40 40l-16 0c-1.1 0-2.2 0-3.3-.1c-1.4 .1-2.8 .1-4.2 .1L416 512l-24 0c-22.1 0-40-17.9-40-40l0-24 0-64c0-17.7-14.3-32-32-32l-64 0c-17.7 0-32 14.3-32 32l0 64 0 24c0 22.1-17.9 40-40 40l-24 0-31.9 0c-1.5 0-3-.1-4.5-.2c-1.2 .1-2.4 .2-3.6 .2l-16 0c-22.1 0-40-17.9-40-40l0-112c0-.9 0-1.9 .1-2.8l0-69.7-32 0c-18 0-32-14-32-32.1c0-9 3-17 10-24L266.4 8c7-7 15-8 22-8s15 2 21 7L564.8 231.5c8 7 12 15 11 24z"/></svg></a>' +
      '<a class="site-drawer-foot-icon" href="/participation.html" aria-label="許願池 / 票選" title="許願池 / 票選">' +
      '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><!--! Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc. --><path d="M96 80c0-26.5 21.5-48 48-48l288 0c26.5 0 48 21.5 48 48l0 304L96 384 96 80zm313 47c-9.4-9.4-24.6-9.4-33.9 0l-111 111-47-47c-9.4-9.4-24.6-9.4-33.9 0s-9.4 24.6 0 33.9l64 64c9.4 9.4 24.6 9.4 33.9 0L409 161c9.4-9.4 9.4-24.6 0-33.9zM0 336c0-26.5 21.5-48 48-48l16 0 0 128 448 0 0-128 16 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48L48 480c-26.5 0-48-21.5-48-48l0-96z"/></svg></a>' +
      '<a class="site-drawer-foot-privacy" href="/privacy.html">隱私權說明</a>' +
      '</div>' +
      '</aside>';
  }

  function initDrawer() {
    if (document.getElementById("siteShellDrawer")) return;
    document.body.insertAdjacentHTML("beforeend", buildDrawerHtml());
    var btn = document.getElementById("siteShellMenuBtn");
    var drawer = document.getElementById("siteShellDrawer");
    var backdrop = document.getElementById("siteShellBackdrop");
    var closeBtn = document.getElementById("siteShellCloseBtn");
    if (!btn || !drawer || !backdrop || !closeBtn) return;

    function setOpen(open) {
      drawer.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      backdrop.setAttribute("aria-hidden", open ? "false" : "true");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      document.documentElement.classList.toggle("site-drawer-open", open);
      if (open) closeBtn.focus();
      else btn.focus();
    }

    btn.addEventListener("click", function () { setOpen(!drawer.classList.contains("is-open")); });
    closeBtn.addEventListener("click", function () { setOpen(false); });
    backdrop.addEventListener("click", function () { setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) setOpen(false);
    });
  }

  // 遊戲頁最下方：許願池 / 票選遊戲（一起參與、隱私權說明本身不加）
  if (path !== "participation.html" && path !== "privacy.html") {
    var foot = '<div class="site-foot"><a class="site-foot-link" href="/participation.html" aria-label="前往許願池與票選遊戲">' +
      '<span class="site-foot-avatar" aria-hidden="true"><img src="/assets/participation-girl-megaphone-avatar-96.webp" alt="" width="40" height="40"><i></i></span>' +
      '<span class="site-foot-label">許願池 / 票選遊戲</span><span class="site-foot-arrow" aria-hidden="true">›</span></a></div>';
    var addFoot = function () { if (!document.querySelector(".site-foot")) document.body.insertAdjacentHTML("beforeend", foot); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addFoot); else addFoot();
    document.documentElement.classList.add("has-site-foot");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initDrawer);
  else initDrawer();

  var st = document.createElement("style");
  st.textContent = "html.has-site-shell :is(" + HIDE + "){display:none!important}html.has-site-shell :is(" + HIDE + ")::before,html.has-site-shell :is(" + HIDE + ")::after{content:none!important}";
  document.head.appendChild(st);
})();
