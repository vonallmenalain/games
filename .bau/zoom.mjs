// Einzelbilder des Musketiers: node .bau/zoom.mjs <name> <saat> <bis s> <n> <bilder zwischen (1/120 s)> [bereich m]
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const fs = await import("node:fs"); const { execFileSync } = await import("node:child_process");
const [name, saat, bis, n, zw, ber = "2.6"] = process.argv.slice(2);
const { seite } = await oeffne("musketier", { w: 390, h: 844, dpr: 2, handy: true, port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S && window.LernappMusketier.view.cssW > 0);
const D = "/tmp/claude-0/s/355052759298/scratchpad/mus"; fs.mkdirSync(D, { recursive: true });
await seite.evaluate(([s, bis]) => { const H = window.LernappMusketier, st = H.state; H.halte(s); document.querySelector(".cm-bar-left .cm-icon-again").click(); window.requestAnimationFrame = () => 0;
  for (let i = 0; i < 60; i++) H.takt(1 / 60); H.autopilot({ spaet: 40 }); H.losGehts(); let k = 0; while (st.S.ms < bis * 1000 && !st.endet) { H.takt(1 / 60); if (k++ % 6 === 0) H.zeichnen(); } }, [+saat, +bis]);
const l = [];
for (let i = 0; i < +n; i++) {
  const b64 = await seite.evaluate(([zw, ber]) => { const H = window.LernappMusketier; for (let i = 0; i < zw; i++) H.takt(1 / 120); H.zeichnen(); const v = H.view, c = document.createElement("canvas"); const w = Math.min(v.W, ber * 2 * v.m), h = 3.6 * v.m; c.width = w; c.height = h; c.getContext("2d").drawImage(document.querySelector(".mus-canvas"), v.cx - w / 2, v.boden - 3.2 * v.m, w, h, 0, 0, w, h); return c.toDataURL("image/png").split(",")[1]; }, [+zw, +ber]);
  const p = `${D}/z${i}.png`; fs.writeFileSync(p, Buffer.from(b64, "base64")); l.push(p);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[3:]]\ns=int(sys.argv[2]);w,h=I[0].size\nk=360/w;I=[i.resize((360,int(h*k))) for i in I];h=int(h*k);w=360\nz=(len(I)+s-1)//s\nS=Image.new('RGB',(w*s,h*z))\n[S.paste(i,((k%s)*w,(k//s)*h)) for k,i in enumerate(I)]\nS.save(sys.argv[1])", `${D}/${name}.png`, "6", ...l]);
await ende();
