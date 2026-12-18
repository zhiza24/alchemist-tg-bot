import { TelegramApi } from "./telegram.js";
import { FileUserStore } from "./storage.js";
import { handleUpdate } from "./bot.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN не задан. Передай токен от @BotFather через переменную окружения.");
  process.exit(1);
}

const api = new TelegramApi(token);
const store = new FileUserStore();

async function poll() {
  const me = await api.call("getMe");
  console.log("Бот запущен: @" + me.username + " (" + me.first_name + ")");
  await api.call("setMyCommands", {
    commands: [
      { command: "reset", description: "Начать игру заново" },
      { command: "back", description: "Шаг назад" },
      { command: "diary", description: "Дневник: твои результаты и PDF" },
      { command: "book", description: "Книга · Архитектура личности" },
      { command: "wishes", description: "Мое желание и цели" },
      { command: "progress", description: "Где я сейчас · прогресс" },
      { command: "support", description: "Поддержи" },
      { command: "nudge", description: "Сдвинь меня" },
      { command: "start", description: "Вход · продолжить путь" }
    ]
  });
  let offset = 0;
  while (true) {
    try {
      const updates = await api.getUpdates(offset, 20);
      for (const u of updates) {
        offset = u.update_id + 1;
        const kind = u.message ? ("msg:" + (u.message.text || "").slice(0, 30)) : u.callback_query ? ("cb:" + u.callback_query.data) : u.poll_answer ? "poll_answer" : "other";
        console.log(new Date().toISOString(), "update", u.update_id, kind);
        await handleUpdate(u, api, store);
      }
    } catch (err) {
      console.error("Polling error:", err.message || err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

poll().catch((e) => {
  console.error(e);
  process.exit(1);
});
