import * as m from "../src/scoring.js";
const branches = { safety: null };
import fs from "node:fs";
const B = JSON.parse(fs.readFileSync("content/benefit.json","utf8"));
const primary = ["freedom","safety"];
const qQueue = [];
for (const nid of primary) { const br = B.branches[nid]; qQueue.push({ id: "need_" + nid + "_1", q: br.q, a: br.a, b: br.b, br }); }
for (const c of B.crossQuestions) qQueue.push(c);
const answers = [];
for (let i = 0; i < qQueue.length; i++) {
  const ans = i % 2 ? "b" : "a";
  answers.push(ans);
  const cur = qQueue[i];
  if (cur.br) { const f = ans === "a" ? cur.br.fa : cur.br.fb; if (f) qQueue.splice(i + 1, 0, { id: cur.id + "_2", q: f.q, a: f.a, b: f.b }); }
}
const r = m.scoreBenefit({ sphereIdx: 0, goal: "Жить свободно", primary, needs: ["freedom","safety","rest"], qQueue, answers }, "f");
console.log(r.full, r.full.length);
const d = m.scoreDialog(["ego","self","ego","self","ego"], "f", [0,1,2,1,0]);
console.log(d.full);
const v = m.scoreValues({ tags: B && [], sphereIdx: 0 }, "f");
