/**
 * Vercel Serverless Function: /api/speech/recognize
 * 接收前端上傳的錄音（multipart），交給客委會檔案辨識 API，輪詢到完成後回傳辨識文字。
 */

const { BODY_LIMITS, HttpError, guardRequest, sendJson, sendError, readRawBody, fetchWithTimeout } = require("../_lib/http");
const { hakkaLogin, hakkaFetch, payloadData } = require("../_lib/hakka");

const FILE_ASR_BASE_URL = "https://fileasr.bronci.com.tw";
const CORS = { methods: "POST,OPTIONS" };

function unwrapTaskPayload(payload) {
  const data = payload && payload.data;
  if (Array.isArray(data) && data.length) return data[0] || {};
  if (data && typeof data === "object") return data;
  return payload || {};
}

function findFirstText(value) {
  if (value == null) return "";
  if (typeof value === "string") {
    const s = value.trim();
    if (s.includes("ECS0101") || s.includes("音檔長度過短") || s.includes("dialect=") || s.includes("recognizer=") || s.includes("speaking-scenarios") || s.includes("userrecording.wav")) {
      return "";
    }
    return s;
  }
  if (Array.isArray(value)) return value.map(findFirstText).filter(Boolean).join("").trim();
  if (typeof value === "object") {
    for (const key of ["text", "transcript", "sentence", "content", "subtitle"]) {
      if (value[key]) {
        const found = findFirstText(value[key]);
        if (found) return found;
      }
    }
    return "";
  }
  return "";
}

function subtitleToText(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^\ufeff/, ""))
    .filter((line) => line && line !== "WEBVTT" && !/^\d+$/.test(line) && !line.includes("-->") && !/^[\d:：,.\->\s]+$/.test(line))
    .join("")
    .trim();
}

function parseMultipart(req, buffer) {
  const contentType = req.headers["content-type"] || "";
  const match = contentType.match(/boundary=(?:(?:"([^"]+)")|([^;]+))/i);
  if (!match) return { fields: {}, file: null };
  const boundary = `--${match[1] || match[2]}`;
  const binary = buffer.toString("binary");
  const fields = {};
  let file = null;
  for (const part of binary.split(boundary)) {
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd < 0) continue;
    const header = part.slice(0, headerEnd);
    let body = part.slice(headerEnd + 4);
    body = body.replace(/\r\n--$/, "").replace(/\r\n$/, "");
    const name = /name="([^"]+)"/.exec(header)?.[1];
    const filename = /filename="([^"]*)"/.exec(header)?.[1];
    const type = /Content-Type:\s*([^\r\n]+)/i.exec(header)?.[1] || "application/octet-stream";
    if (!name) continue;
    if (filename != null) {
      file = { name, filename: filename || "recording.wav", type, buffer: Buffer.from(body, "binary") };
    } else {
      fields[name] = Buffer.from(body, "binary").toString("utf8");
    }
  }
  return { fields, file };
}

function taskIsFinished(payload) {
  const task = unwrapTaskPayload(payload);
  const status = String(task.taskStatus || task.status || task.state || "").toLowerCase();
  return ["finish", "finished", "complete", "completed", "success", "done", "ended"].some((word) => status.includes(word)) || task.resultSubtitleFileExist || task.result || task.text || task.transcript;
}

function taskFailed(payload) {
  const task = unwrapTaskPayload(payload);
  const status = String(task.taskStatus || task.status || task.state || "").toLowerCase();
  return ["fail", "failed", "error", "cancel"].some((word) => status.includes(word));
}

async function downloadSubtitle(baseUrl, taskId) {
  const pathResponse = await hakkaFetch(baseUrl, `${baseUrl}/api/v1/subtitle/tasks/${taskId}/file-path?target=resultSubtitleFilePath`);
  if (!pathResponse.ok) return "";
  const pathPayload = await pathResponse.json();
  const data = payloadData(pathPayload);
  const url = pathPayload.url || data.url;
  const ticket = pathPayload.ticket || data.ticket;
  if (!url) return "";
  const separator = url.includes("?") ? "&" : "?";
  const auth = ticket ? `ticket=${encodeURIComponent(ticket)}` : `token=${encodeURIComponent(await hakkaLogin(baseUrl))}`;
  const fileResponse = await fetchWithTimeout(`${url}${separator}${auth}`, {}, 15000);
  if (!fileResponse.ok) return "";
  return subtitleToText(await fileResponse.text());
}

module.exports = async function handler(req, res) {
  if (guardRequest(req, res, CORS)) return;
  if (req.method !== "POST") return sendJson(req, res, 405, { error: "Method Not Allowed" }, CORS);

  try {
    const buffer = await readRawBody(req, BODY_LIMITS.AUDIO);
    const { fields, file } = parseMultipart(req, buffer);
    const useHakka = fields.provider === "hakka_api" || fields.provider_id === "hakka_api_hak" || fields.language === "hak" || String(fields.recognizer || "").startsWith("hakka");
    if (!useHakka) {
      return sendJson(req, res, 503, { error: "華語 Taiwan-Tongues 仍需本機辨識後端。" }, CORS);
    }
    if (!file?.buffer?.length) return sendJson(req, res, 400, { error: "沒有收到音檔。" }, CORS);

    const baseUrl = (process.env.HAKKA_FILE_ASR_BASE_URL || FILE_ASR_BASE_URL).replace(/\/+$/, "");
    const form = new FormData();
    form.append("audio", new Blob([file.buffer], { type: file.type || "audio/wav" }), file.filename || "recording.wav");
    form.append("sourceType", "2");
    form.append("title", `speaking-scenarios-${fields.scene_id || "speech"}-${Date.now()}`);
    form.append("description", `dialect=${fields.dialect || ""}; recognizer=${fields.recognizer || ""}`);
    form.append("audioChannel", "0");

    const createResponse = await hakkaFetch(baseUrl, `${baseUrl}/api/v1/subtitle/tasks`, { method: "POST", body: form }, { timeoutMs: 30000 });
    const createText = await createResponse.text();
    let createPayload = {};
    try { createPayload = createText ? JSON.parse(createText) : {}; } catch (e) {}
    if (!createResponse.ok) {
      throw new HttpError(502, "語音辨識服務暫時無法使用，請稍後再試。", `create task HTTP ${createResponse.status}: ${createText.slice(0, 300)}`);
    }
    const createData = payloadData(createPayload);
    const taskId = createPayload.id || createPayload.taskId || createData.id || createData.taskId;
    if (!taskId) {
      return sendJson(req, res, 200, { ok: true, provider: "hakka_file_asr", provider_id: "hakka_api_hak", text: findFirstText(createPayload) }, CORS);
    }

    const timeoutMs = Number(process.env.HAKKA_FILE_ASR_TIMEOUT_SECONDS || 55) * 1000;
    const pollMs = Number(process.env.HAKKA_FILE_ASR_POLL_SECONDS || 0.8) * 1000;
    const deadline = Date.now() + timeoutMs;
    let lastPayload = createPayload;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, pollMs));
      const pollResponse = await hakkaFetch(baseUrl, `${baseUrl}/api/v1/subtitle/tasks/${taskId}`, {}, { timeoutMs: 10000 });
      const pollText = await pollResponse.text();
      try { lastPayload = pollText ? JSON.parse(pollText) : {}; } catch (e) { lastPayload = {}; }
      if (!pollResponse.ok) {
        throw new HttpError(502, "語音辨識服務暫時無法使用，請稍後再試。", `poll task ${taskId} HTTP ${pollResponse.status}: ${pollText.slice(0, 300)}`);
      }
      if (taskFailed(lastPayload)) {
        throw new HttpError(502, "語音辨識失敗，請再錄一次。", `task ${taskId} failed: ${pollText.slice(0, 300)}`);
      }
      if (taskIsFinished(lastPayload)) break;
    }

    const taskPayload = unwrapTaskPayload(lastPayload);
    let text = findFirstText(taskPayload);
    if (taskPayload.resultSubtitleFileExist) text = (await downloadSubtitle(baseUrl, taskId)) || text;
    return sendJson(req, res, 200, {
      ok: Boolean(text),
      provider: "hakka_file_asr",
      provider_id: "hakka_api_hak",
      dialect: fields.dialect || "",
      recognizer: fields.recognizer || "",
      scene_id: fields.scene_id || "",
      text,
      tokens: [],
      raw: { task_id: taskId }
    }, CORS);
  } catch (error) {
    return sendError(req, res, error, "speech/recognize", "辨識服務發生錯誤。", CORS);
  }
};
