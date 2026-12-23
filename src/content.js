import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");
export const CONTENT_DIR = path.join(ROOT_DIR, "content");
export const MEDIA_DIR = path.join(ROOT_DIR, "media");

function loadJson(filename) {
  const full = path.join(CONTENT_DIR, filename);
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

export const CONTENT = {
  intro: loadJson("stage1_intro.json"),
  arcana: loadJson("arcana.json"),
  strategy: loadJson("strategy.json"),
  childhood: loadJson("childhood.json"),
  wheel: loadJson("wheel.json"),
  dialog: loadJson("dialog.json"),
  triangle: loadJson("triangle.json"),
  bg16: loadJson("background_state.json"),
  betray: loadJson("betray.json"),
  betrayTexts: loadJson("betray_texts.json"),
  values: loadJson("values.json"),
  benefit: loadJson("benefit.json"),
  benefitSignals: loadJson("benefit_signals.json"),
  wish: loadJson("wish.json"),
  stage2: loadJson("stage2_12weeks.json"),
  book: loadJson("book.json")
};

export function noYo(str) {
  return String(str ?? "").replace(/\u0451/g, "е").replace(/\u0401/g, "Е");
}

export function genderize(text, gender = "f") {
  const isFemale = gender === "f" || gender === "ж";
  const src = text && typeof text === "object" && ("m" in text || "f" in text)
    ? (isFemale ? (text.f ?? text.m ?? "") : (text.m ?? text.f ?? ""))
    : text;
  const resolved = String(src ?? "").replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, m, f) => (isFemale ? f : m));
  return noYo(resolved);
}

export function mediaPath(filename) {
  return path.join(MEDIA_DIR, filename);
}
