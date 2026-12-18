const t = "тебе самому{|самой} трудно";
console.log(JSON.stringify(String(t).replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, m, f) => { console.log("m=", JSON.stringify(m), "f=", JSON.stringify(f)); return f; })));
console.log(JSON.stringify(t.replace(/\{([^{}|]*)\|([^{}]*)\}/g, "$2")));
