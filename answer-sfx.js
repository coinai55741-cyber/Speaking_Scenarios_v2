/* 答對音效：接在 /analytics.js 後面載入。
   各頁答對時本來就會送 track("answer_result", {result:"correct"})、整段完成送 track("lesson_complete")，
   這裡包住 window.track，順便播音效：答對一題 S2_m1_next，整段完成 S2_m1_correct。
   跟「我要吃早餐」「口說詞彙卡」用同一組音效。 */
(function () {
  var SRC = { next: "/assets/music/S2_m1_next.mp3", complete: "/assets/music/S2_m1_correct.mp3" };
  var VOL = 0.6;
  var cache = {};
  var lastAt = 0;

  function get(name) {
    if (!cache[name]) {
      var a = new Audio(SRC[name]);
      a.preload = "auto";
      a.volume = VOL;
      cache[name] = a;
    }
    return cache[name];
  }
  function stop(name) {
    var a = cache[name];
    if (a) { try { a.pause(); a.currentTime = 0; } catch (e) {} }
  }
  function play(name) {
    try {
      var a = get(name);
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function onEvent(name, params) {
    if (name === "answer_result" && params && params.result === "correct") {
      lastAt = Date.now();
      play("next");
    } else if (name === "lesson_complete") {
      // 最後一題答對跟整段完成常常同時發生：收掉答對聲，改播完成聲
      var wait = Date.now() - lastAt < 400 ? 350 : 0;
      setTimeout(function () { stop("next"); play("complete"); }, wait);
    }
  }

  function wrap(fn) {
    if (typeof fn !== "function" || fn.__answerSfx) return fn;
    var w = function (name, params) {
      try { onEvent(name, params); } catch (e) {}
      return fn.apply(this, arguments);
    };
    w.__answerSfx = true;
    return w;
  }

  var current = wrap(window.track || function () {});
  try {
    Object.defineProperty(window, "track", {
      configurable: true,
      get: function () { return current; },
      set: function (v) { current = wrap(v); }
    });
  } catch (e) {
    window.track = current;
  }

  // 頁面第一次被點時先載好音檔，答對時不用等
  window.addEventListener("pointerdown", function () { get("next"); get("complete"); }, { once: true, capture: true });
})();
