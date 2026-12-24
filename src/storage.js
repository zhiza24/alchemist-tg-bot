import fs from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./content.js";

const DEFAULT_DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, "data", "users");

export function createDefaultUser(userId) {
  return {
    id: String(userId),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    name: "",
    birth: "",
    gender: "f",
    stepIndex: 0,
    completedSteps: [],
    awaitingInput: null, // { type, ... }
    activeTest: null,    // { id, ... }
    lastMessageId: null,
    results: {},         // keyed by block id: { point, title, lead, strong, attention, full, at, raw, responses }
    wishes: {
      goals: [],         // up to 3 target goals
      quantum: ""        // main quantum wish
    },
    stage2: {
      active: false,
      branchId: null,
      cycle: 1,          // 1..3 (each cycle = 4 weeks)
      week: 1,           // 1..4
      dayIndex: 0,       // 0..4 weekdays, 5=sat, 6=sun
      totalStepsDone: 0, // triggers quantum impulse every 3rd step
      completedDays: [], // [{ cycle, week, dayIndex, level, title, at }]
      gratitudes: [],    // [{ text, at }]
      weeklyCheckins: [],// [{ cycle, week, text, at }]
      supportIdx: 0,
      nudgeIdx: 0,
      impulseIdx: 0,
      retestHistory: []  // [{ cycle, wheel, at }]
    }
  };
}

export class FileUserStore {
  constructor(dir = DEFAULT_DATA_DIR) {
    this.dir = dir;
    fs.mkdirSync(this.dir, { recursive: true });
  }
  _file(userId) {
    const safe = String(userId).replace(/[^a-zA-Z0-9_-]/g, "_");
    return path.join(this.dir, safe + ".json");
  }
  async get(userId) {
    const p = this._file(userId);
    if (!fs.existsSync(p)) return createDefaultUser(userId);
    try {
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      return { ...createDefaultUser(userId), ...parsed, stage2: { ...createDefaultUser(userId).stage2, ...(parsed.stage2 || {}) } };
    } catch {
      return createDefaultUser(userId);
    }
  }
  async reset(userId) {
    const fresh = createDefaultUser(userId);
    await this.save(userId, fresh);
    return fresh;
  }
  async save(userId, data) {
    data.updatedAt = Date.now();
    fs.writeFileSync(this._file(userId), JSON.stringify(data, null, 2), "utf8");
    return data;
  }
}

export class MemoryUserStore {
  constructor() {
    this.map = new Map();
  }
  async get(userId) {
    const key = String(userId);
    if (!this.map.has(key)) this.map.set(key, createDefaultUser(key));
    return structuredClone(this.map.get(key));
  }
  async save(userId, data) {
    data.updatedAt = Date.now();
    this.map.set(String(userId), structuredClone(data));
    return data;
  }
}
