// 客庄聲音小達人 - 互動邏輯、即時語音辨識與開發者模式 (客/華語切換)
(() => {
  // 從資料檔取得遊戲資料
  const { screens, questions, SFX, hotspots, lessonUrl } = window.FIELD_TRIP_DATA || {};

  if (!screens || !questions) {
    console.error("未載入 field-trip-data.js 遊戲資源！");
    return;
  }

  /* 圖檔已拆成獨立 webp：第一張先顯示，其餘等頁面載完後在背景預先下載，換畫面時就不用等 */
  const preloadedScreens = [];
  const preloadScreens = () => screens.forEach((src, i) => {
    if (i === 0) return;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    preloadedScreens.push(img);
  });
  if (document.readyState === "complete") preloadScreens();
  else window.addEventListener("load", preloadScreens, { once: true });

  /* 長問發音評分用的答案拼音（四縣），來源：來上客 3年上 第1課「公廳」生詞表。
   * 第 4、5 題來上客找不到，暫缺 → 自動模式改用客委會辨識（見 docs/缺拼音題目清單.csv） */
  const QUESTION_PINYIN = { 1: "gungˊ tangˊ", 2: "foˋ fongˇ vugˋ", 3: "zangˊ ngied ban" };
  let scoreSess = null;

  // DOM 元素引用
  const screenImg = document.getElementById("screen");
  const hotspotLayer = document.getElementById("hotspots");
  const toastEl = document.getElementById("toast");
  const helpPanel = document.getElementById("helpPanel");
  const helpTitle = document.getElementById("helpTitle");
  const helpText = document.getElementById("helpText");

  // 底部辨識狀態列 (紅框處)
  const asrBar = document.getElementById("asrBar");
  const asrBadge = document.getElementById("asrBadge");
  const asrMsg = document.getElementById("asrMsg");
  const asrLiveRow = document.getElementById("asrLiveRow");
  const asrLiveText = document.getElementById("asrLiveText");
  const currentApiBadge = document.getElementById("currentApiBadge");

  // 開發者模式元素 (同 holiday.html)
  const debugToggle = document.getElementById("debugToggle");
  const developerPanel = document.getElementById("developerPanel");
  const sentenceText = document.getElementById("sentenceText");
  const sentenceMandarin = document.getElementById("sentenceMandarin");
  const asrStatusText = document.getElementById("asrStatusText");
  const debugScore = document.getElementById("debugScore");
  const answerInput = document.getElementById("answerInput");
  const debugCompareBtn = document.getElementById("debugCompareBtn");
  const asrProviderSelect = document.getElementById("asrProviderSelect");
  const recognitionModeSelect = document.getElementById("recognitionModeSelect");
  const asrProviderNote = document.getElementById("asrProviderNote");

  // 遊戲狀態
  let state = {
    screen: 0,
    score: 0,
    completed: [false, false, false, false, false],
    badgePlayed: false
  };

  let lessonAudio = null;
  let activeSfx = null;
  let toastTimer = null;
  let isRecording = false;
  let recTimeout = null;
  let mediaRecorder = null;
  let audioChunks = [];
  let activeMandarinSession = null;
  /* 題目頁開放「下一題」的題號（服務暫停或念錯 3 次時開放，不給分） */
  let nextUnlockedFor = null;
  /* 服務暫停而鎖住的題號：這題不能跳過、也不開放「下一題」，等服務恢復再念 */
  let lockedFor = null;
  /* 目前這題念錯次數（重念不歸零，換題才歸零） */
  let wrongAttempts = { qId: null, count: 0 };

  // 是否切換至華語辨識
  function isMandarinMode() {
    return asrProviderSelect?.value === "taiwan_tongues_zh";
  }

  // 根據當前畫面找出對應題目
  const qForScreen = (s) => questions.find((q) => q.before === s || q.after === s);

  // 顯示提示訊息 (Toast)
  function showToast(message, ms = 2500) {
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, ms);
  }

  // 播放音效
  function playSfx(name) {
    const url = SFX[name];
    if (!url) return Promise.resolve();
    if (activeSfx) {
      activeSfx.pause();
      activeSfx.currentTime = 0;
    }
    activeSfx = new Audio(url);
    activeSfx.volume = name === "click" ? 0.28 : 0.4;
    return activeSfx.play().catch(() => {});
  }

  // 跳過音效：短促下滑的「咻」聲（以 Web Audio 合成，不需音檔）
  function playSkipSfx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.25, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
      osc.onended = () => ctx.close();
    } catch (error) {
      // 瀏覽器不支援 Web Audio 時略過音效
    }
  }

  // 播放客語示範音檔
  function playLesson(url) {
    if (!url) {
      showToast("第5題正式句型音檔尚未提供；請直接按住說話挑戰！", 3000);
      return;
    }
    if (lessonAudio) {
      lessonAudio.pause();
      lessonAudio.currentTime = 0;
    }
    lessonAudio = new Audio(url);
    lessonAudio.play().catch(() => showToast("音檔播放失敗。"));
  }

  // 更新底部辨識回饋狀態列 (紅框處)
  function setAsrState(kind, badge, msg, liveText = "") {
    asrBar.className = `asr-bar asr-${kind}`;
    if (badge) asrBadge.textContent = badge;
    if (msg) asrMsg.textContent = msg;

    if (liveText !== "") {
      asrLiveRow.hidden = false;
      asrLiveText.textContent = liveText || "（辨識中⋯）";
    } else {
      asrLiveRow.hidden = true;
    }
  }

  // 更新開發者面板資訊
  function updateDeveloperPanel() {
    if (!developerPanel || developerPanel.hidden) return;
    const q = qForScreen(state.screen) || questions[0];
    if (sentenceText) sentenceText.textContent = q.answer;
    if (sentenceMandarin) sentenceMandarin.textContent = `華語對應：${q.mandarinAnswer || q.answer}`;
    if (debugScore) debugScore.textContent = `${state.score} 分`;
  }

  // 渲染當前畫面與熱區按鈕
  function render() {
    screenImg.src = screens[state.screen];

    const isMandarin = isMandarinMode();
    const q = qForScreen(state.screen);
    if (q && window.HAKKA_SCORE) HAKKA_SCORE.setCurrent({ pinyin: QUESTION_PINYIN[q.id] || "", text: q.answer });

    if (q) {
      const targetTxt = isMandarin ? (q.mandarinAnswer || q.answer) : q.answer;
      if (q.before === state.screen) {
        setAsrState(
          "idle",
          isMandarin ? `第 ${q.id} 題 (華語)` : `第 ${q.id} 題 (客語)`,
          `請點擊右側「換你講看啊」，說出「${targetTxt}」`
        );
      } else if (q.after === state.screen) {
        setAsrState(
          "success",
          `第 ${q.id} 題 通過`,
          `✓ 答對了！命中「${targetTxt}」，請點擊右下角「下一題」繼續`
        );
      }
    } else if (state.screen === 0) {
      setAsrState("idle", "挑戰準備", "點選畫面中央「開始挑戰」進入客庄聲音小達人");
    } else if (state.screen >= 11) {
      setAsrState("success", "全部通關", `🎉 恭喜完成 5 題挑戰！總得分：${state.score} 分`);
    }

    // GA4：進入第 1 題算開始、進入通關畫面算完成（各只記一次，重新開始會換新的 state）
    if (state.screen === 1 && !state.startTracked) {
      state.startTracked = true;
      window.track && window.track("lesson_start", { lesson: "field-trip" });
    }
    if (state.screen >= 11 && !state.completeTracked) {
      state.completeTracked = true;
      window.track && window.track("lesson_complete", { lesson: "field-trip", correct: state.completed.filter(Boolean).length, total: questions.length, score: state.score });
    }

    updateDeveloperPanel();
    renderHotspots();
  }

  // 建立當前畫面的熱區按鈕（題目頁已開放「下一題」時，沿用結算頁右下角的「下一題」熱區）
  function renderHotspots() {
    hotspotLayer.innerHTML = "";
    const q = qForScreen(state.screen);
    const locked = q && q.before === state.screen && lockedFor === q.id;
    const unlocked = !locked && q && q.before === state.screen && nextUnlockedFor === q.id;
    const unlockedNextBtn = document.getElementById("unlockedNextBtn");
    if (unlockedNextBtn) unlockedNextBtn.style.display = unlocked ? "" : "none";
    const skipBtn = document.getElementById("skipBtn");
    if (skipBtn) skipBtn.style.display = locked ? "none" : "";
    const currentHotspots = (hotspots[state.screen] || [])
      .concat(unlocked ? (hotspots[q.after] || []).filter((h) => h.a === "next" || h.a === "finish") : []);
    currentHotspots.forEach((h) => {
      const btn = document.createElement("button");
      btn.className = "hotspot";
      btn.setAttribute("aria-label", h.l);
      btn.style.left = `${h.x * 100}%`;
      btn.style.top = `${h.y * 100}%`;
      btn.style.width = `${h.w * 100}%`;
      btn.style.height = `${h.h * 100}%`;
      btn.addEventListener("click", () => handle(h.a));
      hotspotLayer.appendChild(btn);
    });
  }

  // 開啟說明對話框
  function openHelp(title, text) {
    helpTitle.textContent = title;
    helpText.textContent = text;
    helpPanel.hidden = false;
  }

  /* 辨識失敗時：
   * - 這題需要的辨識服務連不上（長問評分；用客委會的題目則是客委會）：鎖住這題，不能跳過，顯示暫停中，請稍後再試
   * - 同一題念錯 3 次：開放「下一題」，也可以再念一次 */
  const MAX_FAILED_ATTEMPTS = 3;
  function unlockNext(q) {
    nextUnlockedFor = q.id;
    if (state.screen === q.before) renderHotspots();
  }

  function showServiceUnavailable(q) {
    lockedFor = q.id;
    setAsrState("retry", "⚠️ 服務暫停", "客語辨識服務暫停中，請稍後再試。", "（尚無辨識文字）");
    renderHotspots();
  }

  function countFailedAttempt(q) {
    if (wrongAttempts.qId !== q.id) wrongAttempts = { qId: q.id, count: 0 };
    wrongAttempts.count += 1;
    if (wrongAttempts.count < MAX_FAILED_ATTEMPTS) return;
    unlockNext(q);
    asrMsg.textContent = "這題先到這裡，可以按「下一題」繼續，也可以再念一次。";
  }

  /* ─────────────────────────────────────────────────────────────
   * 客語/華語即時串流 ASR 核心模組 (WebSocket + 16kHz PCM)
   * ───────────────────────────────────────────────────────────── */
  const ASR = (() => {
    let ws = null;
    let ctx = null;
    let srcNode = null;
    let node = null;
    let closed = false;
    let ready = false;
    let buf = [];
    let segs = {};

    function downsample(buffer, fromRate, toRate = 16000) {
      if (fromRate === toRate) {
        const out = new Int16Array(buffer.length);
        for (let i = 0; i < buffer.length; i++) {
          const s = Math.max(-1, Math.min(1, buffer[i]));
          out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        return out;
      }
      const ratio = fromRate / toRate;
      const outLen = Math.floor(buffer.length / ratio);
      const out = new Int16Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const s = Math.max(-1, Math.min(1, buffer[Math.floor(i * ratio)]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    }

    function stopAudio() {
      if (node) {
        try { node.disconnect(); } catch (e) {}
        node = null;
      }
      if (srcNode) {
        try { srcNode.disconnect(); } catch (e) {}
        srcNode = null;
      }
    }

    async function start(stream, onTranscript, onDone, onError) {
      closed = false;
      ready = false;
      buf = [];
      segs = {};

      const ticketUrl =
        window.SPEECH_API?.realtimeTicketUrl() || "http://localhost:5000/ticket";

      let tk = null;
      try {
        const r = await fetch(ticketUrl, { method: "POST" });
        if (r.ok) tk = await r.json();
        if (!tk?.url || !tk?.ticket) throw new Error(tk?.error || "無法取得辨識憑證");
      } catch (e) {
        if (window.SPEECH_API?.isLocalHost?.()) {
          try {
            const r2 = await fetch("http://localhost:5000/ticket", { method: "POST" });
            if (r2.ok) tk = await r2.json();
          } catch (err2) {}
        }
        if (!tk?.url || !tk?.ticket) {
          onError("無法連線至語音辨識服務（請確認 ASR Server 已啟動）");
          return false;
        }
      }

      const query =
        "?ticket=" +
        encodeURIComponent(tk.ticket) +
        "&type=raw&rate=16000&channel=1&charactersToNumbers=0&noSpeechTimeout=20";

      try {
        ws = new WebSocket(tk.url + query);
      } catch (e) {
        onError("無法建立語音串流連線");
        return false;
      }

      ws.binaryType = "arraybuffer";

      ws.onmessage = (ev) => {
        let m;
        try {
          m = JSON.parse(ev.data);
        } catch (e) {
          return;
        }

        if (m.code === 180) {
          ready = true;
          buf.forEach((b) => {
            try { ws.send(b); } catch (e) {}
          });
          buf = [];
          return;
        }

        if (m.code === 200 && m.result) {
          m.result.forEach((r) => {
            if (r.transcript) {
              segs[r.segment || 0] = r.transcript;
            }
          });
          const currentText = Object.keys(segs)
            .sort((a, b) => a - b)
            .map((k) => segs[k])
            .join("");
          onTranscript(currentText);
        }

        if (m.code === 204 || m.end === 1) {
          finish(onDone);
        }

        if (m.code >= 400) {
          onError(`辨識服務代碼 ${m.code}: ${m.message || ""}`);
          try { ws.close(); } catch (e) {}
        }
      };

      ws.onerror = () => {
        if (!closed) onError("語音串流連線中斷");
      };

      ws.onclose = () => {
        if (!closed) finish(onDone);
      };

      ctx = new (window.AudioContext || window.webkitAudioContext)();
      srcNode = ctx.createMediaStreamSource(stream);
      node = ctx.createScriptProcessor(4096, 1, 1);

      node.onaudioprocess = (e) => {
        if (!ws || ws.readyState > 1) return;
        const pcm = downsample(e.inputBuffer.getChannelData(0), ctx.sampleRate);
        if (ready) {
          try { ws.send(pcm.buffer); } catch (err) {}
        } else if (buf.length < 60) {
          buf.push(pcm.buffer);
        }
      };

      srcNode.connect(node);
      node.connect(ctx.destination);
      return true;
    }

    function stop() {
      stopAudio();
      if (ws && ws.readyState === 1) {
        try { ws.send("EOS"); } catch (e) {}
      }
    }

    function finish(onDone) {
      if (closed) return;
      closed = true;
      stopAudio();
      try { if (ctx) ctx.close(); } catch (e) {} ctx = null;
      try { if (ws) ws.close(); } catch (e) {} ws = null;
      const finalText = Object.keys(segs)
        .sort((a, b) => a - b)
        .map((k) => segs[k])
        .join("");
      onDone(finalText);
    }

    function abort() {
      closed = true;
      stopAudio();
      try { if (ctx) ctx.close(); } catch (e) {} ctx = null;
      try { if (ws) ws.close(); } catch (e) {} ws = null;
    }

    return { start, stop, abort };
  })();

  /* ─────────────────────────────────────────────────────────────
   * 題目比對演算法 (支援客語/華語雙語比對與同義詞容錯)
   * ───────────────────────────────────────────────────────────── */
  function normalizeText(str) {
    return String(str || "")
      .replace(/[\s，,。！？!?、；;：「」『』（）()/]/g, "")
      .trim();
  }

  function checkAnswerMatch(q, recognizedText) {
    const rawGot = normalizeText(recognizedText);
    if (!rawGot) return false;

    const isMandarin = isMandarinMode();

    if (isMandarin) {
      // ── 華語比對 ──
      // 第 1 題：宗祠 / 祖堂
      if (q.id === 1) {
        return (
          rawGot.includes("宗祠") ||
          rawGot.includes("祖堂") ||
          rawGot.includes("祠堂") ||
          rawGot.includes("宗廟")
        );
      }
      // 第 2 題：三合院 / 四合院
      if (q.id === 2) {
        return (
          rawGot.includes("三合院") ||
          rawGot.includes("四合院") ||
          rawGot.includes("合院") ||
          rawGot.includes("三合") ||
          rawGot.includes("四合")
        );
      }
      // 第 3 題：元宵節
      if (q.id === 3) {
        return (
          rawGot.includes("元宵節") ||
          rawGot.includes("元宵") ||
          rawGot.includes("上元節")
        );
      }
      // 第 4 題：拜拜 / 拜神 / 祭拜
      if (q.id === 4) {
        return (
          rawGot.includes("拜拜") ||
          rawGot.includes("拜神") ||
          rawGot.includes("祭拜") ||
          rawGot.includes("拜")
        );
      }
      // 第 5 題：這是宗祠 / 祖堂，也是三合院 / 四合院
      if (q.id === 5) {
        const hasZong = rawGot.includes("宗祠") || rawGot.includes("祖堂");
        const hasYuan = rawGot.includes("三合院") || rawGot.includes("四合院") || rawGot.includes("合院");
        if (hasZong && hasYuan) return true;

        const rawTarget = normalizeText(q.mandarinAnswer || "");
        let hitCount = 0;
        for (const ch of rawTarget) {
          if (rawGot.includes(ch)) hitCount++;
        }
        return hitCount / rawTarget.length >= 0.55;
      }
    } else {
      // ── 客語比對 ──
      // 第 1 題：公廳
      if (q.id === 1) {
        return (
          rawGot.includes("公廳") ||
          rawGot.includes("公亭") ||
          rawGot.includes("廳") ||
          rawGot.includes("公")
        );
      }
      // 第 2 題：伙房屋
      if (q.id === 2) {
        return (
          rawGot.includes("伙房屋") ||
          rawGot.includes("伙房") ||
          rawGot.includes("火房屋") ||
          rawGot.includes("火房") ||
          rawGot.includes("房屋")
        );
      }
      // 第 3 題：正月半
      if (q.id === 3) {
        return (
          rawGot.includes("正月半") ||
          rawGot.includes("正月") ||
          rawGot.includes("月半")
        );
      }
      // 第 4 題：拜牙 (支援 拜𠊎 / 拜厓 / 拜牙 / 拜喏)
      if (q.id === 4) {
        return (
          rawGot.includes("拜牙") ||
          rawGot.includes("拜𠊎") ||
          rawGot.includes("拜厓") ||
          rawGot.includes("拜喏") ||
          rawGot.includes("拜芽") ||
          rawGot.includes("拜")
        );
      }
      // 第 5 題：該係公廳，乜係伙房屋。
      if (q.id === 5) {
        const hasGongTing = rawGot.includes("公廳") || rawGot.includes("公亭");
        const hasHuoFang = rawGot.includes("伙房") || rawGot.includes("火房");
        if (hasGongTing && hasHuoFang) return true;

        const rawTarget = normalizeText(q.answer);
        let hitCount = 0;
        for (const ch of rawTarget) {
          if (rawGot.includes(ch)) hitCount++;
        }
        return hitCount / rawTarget.length >= 0.65;
      }
    }

    const rawDefault = normalizeText(isMandarin ? q.mandarinAnswer : q.answer);
    return rawGot.includes(rawDefault) || rawDefault.includes(rawGot);
  }

  /* 最後判定：先用上面的關鍵字清單快速比對；客語沒過的話，
   * 再把辨識結果與標準答案都轉成拼音比（同音錯別字也算對）。 */
  async function judgeAnswer(q, recognizedText) {
    if (checkAnswerMatch(q, recognizedText)) return true;
    if (isMandarinMode() || !window.HAKKA_PINYIN || !normalizeText(recognizedText)) return false;
    const r = await window.HAKKA_PINYIN.judge(q.answer, recognizedText, { dialect: "sixian" });
    if (r.method !== "pinyin") return false;   // 轉拼音失敗：維持關鍵字判定結果
    return q.id === 5 ? r.ratio >= 0.65 : r.pass;
  }

  /* ─────────────────────────────────────────────────────────────
   * 錄音與檔案/串流辨識流程
   * ───────────────────────────────────────────────────────────── */
  let mediaStream = null;

  async function startRecording() {
    const q = qForScreen(state.screen);
    if (!q) return;

    if (isRecording) {
      stopRecording();
      return;
    }

    const isMandarin = isMandarinMode();
    const selectedMode = recognitionModeSelect?.value || "realtime";
    const mode = isMandarin ? "file" : selectedMode;
    const targetLabel = isMandarin ? (q.mandarinAnswer || q.answer) : q.answer;

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      isRecording = true;
      await playSfx("recordCue");

      setAsrState(
        "recording",
        isMandarin ? "🎙️ 錄音中 (華語)" : "🎙️ 錄音中 (客語)",
        `正在收音⋯ 請說出「${targetLabel}」`,
        "（聆聽中⋯）"
      );
      if (asrStatusText) asrStatusText.textContent = "錄音收音中⋯";

      const maxSec = q.id === 5 ? 9000 : 6500;
      clearTimeout(recTimeout);
      recTimeout = setTimeout(() => {
        if (isRecording) stopRecording();
      }, maxSec);

      // 自動模式下有拼音的題目一律用長問評分（不因一次評分失敗就改走客委會辨識）；開發者手動選的模式照舊
      const questionHasPinyin = !!QUESTION_PINYIN[q.id];
      const scoreMethod = !window.HAKKA_SCORE ? "hakka"
        : (HAKKA_SCORE.getMode() === "auto" && questionHasPinyin ? "changwen" : HAKKA_SCORE.resolve(QUESTION_PINYIN[q.id]).method);
      if (scoreMethod === "none") {
        isRecording = false; clearTimeout(recTimeout);
        mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null;
        setAsrState("retry", "⚠️ 無法評分", "這題目前無法評分，請再試一次。");
        return;
      }
      if (scoreMethod === "changwen") {
        scoreSess = HAKKA_SCORE.startScoring(mediaStream);
        return;
      }

      let resultHandled = false;
      audioChunks = [];
      mediaRecorder = null;

      if (isMandarin) {
        const finishMandarin = async (transcript) => {
          if (resultHandled) return;
          resultHandled = true;
          isRecording = false;
          clearTimeout(recTimeout);
          if (activeMandarinSession) {
            activeMandarinSession.stop();
            activeMandarinSession = null;
          }
          if (mediaStream) {
            mediaStream.getTracks().forEach((t) => t.stop());
            mediaStream = null;
          }
          await handleRecognitionResult(q, transcript);
        };

        activeMandarinSession = window.MANDARIN_WEB_SPEECH?.createSession?.({
          lang: "zh-TW",
          interimResults: true,
          continuous: false,
          onTranscript(liveTranscript) {
            setAsrState(
              "recording",
              "🎙️ 錄音中 (華語)",
              `正在收音⋯ 請說出「${targetLabel}」`,
              "（聆聽中⋯）"
            );
            if (answerInput) answerInput.value = liveTranscript || "";
            if (asrStatusText) asrStatusText.textContent = liveTranscript ? `即時文字：${liveTranscript}` : "華語辨識中⋯";
            if (liveTranscript && checkAnswerMatch(q, liveTranscript)) {
              finishMandarin(liveTranscript);
            }
          },
          onFinal(finalTranscript) {
            finishMandarin(finalTranscript);
          },
          onError(errMsg) {
            if (resultHandled) return;
            resultHandled = true;
            isRecording = false;
            clearTimeout(recTimeout);
            if (mediaStream) {
              mediaStream.getTracks().forEach((t) => t.stop());
              mediaStream = null;
            }
            setAsrState("retry", "⚠️ 華語辨識提示", errMsg || "辨識中斷，請再試一次。", "（尚無辨識文字）");
            if (asrStatusText) asrStatusText.textContent = errMsg || "辨識中斷";
          }
        });

        if (activeMandarinSession) {
          activeMandarinSession.start();
        }
      } else if (mode !== "realtime") {
        try {
          mediaRecorder = new MediaRecorder(mediaStream);
          mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
          mediaRecorder.onstop = async () => {
            if (resultHandled) return;
            resultHandled = true;
            const blob = new Blob(audioChunks, { type: "audio/webm" });
            await sendAudioFile(blob, q);
          };
          mediaRecorder.start();
        } catch (recErr) {
          console.warn("MediaRecorder start failed:", recErr);
          throw recErr;
        }
      } else {
        const finishRealtime = async (transcript) => {
          if (resultHandled) return;
          resultHandled = true;
          isRecording = false;
          clearTimeout(recTimeout);
          ASR.stop();
          if (mediaStream) {
            mediaStream.getTracks().forEach((t) => t.stop());
            mediaStream = null;
          }
          await handleRecognitionResult(q, transcript);
        };

        const ok = await ASR.start(
          mediaStream,
          (liveTranscript) => {
            setAsrState(
              "recording",
              "🎙️ 錄音中 (客語)",
              `正在收音⋯ 請說出「${targetLabel}」`,
              "（聆聽中⋯）"
            );
            if (answerInput) answerInput.value = liveTranscript || "";
            if (asrStatusText) asrStatusText.textContent = liveTranscript ? `即時文字：${liveTranscript}` : "即時辨識中⋯";
            if (liveTranscript && checkAnswerMatch(q, liveTranscript)) {
              finishRealtime(liveTranscript);
            }
          },
          (finalTranscript) => {
            finishRealtime(finalTranscript);
          },
          (errMsg) => {
            if (resultHandled) return;
            resultHandled = true;
            isRecording = false;
            clearTimeout(recTimeout);
            if (mediaStream) {
              mediaStream.getTracks().forEach((t) => t.stop());
              mediaStream = null;
            }
            showServiceUnavailable(q);
            if (asrStatusText) asrStatusText.textContent = errMsg || "即時連線中斷";
          }
        );

        if (!ok) {
          resultHandled = true;
          isRecording = false;
          clearTimeout(recTimeout);
          if (mediaStream) {
            mediaStream.getTracks().forEach((t) => t.stop());
            mediaStream = null;
          }
        }
      }
    } catch (err) {
      isRecording = false;
      setAsrState(
        "retry",
        "⚠️ 麥克風提示",
        "請允許麥克風權限以進行語音辨識挑戰！"
      );
    }
  }

  function stopRecording() {
    if (!isRecording) return;
    isRecording = false;
    clearTimeout(recTimeout);

    if (scoreSess) {
      const sess = scoreSess; scoreSess = null;
      const q = qForScreen(state.screen);
      setAsrState("recording", "⏳ 評分中", "發音評分中⋯", "（評分中⋯）");
      sess.finish().then((r) => {
        if (mediaStream) { mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null; }
        if (!q || qForScreen(state.screen) !== q) return;
        if (r.ok) handleRecognitionResult(q, "", { pass: r.pass, score: r.score });
        else if (r.silent) setAsrState("retry", "⚠️ 請再試一次", "沒有聽清楚聲音，請靠近麥克風再唸一次。", "（未完成評分）");
        else showServiceUnavailable(q);
      });
      return;
    }

    if (activeMandarinSession) {
      activeMandarinSession.stop();
      activeMandarinSession = null;
    }
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
    ASR.stop();

    setTimeout(() => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
      }
    }, 600);
  }

  // 檔案式辨識發送
  async function sendAudioFile(blob, q) {
    setAsrState("recording", "⏳ 辨識中", "音訊上傳處理中⋯", "（分析中⋯）");
    const isMandarin = isMandarinMode();
    const providerId = asrProviderSelect?.value || (isMandarin ? "taiwan_tongues_zh" : "hakka_api_hak");

    try {
      const form = new FormData();
      form.append("audio", blob, "speaking-field-trip.webm");
      form.append("provider_id", providerId);
      form.append("provider", isMandarin ? "taiwan_tongues" : "hakka_api");
      form.append("language", isMandarin ? "zh" : "hak");
      form.append("dialect", isMandarin ? "mandarin" : "sixian");
      form.append("recognizer", isMandarin ? "mandarin" : "hakka-sixian");

      let endpoint = window.SPEECH_API?.endpoint() || "http://localhost:5000/api/speech/recognize";
      let response = await fetch(endpoint, { method: "POST", body: form }).catch(() => null);
      
      // 華語 Taiwan-Tongues 目前只在本機後端；客語線上版固定走 Vercel，不再退回使用者電腦。
      const isLocalPage = window.SPEECH_API?.isLocalHost?.();
      if ((!response || !response.ok) && isMandarin && isLocalPage) {
        const localForm = new FormData();
        localForm.append("audio", blob, "speaking-field-trip.webm");
        localForm.append("provider_id", "taiwan_tongues_zh");
        localForm.append("language", "zh");

        response = await fetch("http://localhost:5000/transcribe", { method: "POST", body: localForm }).catch(() => null);
        if (!response || !response.ok) {
          response = await fetch("http://127.0.0.1:8000/transcribe", { method: "POST", body: localForm }).catch(() => null);
        }
      }

      if (!response || !response.ok) {
        throw new Error(isMandarin ? "華語辨識需要開啟本機後端" : "客語 Vercel 檔案辨識暫時無法連線");
      }

      const payload = await response.json();
      if (!isMandarin && payload?.error) throw new Error(String(payload.error));

      let text = "";
      if (payload && payload.status !== "not_enabled" && !payload.error) {
        if (typeof payload.text === "string") text = payload.text;
        else if (typeof payload.transcript === "string") text = payload.transcript;
        else if (typeof payload.result === "string") text = payload.result;
        else if (Array.isArray(payload.result)) text = payload.result.join("");
        else if (window.SPEECH_API) text = window.SPEECH_API.textFromPayload(payload);
      }

      // 清理任何 mock 描述字串
      if (text.includes("dialect=") || text.includes("recognizer=")) {
        text = "";
      }

      handleRecognitionResult(q, text);
    } catch (e) {
      if (isMandarin) setAsrState("retry", "⚠️ 辨識提示", "華語辨識需要開啟本機後端。");
      else showServiceUnavailable(q);
    }
  }

  // 處理辨識結果 (分支 A / 分支 B)
  async function handleRecognitionResult(q, transcript, scored) {
    if (lockedFor === q.id) { lockedFor = null; renderHotspots(); } // 服務恢復、有評到分：解鎖
    if (answerInput && !scored) answerInput.value = transcript || "";
    const isPassed = scored ? scored.pass : await judgeAnswer(q, transcript);
    // GA4：沒聽到聲音不算作答；題目以標準答案當代號，不送辨識文字
    if (isPassed || transcript || scored) window.track && window.track("answer_result", { lesson: "field-trip", question: q.answer, result: isPassed ? "correct" : "wrong" });
    const isMandarin = isMandarinMode();
    const targetTxt = isMandarin ? (q.mandarinAnswer || q.answer) : q.answer;

    if (isPassed) {
      // ── 分支 A：辨識成功（通過） ──
      if (!state.completed[q.id - 1]) {
        state.completed[q.id - 1] = true;
        state.score = Math.min(100, state.score + 20);
      }

      setAsrState(
        "success",
        "✅ 辨識成功",
        `命中「${targetTxt}」！獲得 20 分！請點擊右下角「下一題」繼續。`,
        "✓ 唸對了"
      );
      if (asrStatusText) asrStatusText.textContent = `✓ 辨識成功（命中 ${targetTxt}）`;

      await playSfx("correct");
      await playSfx("sparkle");

      // 切換至答對結算底圖 (畫面 2, 4, 6, 8, 10)
      state.screen = q.after;
      render();
    } else {
      // ── 分支 B：辨識未通過（不吻合 / 沒聲音） ──
      setAsrState(
        "retry",
        "⚠️ 請再試一次",
        (transcript || scored)
          ? `跟目標「${targetTxt}」的發音還不太一樣喔！請點「聽一聽」重聽後再次挑戰。`
          : "沒有聽清楚聲音，請靠近麥克風再唸一次。",
        (transcript || scored) ? "再試一次" : "（未偵測到清晰語音）"
      );
      if (asrStatusText) asrStatusText.textContent = `未通過比對（辨識為：${transcript || "無"}）`;
      if (transcript || scored) countFailedAttempt(q);
    }
  }

  // 跳過當前題目功能
  async function skipCurrentQuestion() {
    const q = qForScreen(state.screen);
    if (q && q.before === state.screen && lockedFor === q.id) return; // 服務暫停鎖住中
    if (!q) {
      if (state.screen === 0) {
        state.screen = 1;
        render();
      } else {
        state.screen = Math.min(11, state.screen + 1);
        render();
      }
      return;
    }

    if (state.screen === q.before) {
      // 在題目頁跳過：不給分，也不經過「答對了」結算圖，直接到下一題
      showToast(`已跳過第 ${q.id} 題`);
      window.track && window.track("skip_question", { lesson: "field-trip", question: q.answer });
      playSkipSfx();
      state.screen = Math.min(11, q.after + 1);
      render();
    } else if (state.screen === q.after) {
      // 在結算頁跳過：直接前往下一題
      await playSfx("next");
      state.screen = Math.min(11, state.screen + 1);
      render();
    }
  }

  // 處理熱區點擊事件
  async function handle(action) {
    const q = qForScreen(state.screen);

    if (action === "start") {
      await playSfx("gameStart");
      state.screen = 1;
      render();
      return;
    }

    if (action === "listen") {
      if (q) window.track && window.track("replay_audio", { lesson: "field-trip", question: q.answer });
      playLesson(q?.audio);
      return;
    }

    if (action === "record") {
      startRecording();
      return;
    }

    if (action === "hint") {
      await playSfx("click");
      openHelp("提示", "仔細看中央情境圖，再聽一次正式客語音檔。");
      return;
    }

    if (action === "lesson") {
      await playSfx("click");
      const url =
        lessonUrl ||
        "https://12basic.hakka.gov.tw/lesson?id=9&step_no=3&semester_no=1&dialect_id=1&no=1&type_no=1&mod_no=1#mod-1";
      if (window.LaishangkeCTA) {
        window.LaishangkeCTA.open(url, { placement: "lesson_button", lesson: "3-1-1" });
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      return;
    }

    if (action === "settings") {
      await playSfx("click");
      openHelp("設定", "固定16:9顯示，不裁切。");
      return;
    }

    if (action === "next") {
      await playSfx("next");
      // 題目頁開放的「下一題」（服務暫停／念錯 3 次）：不經過答對結算圖，直接到下一題
      state.screen = q && state.screen === q.before ? Math.min(11, q.after + 1) : Math.min(11, state.screen + 1);
      render();
      return;
    }

    if (action === "finish") {
      await playSfx("complete");
      state.screen = 11;
      render();
      if (!state.badgePlayed) {
        state.badgePlayed = true;
        setTimeout(() => playSfx("badge"), 500);
      }
      return;
    }

    if (action === "badge") {
      await playSfx("click");
      showToast("客庄好聲音徽章已解鎖！");
      return;
    }

    if (action === "return") {
      reset();
      return;
    }
  }

  // 重置遊戲
  function reset() {
    state = {
      screen: 0,
      score: 0,
      completed: [false, false, false, false, false],
      badgePlayed: false
    };
    nextUnlockedFor = null;
    lockedFor = null;
    wrongAttempts = { qId: null, count: 0 };
    render();
    showToast("遊戲已重新開始！");
  }

  // 開發者模式事件綁定
  if (debugToggle) {
    debugToggle.addEventListener("change", () => {
      developerPanel.hidden = !debugToggle.checked;
      updateDeveloperPanel();
    });
  }

  if (window.HAKKA_SCORE) {
    HAKKA_SCORE.configure({ isMandarin: () => isMandarinMode() });
    HAKKA_SCORE.upgradeSelect(asrProviderSelect, { hak: "hakka_api_hak", zh: "taiwan_tongues_zh" });
  }

  if (asrProviderSelect) {
    asrProviderSelect.addEventListener("change", () => {
      const isMandarin = isMandarinMode();
      currentApiBadge.textContent = isMandarin
        ? "語音辨識（華語測試模式）"
        : "即時語音辨識（客語）";
      if (asrProviderNote) {
        asrProviderNote.textContent = isMandarin
          ? "已切換為華語測試：辨識標準答案自動採用華語同義詞比對。"
          : "預設使用客委會客語即時串流辨識。";
      }
      render();
    });
  }

  if (debugCompareBtn) {
    debugCompareBtn.addEventListener("click", () => {
      const q = qForScreen(state.screen);
      if (!q) return;
      const text = answerInput?.value.trim() || "";
      if (!text) {
        showToast("請先在文字框中輸入要測試的字串！");
        return;
      }
      handleRecognitionResult(q, text);
    });
  }

  // 綁定按鈕監聽
  document.getElementById("skipBtn")?.addEventListener("click", skipCurrentQuestion);
  // 服務暫停／念錯 3 次後開放的「下一題」：不給分，直接到下一題
  document.getElementById("unlockedNextBtn")?.addEventListener("click", async () => {
    const q = qForScreen(state.screen);
    if (!q || state.screen !== q.before || nextUnlockedFor !== q.id || lockedFor === q.id) return;
    await playSfx("next");
    state.screen = Math.min(11, q.after + 1);
    render();
  });
  document.getElementById("helpClose")?.addEventListener("click", () => {
    helpPanel.hidden = true;
  });
  document.getElementById("resetBtn")?.addEventListener("click", reset);

  // 初始化畫面
  render();
})();





