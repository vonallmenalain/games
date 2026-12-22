// CPU-Profil um den ersten Stich (2.4–4.2 s): was kostet das teuerste Bild?
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const { seite, kontext } = await oeffne("musketier", { w: 390, h: 844, dpr: 3, handy: true, port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S && window.LernappMusketier.view.cssW > 0);
const c = await kontext.newCDPSession(seite);
await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 });
await seite.evaluate(() => { const H = window.LernappMusketier; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot({ spaet: 30 }); H.losGehts(); });
await seite.waitForFunction(() => window.LernappMusketier.state.S.ms > 2300);
await c.send("Profiler.start");
await seite.waitForFunction(() => window.LernappMusketier.state.S.ms > 4000);
const { profile } = await c.send("Profiler.stop");
const nach = new Map(profile.nodes.map((n) => [n.id, n])), eltern = new Map();
for (const n of profile.nodes) for (const k of n.children || []) eltern.set(k, n.id);
// Zusammenhängende Arbeitsstücke suchen
let t = profile.startTime; const stuecke = []; let s = null;
profile.samples.forEach((id, i) => { t += profile.timeDeltas[i]; const n = nach.get(id).callFrame.functionName; const d = profile.timeDeltas[i + 1] || 0;
  if (n === "(idle)" || n === "(program)" && !s) { s = null; return; } if (!s) { s = { t, d: 0, f: new Map() }; stuecke.push(s); } s.d += d;
  const w = []; const seen = new Set(); for (let x = id; x; x = eltern.get(x)) { const cf = nach.get(x).callFrame; const k = `${cf.functionName || "?"}@${cf.url.split("/").pop().split("?")[0]}:${cf.lineNumber + 1}`; if (!seen.has(k)) { seen.add(k); s.f.set(k, (s.f.get(k) || 0) + d); } } });
stuecke.sort((a, b) => b.d - a.d);
for (const x of stuecke.slice(0, 3)) { console.log(`${((x.t - profile.startTime) / 1e6 + 2.3).toFixed(2)} s  ${(x.d / 1000).toFixed(1)} ms`); [...x.f].sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => console.log("   ", (v / 1000).toFixed(1), k)); }
await ende();
