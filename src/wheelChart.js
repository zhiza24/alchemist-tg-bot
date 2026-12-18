// Колесо жизненного баланса: картинка 1080x1080 для чата Telegram (Python + Pillow).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "wheel_render.py");

function safe(s) {
  return String(s ?? "").replace(/\u0451/g, "е").replace(/\u0401/g, "Е");
}

export function renderWheelPng({ chatId = "x", title, labels, series }) {
  const id = String(chatId).replace(/[^0-9A-Za-z_-]/g, "");
  const out = path.join(os.tmpdir(), "wheel_" + id + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + ".png");
  const payload = JSON.stringify({
    out,
    title: safe(title),
    labels: labels.map(safe),
    series: series.map((s) => ({
      name: safe(s.name),
      color: s.color,
      values: s.values.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
    }))
  });
  return new Promise((resolve, reject) => {
    const p = spawn("python3", [SCRIPT], { stdio: ["pipe", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { p.kill("SIGKILL"); reject(new Error("wheel png timeout")); }, 15000);
    p.stderr.on("data", (c) => { err += c; });
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(out)) resolve(out);
      else reject(new Error("wheel png failed: " + err.slice(0, 400)));
    });
    p.stdin.end(payload);
  });
}
