import * as m from "../src/scoring.js";
const b=m.scoreBg16({answers:Array(21).fill("NT"),echo:{},style:{}},"f");console.log("bg16",b.full.length);
const bt=m.scoreBetray(Array(24).fill("sh"),"f");console.log("betray",bt.full.length); console.log(bt.full);
const v=m.scoreValues({tags:[],sphereIdx:0,goal:"x",evidence:{}},"f");console.log("values",v.full.length);
console.log(v.full);
