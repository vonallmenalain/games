import fs from "node:fs";
const t=fs.readFileSync("musketier.js","utf8");const a=t.indexOf("  // --- Kern: Anfang ---"),b=t.indexOf("  // --- Kern: Ende ---");
const k=new Function(t.slice(a,b)+"return kernBauen();")();let m=9;const zeiten=[];for(let i=1;i<200;i++){const W=k.neueWelt(i*7907);k.weltBis(W,240);const T=W.liste.map(f=>f.T).sort((a,b)=>a-b);for(let j=1;j<T.length;j++)m=Math.min(m,T[j]-T[j-1]);
 const F=(nr,i)=>W.liste.find(f=>f.nr===nr&&f.i===i).T;zeiten.push([F(0,6),F(0,14),F(1,3),F(1,12),F(2,3),W.bogen[0].duell.t0,W.bogen[0].t1,W.bogen[1].t1,W.bogen[2].t1,W.bogen[3].t1,W.bogen[4].t1]);}
console.log("engste",m.toFixed(3),"h m w s l duell bogen1-5:",[0,1,2,3,4,5,6,7,8,9,10].map(j=>{const l=zeiten.map(z=>z[j]).sort((a,b)=>a-b);return l[99].toFixed(1)}).join(" "));
