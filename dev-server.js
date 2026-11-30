const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".ico": "image/x-icon"
};

// ---------------------------------------------------------------------------
// 本機開發：啟動時載入 .env（只在這裡讀檔；Vercel 上直接用專案環境變數）
// 已存在的環境變數不會被覆蓋。不會印出任何值。
// ---------------------------------------------------------------------------
function loadEnvFiles() {
  const envPaths = [
    path.join(ROOT, ".env"),
    path.join(ROOT, "api", ".env"),
    path.join(ROOT, "chain-quest-prototype", ".env")
  ];
  for (const p of envPaths) {
    if (!fs.existsSync(p)) continue;
    let count = 0;
    try {
      for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
        const idx = trimmed.indexOf("=");
        const key = trimmed.slice(0, idx).trim();
        const value = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (key && process.env[key] === undefined) {
          process.env[key] = value;
          count += 1;
        }
      }
      console.log(`[dev-server] 已載入 ${path.relative(ROOT, p)}（${count} 個變數）`);
    } catch (e) {
      console.error(`[dev-server] 無法讀取 ${path.relative(ROOT, p)}：${e.message}`);
    }
  }
}
loadEnvFiles();

function loadHandler(file) {
  try {
    const mod = require(file);
    return mod.default || mod;
  } catch (e) {
    console.error(`[dev-server] 無法載入 ${file}：`, e);
    return null;
  }
}

const translateHandler = loadHandler("./api/translate.js");
const ticketHandler = loadHandler("./api/realtime-ticket.js");
const judgeHandler = loadHandler("./api/judge.js");
const recognizeHandler = loadHandler("./api/speech/recognize.js");
const scoreHandler = loadHandler("./api/score.js");
const devUnlockHandler = loadHandler("./api/dev-unlock.js");

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  // API 路由
  if (pathname === "/api/translate" || pathname === "/translate") {
    if (translateHandler) return translateHandler(req, res);
  }
  if (pathname === "/api/realtime-ticket" || pathname === "/ticket") {
    if (ticketHandler) return ticketHandler(req, res);
  }
  if (pathname === "/api/judge" || pathname === "/judge") {
    if (judgeHandler) return judgeHandler(req, res);
  }
  if (pathname === "/api/score" || pathname === "/score") {
    if (scoreHandler) return scoreHandler(req, res);
  }
  if (pathname === "/api/speech/recognize" || pathname === "/recognize") {
    if (recognizeHandler) return recognizeHandler(req, res);
  }
  if (pathname === "/api/dev-unlock") {
    if (devUnlockHandler) return devUnlockHandler(req, res);
  }

  // 靜態檔案路由：支援根目錄與 dist/public 雙向自動尋找最新修改之檔案
  let safePath = path.normalize(path.join(ROOT, pathname)).replace(/^(\.\.[\/\\])+/, "");
  if (!safePath.startsWith(ROOT)) safePath = ROOT;

  try {
    if (fs.existsSync(safePath) && fs.statSync(safePath).isDirectory()) {
      safePath = path.join(safePath, "index.html");
    }
  } catch (e) {}

  // 檢查在 root 與 dist/public 中是否有對應檔案，取更新時間較新者
  const relPath = path.relative(ROOT, safePath);
  const isInsideDist = relPath.startsWith("dist" + path.sep + "public") || relPath.startsWith("dist/public");
  const counterpartRel = isInsideDist
    ? relPath.replace(/^dist[\/\\]public[\/\\]?/, "")
    : path.join("dist", "public", relPath);
  const counterpartPath = path.join(ROOT, counterpartRel);

  let targetPath = safePath;
  try {
    const s1 = fs.existsSync(safePath) ? fs.statSync(safePath) : null;
    const s2 = fs.existsSync(counterpartPath) ? fs.statSync(counterpartPath) : null;
    if (s1 && s2 && s1.isFile() && s2.isFile()) {
      if (s2.mtimeMs > s1.mtimeMs) {
        targetPath = counterpartPath;
        try { fs.copyFileSync(counterpartPath, safePath); } catch (e) {}
      } else if (s1.mtimeMs > s2.mtimeMs) {
        targetPath = safePath;
        try { fs.copyFileSync(safePath, counterpartPath); } catch (e) {}
      }
    } else if (!s1 && s2 && s2.isFile()) {
      targetPath = counterpartPath;
    }
  } catch (e) {}

  fs.stat(targetPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`404 Not Found: ${pathname}`);
      return;
    }

    const ext = path.extname(targetPath).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": contentType,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate"
    });
    fs.createReadStream(targetPath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`  🚀 本地伺服器已成功啟動！`);
  console.log(`  👉 首頁網址: http://localhost:${PORT}/index.html`);
  console.log(`  👉 休假日任務: http://localhost:${PORT}/holiday.html`);
  console.log(`  👉 聽音辨字: http://localhost:${PORT}/basic-listening.html`);
  console.log(`  👉 課堂測驗: http://localhost:${PORT}/classroom.html`);
  console.log(`=======================================================`);
});
