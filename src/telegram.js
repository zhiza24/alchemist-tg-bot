import fs from "node:fs";
import path from "node:path";
import { noYo } from "./content.js";


// Жирные заголовки: включаем HTML-разметку только если в тексте есть <b>.
function htmlExtra(text, extra = {}) {
  return String(text || "").includes("<b>") ? { parse_mode: "HTML", ...extra } : extra;
}

export class TelegramApi {
  constructor(token) {
    this.token = token;
    this.base = "https://api.telegram.org/bot" + token + "/";
  }

  async call(method, payload = {}, timeoutMs = 35000) {
    const res = await fetch(this.base + method, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const data = await res.json();
    if (!data.ok) {
      const err = new Error("Telegram API error in " + method + ": " + (data.description || res.status));
      err.code = data.error_code;
      err.description = data.description;
      throw err;
    }
    return data.result;
  }

  async callMultipart(method, fields, fileField, filePath) {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) {
      if (v === undefined || v === null) continue;
      form.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    }
    const buf = fs.readFileSync(filePath);
    const blob = new Blob([buf]);
    form.append(fileField, blob, path.basename(filePath));
    const res = await fetch(this.base + method, { method: "POST", body: form, signal: AbortSignal.timeout(90000) });
    const data = await res.json();
    if (!data.ok) {
      const err = new Error("Telegram API error in " + method + ": " + (data.description || res.status));
      err.code = data.error_code;
      err.description = data.description;
      throw err;
    }
    return data.result;
  }

  async sendMessage(chatId, text, extra = {}) {
    return this.call("sendMessage", { chat_id: chatId, text: noYo(text), ...htmlExtra(text, extra) });
  }

  async editMessageText(chatId, messageId, text, extra = {}) {
    try {
      return await this.call("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: noYo(text),
        ...htmlExtra(text, extra)
      });
    } catch (err) {
      const desc = String(err.description || err.message || "");
      if (desc.includes("message is not modified")) return { message_id: messageId };
      // Safe fallback: if message can't be edited (e.g. photo caption or too old), send a fresh message
      return this.sendMessage(chatId, text, extra);
    }
  }

  async answerCallbackQuery(callbackQueryId, text = "") {
    try {
      return await this.call("answerCallbackQuery", {
        callback_query_id: callbackQueryId,
        text: text ? noYo(text) : undefined
      });
    } catch {
      return null;
    }
  }

  async sendPhoto(chatId, filePath, caption = "", extra = {}) {
    if (!fs.existsSync(filePath)) return this.sendMessage(chatId, caption, extra);
    const res = await this.callMultipart("sendPhoto", { chat_id: chatId, caption: noYo(caption).slice(0, 1024), ...htmlExtra(caption, extra) }, "photo", filePath);
    this.rememberPhoto(filePath, res);
    return res;
  }


  rememberPhoto(filePath, res) {
    if (!res || !Array.isArray(res.photo) || !res.photo.length) return;
    if (!this.photoIds) this.photoIds = new Map();
    this.photoIds.set(filePath, res.photo[res.photo.length - 1].file_id);
  }

  async editMessageCaption(chatId, messageId, caption, replyMarkup = null) {
    const extra = replyMarkup ? { reply_markup: replyMarkup } : {};
    try {
      return await this.call("editMessageCaption", { chat_id: chatId, message_id: messageId, caption: noYo(caption).slice(0, 1024), ...htmlExtra(caption, extra) });
    } catch (err) {
      const desc = String(err.description || err.message || "");
      if (desc.includes("message is not modified")) return { message_id: messageId };
      throw err;
    }
  }

  // Правка фото-карточки на месте: по file_id (быстро) или загрузкой файла.
  async editMessageMedia(chatId, messageId, filePath, caption = "", replyMarkup = null) {
    const media = { type: "photo", caption: noYo(caption).slice(0, 1024), ...htmlExtra(caption) };
    const extra = replyMarkup ? { reply_markup: replyMarkup } : {};
    const cached = this.photoIds && this.photoIds.get(filePath);
    if (cached) {
      try {
        return await this.call("editMessageMedia", { chat_id: chatId, message_id: messageId, media: { ...media, media: cached }, ...extra });
      } catch (err) {
        if (String(err.description || "").includes("message is not modified")) return { message_id: messageId };
        this.photoIds.delete(filePath);
      }
    }
    if (!fs.existsSync(filePath)) return null;
    const form = new FormData();
    form.append("chat_id", String(chatId));
    form.append("message_id", String(messageId));
    form.append("media", JSON.stringify({ ...media, media: "attach://photo" }));
    if (replyMarkup) form.append("reply_markup", JSON.stringify(replyMarkup));
    form.append("photo", new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
    const res = await fetch(this.base + "editMessageMedia", { method: "POST", body: form, signal: AbortSignal.timeout(90000) });
    const data = await res.json();
    if (!data.ok) {
      if (String(data.description || "").includes("message is not modified")) return { message_id: messageId };
      throw new Error("Telegram API error in editMessageMedia: " + (data.description || res.status));
    }
    this.rememberPhoto(filePath, data.result);
    return data.result;
  }

  async sendMediaGroup(chatId, items) {
    const list = (items || []).filter((it) => it && it.filePath && fs.existsSync(it.filePath));
    if (!list.length) return null;
    const form = new FormData();
    form.append("chat_id", String(chatId));
    const media = list.map((item, i) => ({
      type: "photo",
      media: "attach://photo_" + i,
      caption: noYo(item.caption || "").slice(0, 1000)
    }));
    form.append("media", JSON.stringify(media));
    list.forEach((item, i) => {
      const buf = fs.readFileSync(item.filePath);
      const ext = path.extname(item.filePath).toLowerCase();
      const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      const blob = new Blob([buf], { type: mime });
      form.append("photo_" + i, blob, path.basename(item.filePath));
    });
    const res = await fetch(this.base + "sendMediaGroup", { method: "POST", body: form });
    const data = await res.json();
    if (!data.ok) {
      const err = new Error("Telegram API error in sendMediaGroup: " + (data.description || res.status));
      err.code = data.error_code;
      err.description = data.description;
      throw err;
    }
    return data.result;
  }

  async sendAudio(chatId, filePath, caption = "", extra = {}) {
    if (!fs.existsSync(filePath)) return this.sendMessage(chatId, caption, extra);
    return this.callMultipart("sendAudio", { chat_id: chatId, caption: noYo(caption).slice(0, 1000), ...extra }, "audio", filePath);
  }

  async sendVideo(chatId, filePath, caption = "", extra = {}) {
    if (!fs.existsSync(filePath)) return this.sendMessage(chatId, caption, extra);
    return this.callMultipart("sendVideo", { chat_id: chatId, caption: noYo(caption).slice(0, 1000), supports_streaming: true, ...htmlExtra(caption, extra) }, "video", filePath);
  }

  async sendVideoNote(chatId, filePath, extra = {}) {
    if (!fs.existsSync(filePath)) return null;
    return this.callMultipart("sendVideoNote", { chat_id: chatId, length: 480, duration: 10, ...extra }, "video_note", filePath);
  }

  async sendDocument(chatId, filePath, caption = "", extra = {}) {
    if (!fs.existsSync(filePath)) return this.sendMessage(chatId, caption, extra);
    return this.callMultipart("sendDocument", { chat_id: chatId, caption: noYo(caption).slice(0, 1000), ...extra }, "document", filePath);
  }

  async sendSticker(chatId, filePath, extra = {}) {
    if (!fs.existsSync(filePath)) return null;
    return this.callMultipart("sendSticker", { chat_id: chatId, ...extra }, "sticker", filePath);
  }


  async sendChatAction(chatId, action) {
    try {
      return await this.call("sendChatAction", { chat_id: chatId, action });
    } catch {
      return null;
    }
  }

  async sendPoll(chatId, question, options, extra = {}) {
    const q = noYo(question).slice(0, 300);
    const opts = (options || []).map((o) => ({
      text: noYo(typeof o === "string" ? o : o.text).slice(0, 100)
    }));
    return this.call("sendPoll", {
      chat_id: chatId,
      question: q,
      options: opts,
      is_anonymous: false,
      ...extra
    });
  }

  async deleteMessage(chatId, messageId) {
    if (!messageId) return null;
    try {
      return await this.call("deleteMessage", { chat_id: chatId, message_id: messageId });
    } catch {
      return null;
    }
  }

  async getUpdates(offset = 0, timeout = 20) {
    return this.call("getUpdates", { offset, timeout, allowed_updates: ["message", "callback_query", "poll_answer"] }, (timeout + 15) * 1000);
  }
}
