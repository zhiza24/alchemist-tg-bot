import fs from "node:fs";
const s = fs.readFileSync("tools/game_src/benefit-lab.fmt.js", "utf8");
function grab(from) {
  const j = s.indexOf("{", from);
  let d = 0, k = j, q = null;
  for (; k < s.length; k++) {
    const c = s[k];
    if (q) { if (c === "\\") k++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "{") d++;
    else if (c === "}") { d--; if (!d) break; }
  }
  return eval("(" + s.slice(j, k + 1) + ")");
}
const PS = grab(s.indexOf("PATTERN_SIGNALS ="));
const PROT = grab(s.indexOf("var m =", s.indexOf("function protectionFor")));
const out = JSON.parse(JSON.stringify({ signals: PS, protection: PROT }).replace(/\u0451/g, "е").replace(/\u0401/g, "Е"));
fs.writeFileSync("content/benefit_signals.json", JSON.stringify(out, null, 1));
console.log(Object.keys(PS).length, Object.keys(PROT).length, Object.values(PS).every((x) => x.name && x.detail && x.way));
