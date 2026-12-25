# 來上客實驗室（demo_v2）

客語情境口說學習網站。靜態頁面，沒有建置步驟，`main` 分支直接部署到 Vercel 專案 `speaking-scenarios-v2`。

## 本機開發

```
node dev-server.js
```

開啟 http://localhost:3000/index.html 。`dev-server.js` 啟動時會讀取 `.env`（以及 `api/.env`、`chain-quest-prototype/.env`，若存在），API 函式本身不讀檔。

## API（`api/`）

| 路由 | 用途 |
| --- | --- |
| `/api/judge` | AI 評審（LLM-as-a-Judge） |
| `/api/realtime-ticket`（`/ticket`） | 客委會即時辨識取票 |
| `/api/speech/recognize` | 客委會檔案辨識 |
| `/api/translate`（`/translate`） | 客委會 MT 翻譯／轉拼音 |
| `/api/score` | 長問科技發音評分代理 |
| `/api/dev-unlock` | 開發者模式密碼驗證 |

共用工具在 `api/_lib/`（底線開頭的資料夾不會被部署成路由）：來源檢查與 CORS、請求大小上限、逾時 fetch、客委會登入 token 快取。

所有 API 只接受這些來源：`localhost`、`127.0.0.1`、`speaking-scenarios-v2.vercel.app`、`speaking-scenarios-v2-*.vercel.app` 預覽網址、`speaking-scenarios-v3.vercel.app`（來上客客庄），以及環境變數 `ALLOWED_ORIGINS`（逗號分隔）額外列出的網域。

## AI 評審（`/api/judge`）

- **正式環境只用 Google Gemini**，Vercel 環境變數必須設定 `GEMINI_API_KEY`。
- Claude 通道由 `api/judge.js` 裡的常數 `ENABLE_CLAUDE` 控制，目前是 `false`（關閉）。

## 其他環境變數

- `HAKKA_API_USERNAME` / `HAKKA_API_PASSWORD`：客委會辨識與翻譯 API 帳號
- `DEV_PASSWORD`：開發者模式內部密碼
- `ALLOWED_ORIGINS`：額外允許的來源網域
