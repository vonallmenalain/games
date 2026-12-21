import { kernBauen, pilotBauen } from "./sim.mjs";
const k=kernBauen(), p=pilotBauen(k); const W=k.neueWelt(p.wuerfel(5)); k.weltBis(W,200000);
console.log(W.szenen.map(s=>`${(s.t0/1000).toFixed(1)}-${(s.t1/1000).toFixed(1)} ${s.name} ${s.q.toFixed(2)}`).join("\n"));
