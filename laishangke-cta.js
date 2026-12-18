/**
 * 「到來上客繼續學」按鈕（全站共用）
 * 遊戲完成時，在完成畫面放一個連到來上客（12basic）對應課的按鈕。
 *
 * 用法：
 *   <script src="/laishangke-cta.js?v=..."></script>
 *   LaishangkeCTA.show(容器元素, { step: 4, semester: 1, no: 2, dialect: "sixian" });
 *   LaishangkeCTA.hide(容器元素);   // 換課或重玩時收起來
 *   LaishangkeCTA.inline(容器元素, { 同上 });  // 課名旁一直顯示的小字連結
 *   選填：kicker（大按鈕上面那行小字）、prefix（小字連結開頭，預設「這課在來上客：」）
 *   LaishangkeCTA.showHome(容器元素, { sub: "副標小字" });  // 沒有對應課別的遊戲：連到來上客首頁
 *   LaishangkeCTA.cornerHome();  // 畫面右下角固定一個小字「到來上客繼續學→」連到來上客首頁（placement = "corner"）
 *     手機版（≤600px）預設改放在頁面最底；頁面本身不能捲動時傳 { fixed: true } 讓它一直固定在右下角
 *   LaishangkeCTA.open(url, { placement, lesson });  // 頁面自己用 window.open 開來上客時改用這個
 *
 * step = 年級（1–9；高中 10–12），semester = 1 上 / 2 下，no = 課次
 * dialect = sixian / hailu / dabu / raoping / zhaoan / southSixian（預設 sixian）
 * 課名從 /data/12basic-lessons.json 讀，讀不到就只顯示年級和課次。
 * 點擊由 analytics.js 自動記成 go_to_platform（placement = "end_screen"）。
 */
(function () {
  var DIALECTS = { sixian: 1, hailu: 2, dabu: 3, raoping: 4, zhaoan: 5, southSixian: 6 };
  var DIALECT_NAMES = { sixian: "四縣腔", hailu: "海陸腔", dabu: "大埔腔", raoping: "饒平腔", zhaoan: "詔安腔", southSixian: "南四縣腔" };
  var HS = { "10-1": "部定學分1", "10-2": "部定學分2", "11-1": "選修學分1", "11-2": "選修學分2", "12-1": "選修學分3", "12-2": "選修學分4" };
  var CN = "一二三四五六七八九";
  var page = location.pathname.replace(/^\/+|\.html$/g, "").replace(/\/index$/, "").replace(/\/+$/, "") || "index";

  var dataPromise = null;
  function loadData() {
    if (!dataPromise) {
      dataPromise = fetch("/data/12basic-lessons.json?v=20261202")
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return dataPromise;
  }

  function gradeLabel(step, semester) {
    if (step > 9) return HS[step + "-" + semester] || "";
    return CN[step - 1] + "年級(" + (semester === 1 ? "上" : "下") + ")";
  }

  function buildUrl(o, dialectId) {
    var u = new URL("https://12basic.hakka.gov.tw/lesson");
    u.searchParams.set("step_no", o.step);
    u.searchParams.set("semester_no", o.semester);
    u.searchParams.set("dialect_id", dialectId);
    u.searchParams.set("type_no", 1);
    u.searchParams.set("no", o.no);
    u.searchParams.set("utm_source", "laishangke_lab");
    u.searchParams.set("utm_medium", "minigame");
    u.searchParams.set("utm_campaign", page);
    u.searchParams.set("utm_content", o.step + "-" + o.semester + "-" + o.no);
    return u.toString();
  }

  var css =
    /* 白底圓角大按鈕，不加框線和陰影（使用者指定）；大標放大加粗讓它一看就是主按鈕 */
    ".lsk-cta{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;" +
    "margin:16px 0 8px;padding:15px 18px;min-height:78px;" +
    "border:0;border-radius:16px;background:#fff;" +
    "color:var(--lsk-accent,#1F3A5F);text-decoration:none;text-align:left;cursor:pointer;" +
    "font-family:'Noto Sans TC',sans-serif;transition:transform .18s,background .18s}" +
    ".lsk-cta:hover{background:var(--lsk-hover,#F3EBD6);transform:translateY(-2px)}" +
    ".lsk-cta:active{transform:translateY(1px)}" +
    ".lsk-cta:focus-visible{outline:3px solid var(--lsk-accent,#1F3A5F);outline-offset:4px}" +
    ".lsk-cta[hidden]{display:none}" +
    ".lsk-cta .lsk-ico{flex:none;width:44px;height:44px;border-radius:50%;display:flex;" +
    "align-items:center;justify-content:center;background:var(--lsk-accent,#1F3A5F);color:#fff;font-size:21px}" +
    ".lsk-cta .lsk-txt{flex:1;min-width:0;line-height:1.4}" +
    ".lsk-cta .lsk-kicker{display:block;margin-bottom:2px;font-size:13px;font-weight:700;color:#59636e}" +
    ".lsk-cta .lsk-title{display:block;font-size:18px;font-weight:900;line-height:1.35}" +
    ".lsk-cta .lsk-sub{display:block;margin-top:3px;font-size:13px;line-height:1.45;color:#4b5563}" +
    ".lsk-cta .lsk-go{flex:none;font-size:25px;font-weight:900}" +
    "@media(max-width:520px){.lsk-cta{gap:10px;padding:13px 14px;min-height:74px}" +
    ".lsk-cta .lsk-ico{width:38px;height:38px;font-size:18px}.lsk-cta .lsk-title{font-size:17px}" +
    ".lsk-cta .lsk-sub{font-size:12px}.lsk-cta .lsk-go{font-size:21px}}" +
    "@media(prefers-reduced-motion:reduce){.lsk-cta{transition:none}}" +
    "html body .lsk-inline{display:inline-flex;align-items:center;gap:6px;" +
    "padding:5px 14px;border-radius:999px;border:0!important;" +
    "background:#eef5ee;color:#246b50;" +
    "font-family:'GenSekiGothic2TW','Noto Sans TC',sans-serif;font-size:13px;font-weight:700;" +
    "line-height:1.35;letter-spacing:.01em;" +
    "text-decoration:none!important;text-shadow:none!important;opacity:1!important;" +
    "transition:background-color .16s ease,color .16s ease,transform .16s ease}" +
    "html body .lsk-inline::before{content:'';flex:none;width:14px;height:14px;background:currentColor;" +
    "-webkit-mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z'/%3E%3Cpath d='M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z'/%3E%3C/svg%3E\") center/contain no-repeat;" +
    "mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z'/%3E%3Cpath d='M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z'/%3E%3C/svg%3E\") center/contain no-repeat}" +
    "html body .lsk-inline:hover{background:#dff0e2;color:#1b543e;transform:translateY(-1px);border:0!important;text-decoration:none!important}" +
    "html body .lsk-inline.lsk-inline-related{background:#f5eed8;color:#6d5420}" +
    "html body .lsk-inline.lsk-inline-related:hover{background:#ece1bf;color:#533f15}" +
    "@media(max-width:600px){html body .lsk-inline{font-size:11.5px;padding:4px 11px;gap:5px}" +
    "html body .lsk-inline::before{width:12px;height:12px}}" +
    ".lsk-corner{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:40;" +
    "padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.88);color:#1F3A5F;" +
    "font-family:'Noto Sans TC',sans-serif;font-size:13px;font-weight:700;text-decoration:none;opacity:.85;transition:opacity .18s}" +
    ".lsk-corner:hover{opacity:1;text-decoration:underline}" +
    "@media(max-width:600px){.lsk-corner:not(.lsk-corner-fixed){position:static;display:block;width:max-content;margin:10px 14px 18px auto}}" +
    "@media print{.lsk-corner{display:none}}";

  function ensureStyle() {
    if (document.getElementById("lsk-cta-style")) return;
    var s = document.createElement("style");
    s.id = "lsk-cta-style";
    s.textContent = css;
    document.head.appendChild(s);
  }

  function show(container, o) {
    if (!container || !o) return;
    ensureStyle();
    var dialect = DIALECTS[o.dialect] ? o.dialect : "sixian";
    var a = container.querySelector(".lsk-cta");
    if (!a) {
      a = document.createElement("a");
      a.className = "lsk-cta";
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("data-placement", "end_screen");
      a.innerHTML =
        '<span class="lsk-ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></span>' +
        '<span class="lsk-txt"><span class="lsk-kicker">想學更多客語？</span>' +
        '<span class="lsk-title">到來上客繼續學</span><span class="lsk-sub"></span></span>' +
        '<span class="lsk-go" aria-hidden="true">→</span>';
      container.appendChild(a);
    }
    var key = o.step + "-" + o.semester + "-" + o.no;
    a.setAttribute("data-lesson", key);
    a.href = buildUrl(o, DIALECTS[dialect]);
    var base = gradeLabel(o.step, o.semester) + " 第" + o.no + "課";
    var sub = a.querySelector(".lsk-sub");
    sub.textContent = base + " · " + DIALECT_NAMES[dialect];
    a.querySelector(".lsk-kicker").textContent = o.kicker || "想學更多客語？";
    a.hidden = false;
    loadData().then(function (d) {
      if (!d || a.getAttribute("data-lesson") !== key) return;
      var row = (d.lessons || []).filter(function (r) { return r.id === key; })[0];
      var title = row && row.titles && (row.titles[dialect] || row.titles.sixian);
      if (title) sub.textContent = base + "〈" + title + "〉· " + DIALECT_NAMES[dialect];
    });
  }

  /* 一直顯示的小字連結（放在課名旁邊），點擊記成 placement = "lesson_header" */
  function inline(container, o) {
    if (!container || !o) return;
    ensureStyle();
    var dialect = DIALECTS[o.dialect] ? o.dialect : "sixian";
    var a = container.querySelector(".lsk-inline");
    if (!a) {
      a = document.createElement("a");
      a.className = "lsk-inline";
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("data-placement", "lesson_header");
      container.appendChild(a);
    }
    var isRelated = !!(o.related || (o.prefix && /^相關/.test(o.prefix)));
    a.className = isRelated ? "lsk-inline lsk-inline-related" : "lsk-inline";
    var key = o.step + "-" + o.semester + "-" + o.no;
    a.setAttribute("data-lesson", key);
    a.href = buildUrl(o, DIALECTS[dialect]);
    var prefix = isRelated ? "相關：" : (o.prefix || "這課在來上客：");
    var base = prefix + gradeLabel(o.step, o.semester) + " 第" + o.no + "課";
    a.textContent = base + " ↗";
    a.hidden = false;
    loadData().then(function (d) {
      if (!d || a.getAttribute("data-lesson") !== key) return;
      var row = (d.lessons || []).filter(function (r) { return r.id === key; })[0];
      var title = row && row.titles && (row.titles[dialect] || row.titles.sixian);
      if (title) a.textContent = base + "〈" + title + "〉 ↗";
    });
  }

  /* 沒有對應課別（例如情境應用）時用：大按鈕連到來上客首頁，點擊一樣記成 go_to_platform */
  function showHome(container, o) {
    if (!container) return;
    o = o || {};
    ensureStyle();
    var a = container.querySelector(".lsk-cta");
    if (!a) {
      a = document.createElement("a");
      a.className = "lsk-cta";
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("data-placement", "end_screen");
      a.innerHTML =
        '<span class="lsk-ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></span>' +
        '<span class="lsk-txt"><span class="lsk-kicker"></span>' +
        '<span class="lsk-title">到來上客繼續學</span><span class="lsk-sub"></span></span>' +
        '<span class="lsk-go" aria-hidden="true">→</span>';
      container.appendChild(a);
    }
    var u = new URL("https://12basic.hakka.gov.tw/");
    u.searchParams.set("utm_source", "laishangke_lab");
    u.searchParams.set("utm_medium", "minigame");
    u.searchParams.set("utm_campaign", page);
    u.searchParams.set("utm_content", "home");
    a.href = u.toString();
    a.setAttribute("data-lesson", "home");
    a.querySelector(".lsk-kicker").textContent = o.kicker || "想學更多客語？";
    a.querySelector(".lsk-sub").textContent = o.sub || "12 年國教客語文學習入口網站";
    a.hidden = false;
  }

  /* 右下角固定小字，連到來上客首頁 */
  function cornerHome(o) {
    o = o || {};
    ensureStyle();
    if (document.querySelector(".lsk-corner")) return;
    var a = document.createElement("a");
    a.className = "lsk-corner" + (o.fixed ? " lsk-corner-fixed" : "");
    a.target = "_blank";
    a.rel = "noopener";
    a.setAttribute("data-placement", "corner");
    a.setAttribute("data-lesson", "home");
    var u = new URL("https://12basic.hakka.gov.tw/");
    u.searchParams.set("utm_source", "laishangke_lab");
    u.searchParams.set("utm_medium", "minigame");
    u.searchParams.set("utm_campaign", page);
    u.searchParams.set("utm_content", "corner");
    a.href = u.toString();
    a.textContent = o.text || "到來上客繼續學→";
    (document.body || document.documentElement).appendChild(a);
  }

  function hide(container) {
    var a = container && container.querySelector(".lsk-cta");
    if (a) a.hidden = true;
  }

  /* 課 id 寫法 "4-1-2"（年級-學期-課次）時可直接用 */
  function parseId(id) {
    var m = /^(\d{1,2})-([12])-(\d{1,2})$/.exec(id || "");
    return m ? { step: +m[1], semester: +m[2], no: +m[3] } : null;
  }

  /* 課名寫法「5年上 第1課」時可直接用 */
  function parseTab(tab) {
    var m = /(\d{1,2})年(上|下)\s*第(\d{1,2})課/.exec(tab || "");
    return m ? { step: +m[1], semester: m[2] === "上" ? 1 : 2, no: +m[3] } : null;
  }

  /* 頁面自己用程式開來上客（不是 <a> 連結）時用：補上 UTM、記 go_to_platform，再開新分頁 */
  function open(url, opts) {
    opts = opts || {};
    try {
      var u = new URL(url);
      if (!u.searchParams.has("utm_source")) {
        u.searchParams.set("utm_source", "laishangke_lab");
        u.searchParams.set("utm_medium", "minigame");
        u.searchParams.set("utm_campaign", page);
        if (opts.lesson) u.searchParams.set("utm_content", opts.lesson);
      }
      window.track && window.track("go_to_platform", {
        destination: u.pathname, placement: opts.placement || "", lesson: opts.lesson || ""
      });
      url = u.toString();
    } catch (e) {}
    window.open(url, "_blank", "noopener,noreferrer");
  }

  window.LaishangkeCTA = { show: show, showHome: showHome, cornerHome: cornerHome, inline: inline, hide: hide, open: open, parseId: parseId, parseTab: parseTab };
})();
