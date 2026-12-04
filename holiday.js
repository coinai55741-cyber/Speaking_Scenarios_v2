const DEFAULT_ASR_ENDPOINT = window.SPEECH_API?.endpoint() || "http://localhost:5000/api/speech/recognize";
const ASR_ENDPOINT_STORAGE_KEY = window.SPEECH_API?.storageKey || "speakingDemoSpeechEndpoint";
const RECOGNITION_MODE_STORAGE_KEY = "speakingDemoRecognitionMode";
const ASR_ENDPOINT = getAsrEndpoint();
const ASR_PROVIDERS = {
  taiwan_tongues_zh: {
    label: "Taiwan-Tongues-ASR-CE（華語 v2）",
    provider: "taiwan_tongues",
    language: "zh",
    enabled: true,
    note: "目前可用：用 Taiwan-Tongues-ASR-CE v2.0 走華語辨識流程。"
  },
  hakka_api_hak: {
    label: "客委會 API（客語預留）",
    provider: "hakka_api",
    language: "hak",
    enabled: true,
    note: "線上版使用 Vercel 客語辨識。"
  }
};

function getSelectedAsrProvider() {
  const savedProvider = localStorage.getItem("speakingDemoAsrProvider");
  const providerId = els.asrProviderSelect?.value || savedProvider || "hakka_api_hak";
  const hasVisibleOption = !els.asrProviderSelect || [...els.asrProviderSelect.options].some(option => option.value === providerId);
  return ASR_PROVIDERS[providerId] && hasVisibleOption ? providerId : "hakka_api_hak";
}

function getRecognitionMode() {
  const value = els.recognitionModeSelect?.value || localStorage.getItem(RECOGNITION_MODE_STORAGE_KEY) || "realtime";
  return value === "realtime" ? "realtime" : "file";
}

function updateProviderUi() {
  if (!els.asrProviderSelect) return;
  const providerId = getSelectedAsrProvider();
  const config = ASR_PROVIDERS[providerId];
  els.asrProviderSelect.value = providerId;
  if (els.recognitionModeSelect) els.recognitionModeSelect.value = getRecognitionMode();
  if (els.asrProviderNote) els.asrProviderNote.textContent = `${config.note} / ${getRecognitionMode() === "realtime" ? "即時辨識" : "檔案辨識"}`;
  if (els.debugProvider) {
    els.debugProvider.textContent = `${config.label} / ${config.enabled ? "可用" : "預留"}`;
  }

  if (typeof updateHitStatus === 'function' && els.answerInput) {
    updateHitStatus(els.answerInput.value.trim());
  }
}

function getAsrEndpoint() {
  const urlParams = new URLSearchParams(window.location.search);
  // ?asr= 自訂辨識網址僅限內部人員（開發者模式解鎖後）使用
  const devUnlocked = !!(window.DevLock && window.DevLock.isUnlocked());
  const paramUrl = devUnlocked ? urlParams.get('asr') : null;
  const hosted = window.SPEECH_API?.isHostedPage?.();
  const isVercelEndpoint = value => {
    try { return new URL(value).hostname.endsWith('.vercel.app'); }
    catch (error) { return false; }
  };

  if (paramUrl && isAllowedAsrEndpoint(paramUrl) && (!hosted || isVercelEndpoint(paramUrl))) {
    localStorage.setItem(ASR_ENDPOINT_STORAGE_KEY, paramUrl);
    return paramUrl;
  }

  const savedUrl = localStorage.getItem(ASR_ENDPOINT_STORAGE_KEY);
  if (savedUrl && isAllowedAsrEndpoint(savedUrl) && (!hosted || isVercelEndpoint(savedUrl))) {
    return savedUrl;
  }

  return DEFAULT_ASR_ENDPOINT;
}

function isAllowedAsrEndpoint(value) {
  try {
    const url = new URL(value);
    const allowedLocal = url.hostname === "127.0.0.1" || url.hostname === "localhost";
    const allowedTunnel = url.hostname.endsWith(".trycloudflare.com") || url.hostname.endsWith(".ngrok-free.app") || url.hostname.endsWith(".ngrok-free.dev") || url.hostname.endsWith(".onrender.com");
    return (window.SPEECH_API?.isAllowedEndpoint(value) || (["/api/speech/recognize", "/recognize", "/transcribe"].includes(url.pathname) && (allowedLocal || allowedTunnel)));
  } catch (error) {
    return false;
  }
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const dialectLabels = {
  sixian: "四縣腔",
  hailu: "海陸腔",
  dabu: "大埔腔",
  raoping: "饒平腔",
  zhaoan: "詔安腔",
  southSixian: "南四縣腔"
};

const dialectSentences = {
  sixian: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ],
  hailu: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ],
  dabu: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ],
  raoping: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ],
  zhaoan: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ],
  southSixian: [
    "下晝愛共下去打籃球無？",
    "𠊎逐擺打籃球都擲毋準。",
    "阿明當愛在公園肚打籃球"
  ]
};

const tasks = [
  {
    type: "題型一：情境表達",
    title: "邀請小達一起打球",
    prompt: "聽聽看別人怎麼說，試著用自己的客話邀請小達。",
    question: "",
    mandarin: "下午要不要一起去打籃球？",
    audio: "https://dn9mvjhbyvvpc.cloudfront.net/files/66079_4d91b320010330a8105c5893e5fc96a1.mp3",
    image: "./assets/holiday-task-1-invite.webp",
    alt: "小達抱著籃球，阿明邀請他一起打籃球"
  },
  {
    type: "題型二：華語轉客語",
    title: "說出小達的煩惱",
    prompt: "看華語意思，試著用客語說出小達想表達的話。",
    question: "我每次打籃球都投不準。",
    mandarin: "我每次打籃球都投不準。",
    audio: "https://dn9mvjhbyvvpc.cloudfront.net/files/66070_a4747f47f0c1b7c691fe36e1e5dc03f6.mp3",
    image: "./assets/holiday-task-2-miss.webp",
    alt: "小達投籃沒有投進，阿明在旁邊鼓勵他"
  },
  {
    type: "題型三：情境圖片",
    title: "看圖說一說",
    prompt: "  ",
    question: "觀察圖片，用客語完整回答-阿明在哪裡做什麼？",
    mandarin: "阿明喜歡在公園裡打籃球",
    audio: "",
    image: "./assets/scenario-holiday-basketball-hoodie.webp",
    alt: "阿明穿著帽T在公園打籃球"
  }
];

let currentDialect = "sixian";
let currentStep = 0;
let debugMode = false;
let answerChecked = false;
let recorder = null;
let stream = null;
let chunks = [];
let realtimeSession = null;
let realtimeTranscript = "";
let realtimeError = "";
let audioUrl = "";
let isRecording = false;
let isTranscribing = false;
const answers = tasks.map(() => ({
  transcript: "",
  audioUrl: "",
  completed: false,
  needsPractice: false
}));

const els = {
  dialects: [...document.querySelectorAll(".dialect")],
  steps: [...document.querySelectorAll(".step")],
  taskType: document.querySelector("#taskType"),
  taskTitle: document.querySelector("#taskTitle"),
  taskPrompt: document.querySelector("#taskPrompt"),
  questionBox: document.querySelector("#questionBox"),
  sceneImage: document.querySelector("#sceneImage"),
  developerPanel: document.querySelector("#developerPanel"),
  targetSentence: document.querySelector("#targetSentence"),
  sentenceLabel: document.querySelector("#sentenceLabel"),
  sentenceText: document.querySelector("#sentenceText"),
  sentenceMandarin: document.querySelector("#sentenceMandarin"),
  answerInput: document.querySelector("#answerInput"),
  asrStatus: document.querySelector("#asrStatus"),
  missCount: document.querySelector("#missCount"),
  debugToggle: document.querySelector("#debugToggle"),
  scenePlayBtn: document.querySelector("#scenePlayBtn"),
  developerPlayBtn: document.querySelector("#developerPlayBtn"),
  taskAudio: document.querySelector("#taskAudio"),
  recordBtn: document.querySelector("#recordBtn"),
  checkBtn: document.querySelector("#checkBtn"),
  retryBtn: document.querySelector("#retryBtn"),
  finishPanel: document.querySelector("#finishPanel"),
  finishBtn: document.querySelector("#finishBtn"),
  reviewResult: document.querySelector("#reviewResult"),
  missionLayout: document.querySelector(".mission-layout"),
  recordingPanel: document.querySelector("#recordingPanel"),
  recordingStatus: document.querySelector("#recordingStatus"),
  audioPreview: document.querySelector("#audioPreview"),
  asrProviderSelect: document.querySelector("#asrProviderSelect"),
  asrProviderNote: document.querySelector("#asrProviderNote"),
  debugProvider: document.querySelector("#debugProvider"),
  recognitionModeSelect: document.querySelector("#recognitionModeSelect"),
  hitTags: document.querySelector("#hitTags"),
  storyIntro: document.querySelector("#storyIntro"),
  storyStartBtn: document.querySelector("#storyStartBtn"),
  debugNextBtn: document.querySelector("#debugNextBtn"),
  debugAutoFillBtn: document.querySelector("#debugAutoFillBtn")
};

function getFirstLockedStep() {
  const firstIncomplete = answers.findIndex(answer => !answer.completed);
  return firstIncomplete === -1 ? tasks.length : firstIncomplete + 1;
}

function updateStepLocks() {
  const firstLockedStep = getFirstLockedStep();
  els.steps.forEach((step, index) => {
    const isLocked = index > 0 && index >= firstLockedStep;
    step.disabled = isLocked;
    step.setAttribute("aria-disabled", String(isLocked));
    step.classList.toggle("is-locked", isLocked);
  });
}

function renderTask() {
  const task = tasks[currentStep];
  const sentence = dialectSentences[currentDialect][currentStep];
  const saved = answers[currentStep];
  answerChecked = false;
  els.taskType.textContent = task.type;
  els.taskTitle.textContent = task.title;
  els.taskPrompt.textContent = task.prompt;
  els.questionBox.textContent = task.question;
  els.questionBox.hidden = !task.question;
  els.sceneImage.src = task.image;
  els.sceneImage.alt = task.alt;
  if (els.answerInput) els.answerInput.value = saved.transcript;
  els.asrStatus.textContent = saved.transcript || "尚未送出";
  els.missCount.textContent = "0";
  resetRecording({ keepSaved: true });
  restoreRecordingPreview(saved);
  els.steps.forEach((step, index) => step.classList.toggle("is-active", index === currentStep));
  updateStepLocks();
  els.dialects.forEach(button => button.classList.toggle("is-active", button.dataset.dialect === currentDialect));

  if (sentence) {
    els.targetSentence.dataset.available = "true";
    els.sentenceLabel.textContent = dialectLabels[currentDialect];
    els.sentenceText.textContent = sentence;
    els.sentenceMandarin.textContent = task.mandarin;
    els.scenePlayBtn.hidden = currentStep !== 0 || !task.audio;
    els.taskAudio.src = task.audio || "";
    setAudioButtonState(false);
  } else {
    els.targetSentence.dataset.available = "false";
    els.scenePlayBtn.hidden = true;
    els.taskAudio.removeAttribute("src");
    setAudioButtonState(false);
  }
  updateDeveloperMode();
  updateStepLocks();
  updateFinishPanel();
  updateProviderUi();
  updateHitStatus(saved.transcript);
}

function updateHitStatus(transcript) {
  if (!els.hitTags) return;
  const cleanTranscript = (transcript || "").replace(/[。，！？、？\s]/g, "").replace(/准/g, "準");

  const renderBilingualTags = (hakkaWords, mandarinWords) => {
    const providerId = getSelectedAsrProvider();
    const isHakkaApi = ASR_PROVIDERS[providerId]?.language === "hak";

    let html = '';
    if (isHakkaApi) {
      html += '<div style="width: 100%; font-size: 12px; color: #666; margin-bottom: 2px;">客語：</div>';
      hakkaWords.forEach(word => {
        const isHit = cleanTranscript.includes(word);
        html += `<span class="${isHit ? 'is-hit' : ''}">${word}</span>`;
      });
    } else {
      html += '<div style="width: 100%; font-size: 12px; color: #666; margin-bottom: 2px;">華語：</div>';
      mandarinWords.forEach(word => {
        const isHit = cleanTranscript.includes(word);
        html += `<span class="${isHit ? 'is-hit' : ''}">${word}</span>`;
      });
    }
    els.hitTags.innerHTML = html;
  };

  if (currentStep === 0) {
    const hakkaWords = ["下晝", "愛", "共下去", "打", "籃球", "無"];
    const mandarinWords = ["下午", "要不要", "一起", "去", "打", "籃球"];
    renderBilingualTags(hakkaWords, mandarinWords);
  } else if (currentStep === 1) {
    const hakkaWords = ["𠊎", "逐擺", "打", "籃球", "都", "擲", "毋準"];
    const mandarinWords = ["我", "每次", "打", "籃球", "都", "投", "不準"];
    renderBilingualTags(hakkaWords, mandarinWords);
  } else if (currentStep === 2) {
    const placeWord = "公園";
    const activityWords = ["打", "籃球"];

    let html = '<div style="width: 100%; font-size: 12px; color: #666; margin-bottom: 2px;">地點：</div>';
    html += `<span class="${cleanTranscript.includes(placeWord) ? 'is-hit' : ''}">${placeWord}</span>`;

    html += '<div style="width: 100%; font-size: 12px; color: #666; margin-top: 6px; margin-bottom: 2px;">活動：</div>';
    activityWords.forEach(word => {
      const isHit = cleanTranscript.includes(word);
      html += `<span class="${isHit ? 'is-hit' : ''}">${word}</span>`;
    });
    els.hitTags.innerHTML = html;
  }
}

function updateDeveloperMode() {
  els.developerPanel.hidden = !debugMode;
  els.targetSentence.hidden = els.targetSentence.dataset.available !== "true";
  els.developerPlayBtn.hidden = !debugMode || !answerChecked || !tasks[currentStep].audio;
}

function setAudioButtonState(isPlaying) {
  const iconPath = isPlaying ? "M0 0h4v14H0zm7 0h4v14H7z" : "M0 0v14l11-7z";
  const viewBox = isPlaying ? "0 0 11 14" : "0 0 11 14";
  [els.scenePlayBtn, els.developerPlayBtn].forEach(button => {
    button.classList.toggle("is-playing", isPlaying);
    button.setAttribute("aria-label", isPlaying ? "暫停音檔" : "播放音檔");
    const svg = button.querySelector("svg");
    if (svg) svg.setAttribute("viewBox", viewBox);
    const path = button.querySelector("path");
    if (path) path.setAttribute("d", iconPath);
  });
}

async function toggleTaskAudio() {
  if (!els.taskAudio.src) return;
  if (els.taskAudio.paused) {
    await els.taskAudio.play();
    setAudioButtonState(true);
    return;
  }
  els.taskAudio.pause();
  setAudioButtonState(false);
}

function setCheckEnabled(enabled, disabledText = "等待辨識") {
  els.checkBtn.disabled = !enabled;
  els.checkBtn.textContent = enabled ? "送出辨識" : disabledText;
}

function saveCurrentAnswer(options = {}) {
  const saved = answers[currentStep];
  saved.transcript = els.answerInput?.value.trim() || "";
  saved.audioUrl = audioUrl || saved.audioUrl;
  saved.completed = options.completed ?? saved.completed;
  saved.needsPractice = options.needsPractice ?? saved.needsPractice;
}

function restoreRecordingPreview(saved) {
  if (!saved.audioUrl && !saved.completed) return;
  audioUrl = saved.audioUrl;
  els.recordingPanel.hidden = false;
  els.recordingStatus.textContent = saved.completed ? "這題已送出辨識。" : "已保留這題的錄音。";
  if (saved.audioUrl) {
    els.audioPreview.src = saved.audioUrl;
    els.audioPreview.hidden = false;
  }
  if (saved.completed) {
    els.checkBtn.disabled = true;
    els.checkBtn.textContent = "已送出";
  } else {
    setCheckEnabled(Boolean(saved.transcript), "等待辨識");
  }
}

function updateFinishPanel() {
  const allCompleted = answers.every(answer => answer.completed);
  els.finishPanel.hidden = !allCompleted;
  if (!allCompleted) {
    els.reviewResult.hidden = true;
  }
}

function showReview() {
  els.missionLayout.classList.add("is-completing");
  window.setTimeout(() => {
    els.missionLayout.classList.remove("is-completing");
    els.missionLayout.classList.add("is-complete");
    els.missionLayout.innerHTML = `
      <section class="completion-card" aria-labelledby="completionTitle">
        <img class="completion-medal" src="./assets/holiday-completion-medal.webp" alt="休假日任務完成獎牌">
        <p class="completion-kicker">休假日任務完成</p>
        <h2 id="completionTitle">通過測驗～</h2>
        <p class="completion-copy">恭喜你完成「休假日」任務！</p>
        <div id="lskSlot" class="lsk-slot"></div>
        <button id="playAgainBtn" class="completion-button" type="button">再玩一次</button>
      </section>
    `;
    /* 情境應用沒有對應課別，按鈕連到來上客首頁 */
    if (window.LaishangkeCTA) LaishangkeCTA.showHome(document.getElementById("lskSlot"));
    document.querySelector("#playAgainBtn")?.addEventListener("click", () => {
      window.location.reload();
    });
  }, 460);
}

/* 辨識服務連不上：這題先跳過（解鎖下一步，但不算答對），畫面顯示統一的暫停說明 */
function showServiceUnavailable(detail) {
  if (detail) console.warn("[holiday] 辨識服務：", detail);
  const saved = answers[currentStep];
  if (!saved.completed) { saved.completed = true; saved.needsPractice = true; saved.skipped = true; }
  const nextLabel = currentStep < tasks.length - 1
    ? (els.steps[currentStep + 1]?.textContent || "").trim()
    : "完成任務";
  els.asrStatus.textContent = "服務暫停";
  els.recordingStatus.textContent = `客語辨識服務暫停中，這題可以先跳過，請按「${nextLabel}」繼續。`;
  updateStepLocks();
  updateFinishPanel();
}

function isAnswerReady(answer) {
  return Boolean(answer.trim());
}

function needsMorePractice(answer) {
  const text = answer.trim();
  if (!text) return true;
  if (currentStep === 2) {
    return !["阿明", "公園", "籃球"].every(keyword => text.includes(keyword));
  }
  return false;
}

function cleanupStream() {
  if (!stream) return;
  stream.getTracks().forEach(track => track.stop());
  stream = null;
}

function resetRecording(options = {}) {
  if (recorder && isRecording) {
    try { recorder.stop(); } catch (error) { /* already stopped */ }
  }
  realtimeSession?.abort?.();
  realtimeSession = null;
  realtimeTranscript = "";
  realtimeError = "";
  cleanupStream();
  recorder = null;
  chunks = [];
  isRecording = false;
  isTranscribing = false;
  answerChecked = false;
  if (audioUrl && !options.keepSaved) {
    URL.revokeObjectURL(audioUrl);
  }
  audioUrl = "";
  els.recordBtn.classList.remove("is-recording");
  els.recordBtn.textContent = "開始錄音";
  els.recordingPanel.hidden = true;
  els.recordingStatus.textContent = "尚未錄音";
  els.audioPreview.hidden = true;
  els.audioPreview.removeAttribute("src");
  setCheckEnabled(false, "等待辨識");
}

async function toggleRecording() {
  if (isRecording) {
    stopRecording();
    return;
  }
  await startRecording();
}

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    els.recordingPanel.hidden = false;
    els.recordingStatus.textContent = "這個瀏覽器目前不能錄音。可先用開發者模式手動輸入辨識文字。";
    return;
  }

  try {
    resetRecording();
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const useMandarinWeb = getSelectedAsrProvider() === "taiwan_tongues_zh" && window.MANDARIN_WEB_SPEECH;
    const useRealtime = getSelectedAsrProvider() === "hakka_api_hak" && getRecognitionMode() === "realtime" && window.HAKKA_REALTIME_ASR;
    if (useMandarinWeb) {
      realtimeSession = window.MANDARIN_WEB_SPEECH.createSession({
        lang: "zh-TW",
        interimResults: true,
        continuous: false,
        onTranscript(text) {
          realtimeTranscript = text || "";
          if (realtimeTranscript) {
            els.answerInput.value = realtimeTranscript;
            els.asrStatus.textContent = realtimeTranscript;
            els.recordingStatus.textContent = `華語即時辨識：${realtimeTranscript}`;
            updateHitStatus(realtimeTranscript);
            setCheckEnabled(true, "等待辨識");
          }
        },
        onFinal(text) {
          realtimeTranscript = text || realtimeTranscript || "";
          if (realtimeTranscript) {
            els.answerInput.value = realtimeTranscript;
            els.asrStatus.textContent = realtimeTranscript;
            els.recordingStatus.textContent = `華語辨識完成：${realtimeTranscript}`;
            updateHitStatus(realtimeTranscript);
            setCheckEnabled(true, "等待辨識");
            saveCurrentAnswer();
          }
          realtimeSession = null;
        },
        onError(message) {
          realtimeError = message || "華語辨識發生錯誤";
          els.asrStatus.textContent = realtimeError;
        }
      });
      realtimeSession.start();
    } else if (useRealtime) {
      realtimeSession = window.HAKKA_REALTIME_ASR.createSession({
        onTranscript(text) {
          realtimeTranscript = text || "";
          if (realtimeTranscript) {
            els.answerInput.value = realtimeTranscript;
            els.asrStatus.textContent = realtimeTranscript;
            els.recordingStatus.textContent = `即時辨識：${realtimeTranscript}`;
            updateHitStatus(realtimeTranscript);
            setCheckEnabled(true, "等待辨識");
          }
        },
        onFinal(text) {
          realtimeTranscript = text || realtimeTranscript || "";
          if (realtimeTranscript) {
            els.answerInput.value = realtimeTranscript;
            els.asrStatus.textContent = realtimeTranscript;
            els.recordingStatus.textContent = `即時辨識完成：${realtimeTranscript}`;
            updateHitStatus(realtimeTranscript);
            setCheckEnabled(true, "等待辨識");
            saveCurrentAnswer();
          } else if (realtimeError) {
            showServiceUnavailable(realtimeError);
          } else {
            els.asrStatus.textContent = "未辨識出文字";
            els.recordingStatus.textContent = "沒有辨識到文字。請重新錄音，或切換檔案辨識。";
          }
          realtimeSession = null;
        },
        onError(message) {
          realtimeError = message || "即時辨識連線失敗";
          els.asrStatus.textContent = "服務暫停";
        }
      });
      const realtimeOk = await realtimeSession.start(stream);
      if (!realtimeOk) realtimeSession = null;
    }
    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunks = [];

    recorder.addEventListener("dataavailable", event => {
      if (event.data?.size) chunks.push(event.data);
    });

    recorder.addEventListener("stop", () => {
      const type = recorder?.mimeType || "audio/webm";
      const blob = new Blob(chunks, { type });
      audioUrl = URL.createObjectURL(blob);
      els.audioPreview.src = audioUrl;
      els.audioPreview.hidden = false;
      els.recordingPanel.hidden = false;
      const useRealtimeResult = (getSelectedAsrProvider() === "hakka_api_hak" && getRecognitionMode() === "realtime") || getSelectedAsrProvider() === "taiwan_tongues_zh";
      els.recordingStatus.textContent = useRealtimeResult ? `錄音完成：${formatBytes(blob.size)}。等待即時辨識文字...` : `錄音完成：${formatBytes(blob.size)}。正在辨識...`;
      if (useRealtimeResult) {
        realtimeSession?.stop?.();
        setTimeout(() => {
          cleanupStream();
          if (!realtimeTranscript && realtimeError) {
            showServiceUnavailable(realtimeError);   // 連線一開始就失敗時 onFinal 不會被呼叫，這裡補處理
          } else if (!realtimeTranscript) {
            els.asrStatus.textContent = "未辨識出文字";
            els.recordingStatus.textContent = "沒有辨識到文字。請重新錄音，或切換檔案辨識。";
          }
          saveCurrentAnswer();
          updateHitStatus(els.answerInput.value.trim());
        }, 900);
      } else {
        cleanupStream();
        transcribeAudioBlob(blob);
      }
    });

    recorder.start();
    isRecording = true;
    els.recordBtn.classList.add("is-recording");
    els.recordBtn.textContent = "停止錄音";
    els.recordingPanel.hidden = false;
    els.recordingStatus.textContent = "錄音中...再按一次就會停止錄音。";
    els.audioPreview.hidden = true;
    setCheckEnabled(false, "等待辨識");
  } catch (error) {
    cleanupStream();
    isRecording = false;
    els.recordBtn.classList.remove("is-recording");
    els.recordBtn.textContent = "開始錄音";
    els.recordingPanel.hidden = false;
    els.recordingStatus.textContent = "麥克風沒有開啟。請允許瀏覽器使用麥克風，或先用開發者模式手動輸入。";
  }
}

function stopRecording() {
  if (!recorder || !isRecording) return;
  isRecording = false;
  els.recordBtn.classList.remove("is-recording");
  els.recordBtn.textContent = "開始錄音";
  setCheckEnabled(false, "辨識中...");
  els.recordingStatus.textContent = "正在整理錄音...";
  try {
    if (getSelectedAsrProvider() === "hakka_api_hak" && getRecognitionMode() === "realtime") realtimeSession?.stop?.();
    recorder.stop();
  } catch (error) {
    cleanupStream();
    els.recordingStatus.textContent = "錄音停止時發生問題，請再試一次。";
  }
}

async function transcribeAudioBlob(blob) {
  if (!blob) {
    setCheckEnabled(false, "等待辨識");
    return;
  }

  isTranscribing = true;
  setCheckEnabled(false, "辨識中...");
  els.recordingStatus.textContent = "錄音完成，正在發送辨識請求...";

  const formData = new FormData();
  formData.append("audio", blob, "recording.webm");
  const providerId = getSelectedAsrProvider();
  const providerConfig = ASR_PROVIDERS[providerId];
  formData.append("provider_id", providerId);
  formData.append("provider", providerConfig.provider);
  formData.append("language", providerConfig.language);
  formData.append("dialect", currentDialect);
  formData.append("recognizer", providerConfig.language === "hak" ? `hakka-${currentDialect}` : "mandarin");
  formData.append("scene_id", "holiday");
  formData.append("recognition_mode", getRecognitionMode());

  try {
    const response = await fetch(ASR_ENDPOINT, {
      method: "POST",
      body: formData
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `HTTP ${response.status}`);
    }
    const result = window.SPEECH_API?.normalizeResponse(await response.json(), {
      provider: providerConfig.provider,
      provider_id: providerId,
      dialect: currentDialect,
      recognizer: providerConfig.language === "hak" ? `hakka-${currentDialect}` : "mandarin",
      scene_id: "holiday"
    }) || { text: "", ok: false };
    if (result.status === "not_enabled") {
      throw new Error(result.message || "此辨識 API 尚未啟用");
    }
    const text = result.text;
    if (text) {
      els.answerInput.value = text;
      els.asrStatus.textContent = text;
      els.recordingStatus.textContent = `辨識完成：${text}`;
    } else {
      els.asrStatus.textContent = "未辨識出文字";
      els.recordingStatus.textContent = "沒有辨識到文字。開發者模式可手動修正，或重新錄音。";
    }
  } catch (error) {
    console.warn("Local ASR failed / not reachable:", error);
    showServiceUnavailable(error && error.message);
  } finally {
    isTranscribing = false;
    setCheckEnabled(Boolean(els.answerInput.value.trim()), "等待辨識");
    saveCurrentAnswer();
    updateHitStatus(els.answerInput.value.trim());
  }
}

els.dialects.forEach(button => {
  button.addEventListener("click", () => {
    currentDialect = button.dataset.dialect;
    renderTask();
  });
});

els.steps.forEach((button, index) => {
  button.addEventListener("click", () => {
    if (button.disabled || button.classList.contains("is-locked")) return;
    currentStep = index;
    renderTask();
  });
});

els.storyStartBtn?.addEventListener("click", () => {
  window.track && window.track("lesson_start", { lesson: "holiday" });
  els.storyIntro.classList.add("is-leaving");
  window.setTimeout(() => {
    els.storyIntro.hidden = true;
    els.missionLayout.hidden = false;
    els.missionLayout.classList.add("is-entering");
    renderTask();
  }, 520);
});

els.debugToggle.addEventListener("change", event => {
  debugMode = event.target.checked;
  updateDeveloperMode();
});

if (els.asrProviderSelect) {
  els.asrProviderSelect.addEventListener("change", (event) => {
    localStorage.setItem("speakingDemoAsrProvider", event.target.value);
    updateProviderUi();
  });
}

if (els.answerInput) {
  els.answerInput.addEventListener("input", () => {
    const text = els.answerInput.value.trim();
    els.asrStatus.textContent = text || "手動編輯中";
    setCheckEnabled(Boolean(text), "等待辨識");
    saveCurrentAnswer();
    updateHitStatus(text);
  });
}

els.scenePlayBtn.addEventListener("click", () => {
  // GA4：只記「開始播放」，暫停不算
  if (els.taskAudio.src && els.taskAudio.paused) window.track && window.track("replay_audio", { lesson: "holiday", question: String(currentStep + 1) });
  toggleTaskAudio();
});

els.developerPlayBtn.addEventListener("click", () => {
  toggleTaskAudio();
});

els.taskAudio.addEventListener("ended", () => {
  setAudioButtonState(false);
});

els.taskAudio.addEventListener("pause", () => {
  if (!els.taskAudio.ended) setAudioButtonState(false);
});

els.taskAudio.addEventListener("play", () => {
  setAudioButtonState(true);
});

els.recordBtn.addEventListener("click", () => {
  toggleRecording();
});

els.retryBtn.addEventListener("click", () => {
  answers[currentStep] = {
    transcript: "",
    audioUrl: "",
    completed: false,
    needsPractice: false
  };
  resetRecording();
  if (els.answerInput) els.answerInput.value = "";
  els.asrStatus.textContent = "尚未送出";
  els.missCount.textContent = "0";
  updateStepLocks();
  updateFinishPanel();
});

els.finishBtn.addEventListener("click", () => {
  // GA4：correct = 已送出且不需再練習的題數；正在播完成動畫時不重複記
  if (!els.missionLayout.classList.contains("is-completing")) window.track && window.track("lesson_complete", { lesson: "holiday", correct: answers.filter(a => a.completed && !a.needsPractice).length, total: tasks.length });
  showReview();
});

els.debugNextBtn?.addEventListener("click", () => {
  cleanupStream();
  if (isRecording && recorder) {
    try { recorder.stop(); } catch (e) { }
    isRecording = false;
  }
  if (realtimeSession) {
    try { realtimeSession.stop?.(); } catch (e) { }
    realtimeSession = null;
  }

  // If still on intro screen, enter task
  if (els.storyIntro && !els.storyIntro.hidden) {
    els.storyIntro.hidden = true;
    els.missionLayout.hidden = false;
    els.missionLayout.classList.add("is-entering");
    currentStep = 0;
    renderTask();
    return;
  }

  // Auto mark current task completed with standard answer
  const stdAnswer = dialectSentences[currentDialect][currentStep] || "";
  answers[currentStep].transcript = stdAnswer;
  answers[currentStep].completed = true;
  answers[currentStep].needsPractice = false;
  if (els.answerInput) els.answerInput.value = stdAnswer;
  els.asrStatus.textContent = stdAnswer;

  if (currentStep < tasks.length - 1) {
    currentStep++;
    renderTask();
  } else {
    updateDeveloperMode();
    updateStepLocks();
    updateFinishPanel();
    showReview();
  }
});

els.debugAutoFillBtn?.addEventListener("click", () => {
  cleanupStream();
  const stdAnswer = dialectSentences[currentDialect][currentStep] || "";
  if (els.answerInput) els.answerInput.value = stdAnswer;
  answers[currentStep].transcript = stdAnswer;
  answers[currentStep].completed = true;
  answers[currentStep].needsPractice = false;
  els.asrStatus.textContent = stdAnswer;
  els.checkBtn.textContent = "已送出";
  saveCurrentAnswer({
    completed: true,
    needsPractice: false
  });
  updateHitStatus(stdAnswer);
  updateDeveloperMode();
  updateStepLocks();
  updateFinishPanel();
});

els.checkBtn.addEventListener("click", () => {
  const answer = els.answerInput?.value.trim();
  answerChecked = true;
  els.checkBtn.textContent = answer ? "已送出" : "請先回答";
  els.asrStatus.textContent = answer || "尚未辨識";
  els.missCount.textContent = answer ? "0" : "1";
  saveCurrentAnswer({
    completed: isAnswerReady(answer || ""),
    needsPractice: needsMorePractice(answer || "")
  });
  // GA4：題目以第幾題當代號，不送學生的回答文字
  if (answer) window.track && window.track("answer_result", { lesson: "holiday", question: String(currentStep + 1), result: answers[currentStep].needsPractice ? "wrong" : "correct" });
  updateDeveloperMode();
  updateStepLocks();
  updateFinishPanel();
});

els.missionLayout.hidden = true;
renderTask();















