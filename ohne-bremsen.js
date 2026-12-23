/*
 * ohne-bremsen.js – «Ohne Bremsen», die Testfahrt.
 * ---------------------------------------------------------------------------
 * Ein alter roter Käselaster, die Bremsen sind hin. Gelenkt wird mit zwei
 * Hälften: links halten, rechts halten. Alles andere passiert von selbst –
 * Kurven, Schanzen, eine Lawine, Explosionen – und die Welt wechselt während
 * der Fahrt: Bergpass → Vulkanstadt → Bergdorf in der Polarnacht → von vorn,
 * nur schneller.
 *
 * Die Testfahrt steht für sich: keine Bestenliste, kein Turnier, nicht auf
 * der Startseite verlinkt (ohne-bremsen.html, noindex). Sie soll zeigen, wie
 * das Spiel aussieht, klingt und sich fährt.
 *
 * Aufbau der Datei:
 *   1  Rechnen (Zufall, Rauschen, Matrizen)
 *   2  Die Strecke: eine Linie, Meter für Meter, mit Kurven und Gefälle
 *   3  Grafik (WebGL2 ohne Bibliothek): Programme, Texturen, Netze
 *   4  Die Welt bauen: Gelände, Strasse, Häuser, Tunnel aus Scherben
 *   5  Hindernisse und Ereignisse
 *   6  Fahren, Zusammenstösse, Trümmer, Funken
 *   7  Kamera und Bild
 *   8  Klang
 *   9  Bedienung und Ablauf
 *
 * Grafiken, Modelle, Effektfilme, Geräusche und Musik liegen in
 * ohne-bremsen/ (mit Higgsfield erzeugt, hier klein gerechnet).
 */
(() => {
  "use strict";

  const ORT = "ohne-bremsen/";
  const $ = (id) => document.getElementById(id);
  const frage = new URLSearchParams(location.search);

  // ---------------------------------------------------------------------------
  // 1  Rechnen
  // ---------------------------------------------------------------------------
  const TAU = Math.PI * 2;
  const kl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const mi = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = kl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const zu = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

  function wuerfel(saat) {
    let a = saat >>> 0;
    const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.von = (x, y) => x + f() * (y - x);
    f.aus = (liste) => liste[Math.floor(f() * liste.length)];
    return f;
  }

  function streu(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rausch(x, y) {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return mi(mi(streu(i, j), streu(i + 1, j), u), mi(streu(i, j + 1), streu(i + 1, j + 1), u), v) * 2 - 1;
  }
  const berge = (x, y) => rausch(x, y) * 0.55 + rausch(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + rausch(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  // Matrizen spaltenweise, wie WebGL sie will
  const M4 = () => new Float32Array(16);
  function mul(o, a, b) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function perspektive(o, fov, seite, nah, fern) { const f = 1 / Math.tan(fov / 2); o.fill(0); o[0] = f / seite; o[5] = f; o[10] = (fern + nah) / (nah - fern); o[11] = -1; o[14] = (2 * fern * nah) / (nah - fern); return o; }
  function parallel(o, b, h, nah, fern) { o.fill(0); o[0] = 1 / b; o[5] = 1 / h; o[10] = -2 / (fern - nah); o[14] = -(fern + nah) / (fern - nah); o[15] = 1; return o; }
  function sicht(o, e, r, u, v) { // r rechts, u oben, v vorwärts
    o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[12] = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
    o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]);
    o[2] = -v[0]; o[6] = -v[1]; o[10] = -v[2]; o[14] = v[0] * e[0] + v[1] * e[1] + v[2] * e[2];
    o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
  }
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // Drehungen als Quaternionen [x, y, z, w]
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qAchse = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; };
  // Gieren (Blickrichtung), Nicken (positiv = Nase runter), Rollen
  const qLage = (gier, nick = 0, roll = 0) => { let q = qAchse(0, 1, 0, gier); if (nick) q = qMul(q, qAchse(1, 0, 0, nick)); if (roll) q = qMul(q, qAchse(0, 0, 1, roll)); return q; };
  const qDreh = (q, v) => { const [x, y, z, w] = q; const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };

  // ---------------------------------------------------------------------------
  // 2  Die Strecke
  // ---------------------------------------------------------------------------
  // Meter 0 bis RUNDE; danach beginnt sie von vorn (nächste Runde, schneller).
  // Rechts ist +x auf der Strasse, links −x. Welten: 0 Pass, 1 Vulkan, 2 Dorf.
  const TUNNEL = { von: 806, bis: 1046, bruch: 872 };
  const STADT = { von: 1072, bis: 1490 };
  const SPRUNG = { rampe: 1786, kante: 1800, luecke: 1802, wechsel: 1846, ende: 1892 };
  const DORF = { von: 1965, bis: 2440 };
  const ZUG = { rampe: 2476, kante: 2490, gleis: 2524 };
  const RUNDE = 2900;
  const LANG = RUNDE + 420;
  const WELTEN = [[0, TUNNEL.von], [TUNNEL.von, SPRUNG.wechsel], [SPRUNG.wechsel, LANG - 2]];
  const weltBei = (s) => (s < TUNNEL.von ? 0 : s < SPRUNG.wechsel ? 1 : 2);

  const BAHN = { x: new Float32Array(LANG), y: new Float32Array(LANG), z: new Float32Array(LANG), h: new Float32Array(LANG), k: new Float32Array(LANG), g: new Float32Array(LANG) };
  {
    // [Länge, Krümmung 1/m (rechts positiv), Gefälle]
    const teile = [
      [120, 0, -0.05], [70, 0.007, -0.08], [40, 0, -0.09], [85, -0.0095, -0.1], [40, 0, -0.08], [75, 0.0105, -0.09], [90, 0, -0.07],
      [70, -0.008, -0.09], [60, 0.0085, -0.09], [70, -0.004, -0.05], [86, 0, -0.03],
      // Tunnel, Lavafeld, Stadt
      [70, 0, -0.02], [90, 0.004, -0.02], [90, -0.004, -0.01], [60, 0, -0.02], [90, 0, -0.05], [70, 0.006, -0.06], [60, -0.007, -0.06], [90, 0, -0.05], [90, 0.0045, -0.04],
      [70, -0.008, -0.03], [70, 0.009, -0.03], [60, -0.007, -0.02], [90, 0, -0.01], [160, 0, -0.03],
      // Dorf, Wald
      [60, 0, -0.04], [80, -0.006, -0.05], [70, 0.007, -0.06], [80, -0.0055, -0.06], [90, 0.004, -0.04], [130, 0, -0.03], [120, 0, -0.05],
      [80, 0.008, -0.08], [80, -0.0095, -0.09], [80, 0.009, -0.08], [2000, 0, -0.04]];
    const k0 = new Float32Array(LANG), g0 = new Float32Array(LANG); let i = 0;
    for (const [l, k, g] of teile) for (let n = 0; n < l && i < LANG; n++, i++) { k0[i] = k; g0[i] = g; }
    const weich = (a, o, r) => { let s = 0, z = 0; for (let j = -r; j < LANG; j++) { if (j + r < LANG) { s += a[Math.max(0, j + r)]; z++; } if (j - r - 1 >= 0) { s -= a[j - r - 1]; z--; } if (j >= 0) o[j] = s / z; } };
    const t = new Float32Array(LANG); weich(k0, t, 14); weich(t, BAHN.k, 12); weich(g0, t, 16); weich(t, BAHN.g, 14);
    for (let j = 1; j < LANG; j++) {
      const h = BAHN.h[j - 1] - BAHN.k[j - 1]; BAHN.h[j] = h;
      BAHN.x[j] = BAHN.x[j - 1] + Math.sin(h); BAHN.z[j] = BAHN.z[j - 1] + Math.cos(h); BAHN.y[j] = BAHN.y[j - 1] + BAHN.g[j];
    }
  }
  const feld = (a, s) => { s = kl(s, 0, LANG - 2); const i = s | 0; return a[i] + (a[i + 1] - a[i]) * (s - i); };
  function rahmen(s, o = {}) {
    const vor = s; s = kl(s, 0, LANG - 2); const i = s | 0, f = s - i, b = BAHN;
    o.h = b.h[i] + (b.h[i + 1] - b.h[i]) * f; o.fx = Math.sin(o.h); o.fz = Math.cos(o.h); o.rx = -o.fz; o.rz = o.fx; o.g = b.g[i]; o.k = b.k[i];
    o.x = b.x[i] + (b.x[i + 1] - b.x[i]) * f; o.y = b.y[i] + (b.y[i + 1] - b.y[i]) * f; o.z = b.z[i] + (b.z[i + 1] - b.z[i]) * f;
    if (vor < 0) { o.x += o.fx * vor; o.z += o.fz * vor; o.y -= vor * 0.05; }
    return o;
  }
  const _r = {};
  // Ort auf der Bahn: s Meter weit, x Meter rechts der Mitte, h Meter über der Strasse
  function ort(s, x, h, o = [0, 0, 0]) { const r = rahmen(s, _r); o[0] = r.x + r.rx * x; o[1] = r.y + h; o[2] = r.z + r.rz * x; return o; }

  // ---------------------------------------------------------------------------
  // 3  Grafik
  // ---------------------------------------------------------------------------
  const flaeche = $("bild");
  const gl = flaeche.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) { $("start").classList.add("fehler"); $("laden").textContent = "Dieses Gerät kann kein WebGL 2 – die Testfahrt läuft hier leider nicht."; return; }

  // Schichten der Kachel-Textur (ohne-bremsen/t-*.webp)
  const SCHICHTEN = ["asphalt", "schnee", "fels", "mauer", "holz", "tunnel", "pflaster", "basalt", "lava", "haus1", "haus2", "haus3", "haus4", "kaese", "ziegel", "zug", "turm", "bus", "dreirad", "auto", "stand", "traktor", "tanne"];
  const L = Object.fromEntries(SCHICHTEN.map((n, i) => [n, i]));
  // Was die Fläche ist (viertes Byte): der Shader entscheidet danach
  const ART = { NORMAL: 0, STRASSE: 1, TUNNEL: 2, LAVA: 3, HAUS: 4, LEUCHTE: 5, LOCH: 6, METER: 7 };

  const KOPF = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n";

  const HIMMEL_GLSL = `
uniform sampler2D uH; uniform vec4 uHim; /* Blickrichtung der Bildmitte, Breite (rad), Horizont im Bild, Abdunkeln */
uniform vec3 uZenit;
vec2 himmelOrt(vec3 d){ float az=atan(d.x,d.z)-uHim.x; az=mod(az+3.14159265,6.2831853)-3.14159265; float el=atan(d.y,length(d.xz)); return vec2(.5-az/uHim.y, uHim.z+el/(uHim.y*.25)); }
vec3 himmel(vec3 d,float lod){ vec2 u=himmelOrt(d); vec3 c=textureLod(uH,vec2(u.x,clamp(u.y,.02,.985)),lod).rgb; if(u.y<.16) c=mix(textureLod(uH,vec2(u.x,.1),6.5).rgb,c,smoothstep(.0,.16,u.y)); return mix(c,uZenit,smoothstep(.72,1.12,u.y)); }`;

  const LICHT_GLSL = `
uniform vec3 uAuge,uSonne,uSonneF,uObenF,uUntenF;
uniform vec4 uNebel; /* Dichte, Sonnenschein im Nebel, Bodennebel, Mindestnebel */
uniform vec3 uNebelT;
uniform float uNacht,uNass,uZeit,uInnen,uHell; uniform vec2 uLampe; uniform vec3 uLampeF;
uniform vec4 uLP[4]; uniform vec3 uLF[4];
uniform vec4 uSW; uniform vec3 uSR; uniform vec4 uAO; uniform float uAOs;
uniform sampler2DShadow uS; uniform float uSchatten;
float schatten(vec3 p,float ndl){
  if(uSchatten<.5) return 1.;
  vec3 q=p; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  q.z-=.0012+.002*(1.-ndl); float s=0.; const float e=1./1024.;
  s+=texture(uS,q+vec3(-.6*e,-.9*e,0)); s+=texture(uS,q+vec3(.9*e,-.5*e,0)); s+=texture(uS,q+vec3(-.8*e,.7*e,0)); s+=texture(uS,q+vec3(.6*e,.9*e,0)); s*=.25;
  vec2 r=smoothstep(vec2(.5),vec2(.42),abs(q.xy-.5)); return mix(1.,s,r.x*r.y);
}
vec3 ton(vec3 x){ x*=uHell; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return sqrt(clamp(x,0.,1.)); }`;

  const VS_WELT = `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aL; layout(location=4) in vec4 aT;
#ifdef INST
layout(location=7) in vec4 iP; layout(location=8) in vec4 iQ; layout(location=9) in vec4 iS; layout(location=10) in vec4 iT;
#endif
#ifdef SCHERBE
layout(location=5) in vec4 aM; uniform mat4 uM; uniform vec4 uBruch; uniform vec4 uFront; /* Bruch: Ort, Kraft · Front: Ort s, Tempo, Zeit, Art */
#endif
#ifdef HELD
uniform mat4 uM; uniform float uRad,uLenk;
#endif
uniform mat4 uVP,uSVP; uniform float uZeitV;
out vec3 vW,vN,vS; out vec2 vU; flat out vec3 vL; out float vMix; out vec4 vT; out float vGlut;
vec3 dreh(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 zufall(float n){ return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(43758.5,22578.1,19642.3)))*2.-1.; }
void main(){
  vec3 p=aP,n=aN.xyz; vU=aU; vL=vec3(aL.x,aL.y,aL.w); vMix=aL.z/255.; vT=aT; vGlut=0.;
#ifdef INST
  p*=iS.xyz; n=normalize(n/max(iS.xyz,vec3(1e-3)));
  if(aL.w==7.){ vec3 a=abs(aN.xyz); vec2 m=a.x>.5?p.zy:a.y>.5?p.xz:p.xy; vU=m/2.6+fract(iP.xz*.37); }
  if(iS.w>=0.) vL.x=iS.w;
  p=dreh(iQ,p*iP.w)+iP.xyz; n=dreh(iQ,n); vT.rgb*=iT.rgb; vGlut=iT.a;
#endif
#ifdef HELD
  vec3 rm=vec3(0,.43,p.z>0.?1.95:-1.33); vec3 d=p-rm;
  if(abs(p.x)>.6 && dot(d.yz,d.yz)<.2025){ float c=cos(uRad),s=sin(uRad); d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);
    if(p.z>0.){ float cx=sign(p.x)*.9; float c2=cos(uLenk),s2=sin(uLenk); vec2 q=vec2(p.x-cx,d.z); q=vec2(c2*q.x+s2*q.y,-s2*q.x+c2*q.y); p.x=cx+q.x; d.z=q.y; n.xz=vec2(c2*n.x+s2*n.z,-s2*n.x+c2*n.z); } p.yz=rm.yz+d.yz; }
  p=(uM*vec4(p,1)).xyz; n=mat3(uM)*n;
#endif
#ifdef SCHERBE
  float t; if(uFront.w<.5) t=0.; else if(uFront.w<1.5) t=max(0.,(uFront.x-aM.w)/uFront.y); else t=max(0.,uFront.z-fract(aM.w)*.16);
  vec3 m=(uM*vec4(aM.xyz,1)).xyz; p=(uM*vec4(p,1)).xyz; n=mat3(uM)*n;
  if(t>0.){
    vec3 z=zufall(aM.w*1.37+aM.x*.11+aM.y*.77); vec3 weg=m-uBruch.xyz; float w=max(length(weg),.5); weg/=w;
    vec3 ax=normalize(z+vec3(.01)); float dr=t*(3.+5.*abs(z.y));
    vec3 v=p-m; float c=cos(dr),s=sin(dr); v=v*c+cross(ax,v)*s+ax*dot(ax,v)*(1.-c); n=n*c+cross(ax,n)*s+ax*dot(ax,n)*(1.-c);
    if(uFront.w<1.5){ float e=t*t; m+=normalize(-aN.xyz+z*.55+vec3(0,.3,0))*uBruch.w*(t*.45+e*1.5); v*=max(0.,1.-t*.42); vGlut=exp(-t*4.5)*.42; }
    else { m+=(weg*(.7+.6*abs(z.x))+z*.35+vec3(0,.45,0))*uBruch.w*t/(1.+t*.5); m.y-=9.*t*t; vGlut=exp(-t*2.4)*.9*uFront.y; }
    p=m+v;
  }
#endif
  vW=p; vN=n; vec4 s4=uSVP*vec4(p,1); vS=s4.xyz*.5+.5; gl_Position=uVP*vec4(p,1);
}`;

  const FS_WELT = LICHT_GLSL + HIMMEL_GLSL + `
in vec3 vW,vN,vS; in vec2 vU; flat in vec3 vL; in float vMix; in vec4 vT; in float vGlut;
uniform sampler2DArray uT; uniform float uRelief;
#ifdef HELD
uniform sampler2D uHeld;
#endif
out vec4 aus;
float rn(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 zumAuge=uAuge-vW; float dist=length(zumAuge); vec3 V=zumAuge/dist; vec3 N=normalize(vN); float art=vL.z;
#ifdef SCHERBE
  if(!gl_FrontFacing) N=-N;
#endif
  vec4 t; vec2 u=vU; float glut=0.; vec3 leucht=vec3(0);
#ifdef HELD
  t=texture(uHeld,u);
#else
  if(art==3.){ vec2 w=vW.xz*.09; w+=vec2(uZeit*.02,-uZeit*.045); vec2 q=vec2(w.x*.31-w.y*.24,w.x*.24+w.y*.31); vec4 g=texture(uT,vec3(q*.37+uZeit*.004,vL.x)); w+=(g.rg-.5)*.35; q+=(g.gr-.5)*.12; vec4 a=texture(uT,vec3(w,vL.x)),b=texture(uT,vec3(q+.37,vL.x)); t=max(a*.72,b); t.rgb*=mix(.32,1.08,smoothstep(.16,.62,g.r)); }
  else t=texture(uT,vec3(u,vL.x));
  if(vMix>.004){ vec4 b=texture(uT,vec3(u,vL.y)); float hu=dot(t.rgb,vec3(.333)); t=mix(t,b,smoothstep(.0,.3,vMix*1.3-.14-hu*.34*(1.-vMix))); }
#endif
#ifdef LOCH
  if(t.a<.42) discard;
#endif
  vec3 alb=t.rgb*t.rgb*vT.rgb; float hh=dot(t.rgb,vec3(.333));
  if(art==1. && vL.x==0.){ float x=vU.x*6.,s=vU.y*6.; float ab=smoothstep(.30,.42,hh+.08)*(1.-vMix*.9);
    float r=smoothstep(.10,.07,abs(abs(x)-4.75))+smoothstep(.09,.06,abs(x))*step(fract(s/9.),.5); alb=mix(alb,vec3(.62,.6,.55),clamp(r,0.,1.)*ab*.8); }
  // Relief aus der Helligkeit der Textur
  float nah=smoothstep(70.,8.,dist)*uRelief;
  vec2 ux=dFdx(vU),uy=dFdy(vU); vec3 dx=dFdx(vW),dy=dFdy(vW);
  if(nah>.001 && art!=5. && art!=3.){
#ifdef HELD
    float h0=dot(textureGrad(uHeld,vU,ux,uy).rgb,vec3(.333)),hx=dot(textureGrad(uHeld,vU+ux,ux,uy).rgb,vec3(.333))-h0,hy=dot(textureGrad(uHeld,vU+uy,ux,uy).rgb,vec3(.333))-h0; hx*=.35; hy*=.35;
#else
    float la=vMix>.5?vL.y:vL.x; float h0=dot(textureGrad(uT,vec3(vU,la),ux,uy).rgb,vec3(.333)),hx=dot(textureGrad(uT,vec3(vU+ux,la),ux,uy).rgb,vec3(.333))-h0,hy=dot(textureGrad(uT,vec3(vU+uy,la),ux,uy).rgb,vec3(.333))-h0;
#endif
     hx=clamp(hx,-.12,.12); hy=clamp(hy,-.12,.12); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(hx*r1+hy*r2); N=normalize(abs(det)*N-nah*g); }
  float ndl=max(dot(N,uSonne),0.); float sch=ndl>0.?schatten(vS,ndl):0.;
  vec3 licht=mix(uUntenF,uObenF,N.y*.5+.5)*(1.-uInnen*.86)+uSonneF*ndl*sch*(1.-uInnen)
#ifdef HELD
    *.62
#endif
    ;
  float schn=(vL.x==1.?1.:0.)*(1.-vMix)+(vL.y==1.?vMix:0.); licht+=uSonneF*schn*.10*(1.-uInnen);
  if(uInnen>0.){ float w; if(art==1.||art==2.) w=pow(.5+.5*cos(vU.x*0.+(art==1.?vU.y:vU.x)*6.*.7854),3.); else w=uLampe.x; licht+=uLampeF*uInnen*(.22+1.15*w)*(.45+.55*max(N.y*.5+.5,.3)); }
  if(vL.x==13.) licht+=vec3(.95,.8,.5)*mix(.75,.35,uNacht)*(1.-uInnen*.6); /* Käse leuchtet auch im Schatten goldgelb */
  vec3 pl=vec3(0); for(int i=0;i<4;i++){ if(uLP[i].w>0.){ vec3 l=uLP[i].xyz-vW; float d2=dot(l,l),r=uLP[i].w; float a=max(0.,1.-d2/(r*r)); pl+=uLF[i]*a*a*(.35+.65*max(dot(N,l/sqrt(d2+.01)),0.)); } } licht+=pl/(1.+.42*pl.r);
  if(uSW.w>0.){ vec3 l=vW-uSW.xyz; float d=length(l); l/=d; float k=smoothstep(.80,.97,dot(l,uSR)); licht+=vec3(1.,.82,.55)*uSW.w*k*(.25+.75*max(dot(N,-l),0.))*22./(12.+d*d*.06)*smoothstep(95.,30.,d); }
#ifndef HELD
  { vec2 d=vW.xz-uAO.xy; vec2 q=abs(vec2(d.x*uAO.w-d.y*uAO.z,d.x*uAO.z+d.y*uAO.w)); licht*=1.-.72*uAOs*smoothstep(1.45,.55,q.x)*smoothstep(3.4,2.3,q.y)*step(.5,N.y); }
#endif
  vec3 c=alb*licht;
  // Nässe: der Himmel spiegelt sich, die tiefe Sonne zieht einen Streifen
  float nass=uNass*(art==1.?1.:.28)*(1.-schn*.85);
#ifdef HELD
  nass=.5;
#endif
  if(nass>.02 && art!=3. && art!=5.){ vec3 Ng=normalize(mix(normalize(vN),N,.55)); vec3 R=reflect(-V,Ng); R.y=abs(R.y)+.02; float f=pow(1.-max(dot(Ng,V),0.),4.); float glatt=mix(.35,1.,smoothstep(.62,.28,hh));
    vec3 h=himmel(R,3.5); h=h*h*1.6; c+=h*(.05+f*.95)*nass*glatt*(1.-uInnen*.9); c+=uSonneF*pow(max(dot(R,uSonne),0.),28.)*nass*glatt*sch*.9*(1.-uInnen);
    if(uInnen>0.&&art==1.) c+=uLampeF*uInnen*f*glatt*pow(.5+.5*cos(vU.y*6.*.7854+dist*.2),2.)*.5; }
  if(art==3.){ float g=smoothstep(.16,.95,t.r); leucht=vec3(2.7,.42,.035)*g*g*(1.1+.3*sin(uZeit*1.7+vW.x*.12+vW.z*.09))+vec3(1.9,1.0,.22)*smoothstep(.52,.95,t.g); }
  if(art==4.){ float g=smoothstep(.70,.92,t.r)*smoothstep(.42,.6,t.g)*smoothstep(.08,.3,t.r-t.b); leucht=t.rgb*t.rgb*vec3(1.9,1.25,.6)*g*uNacht*1.6; }
  if(vL.x==15.){ float g=smoothstep(.72,.9,t.r)*smoothstep(.5,.7,t.g)*smoothstep(.1,.3,t.r-t.b); leucht=t.rgb*vec3(2.,1.4,.7)*g*uNacht; }
  if(vL.x==7.){ leucht+=vec3(1.6,.2,.03)*smoothstep(.10,.32,t.r-t.b)*uNacht; }
  if(art==5.) leucht=vT.rgb*vT.a*9.;
  c+=leucht+vec3(2.6,.62,.1)*vGlut*(.1+1.5*hh*hh);
  vec3 aus3=ton(c);
  // Nebel in der Farbe des Himmels hinter dem Gelände
  float d=max(dist-4.,0.); float f=1.-exp(-pow(d*uNebel.x,1.35)); vec3 nd=normalize(vec3(-V.x,max(-V.y,.015)*.35+.02,-V.z)); vec3 nf=himmel(nd,5.)*uNebelT; nf+=vec3(1.,.72,.4)*uNebel.y*pow(max(dot(-V,uSonne),0.),6.);
  f=clamp(f,0.,1.)*(1.-uInnen*.97); aus3=mix(aus3,nf,f);
  float bl=clamp(dot(leucht,vec3(.35))+vGlut*.5,0.,1.)*(1.-f*.6); aus=vec4(aus3,bl*.9+.04);
}`;

  const FS_SCHATTEN = "in vec2 vU; flat in vec3 vL; uniform sampler2DArray uT;\n#ifdef LOCH\nvoid main(){ if(texture(uT,vec3(vU,vL.x)).a<.42) discard; }\n#else\nvoid main(){}\n#endif\n";

  const VS_VOLL = "out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,.99999,1); }";
  const FS_HIMMEL = HIMMEL_GLSL + `
in vec2 vU; uniform vec3 uR,uO,uV; uniform vec2 uFeld; uniform float uInnen,uBlitz; out vec4 aus;
void main(){ vec2 p=(vU*2.-1.)*uFeld; vec3 d=normalize(uV+uR*p.x+uO*p.y); vec3 c=himmel(d,0.); c*=uHim.w; c+=vec3(.75,.7,1.)*uBlitz*smoothstep(-.1,.5,d.y); c*=1.-uInnen*.96; float l=dot(c,vec3(.3,.55,.15)); aus=vec4(c,smoothstep(.72,1.,l)*.75+smoothstep(.45,.9,c.r-c.b)*.35); }`;

  // Weiche Teilchen: Staub, Rauch, Schnee, Funken, Glut
  const VS_TEIL = `layout(location=0) in vec4 aO; layout(location=1) in vec4 aF; layout(location=2) in vec4 aX; /* Ort Grösse · Farbe Deckung · Zug x,y,z Art */
uniform mat4 uVP; uniform vec3 uRe,uOb,uAuge; out vec2 vU; out vec4 vF; flat out float vA; out float vN;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e; vF=aF; vA=aX.w; if(aX.w<.5) vF.a*=smoothstep(1.2,7.,distance(uAuge,aO.xyz)); if(aX.w<.5) vF.a*=mix(1.,.55,smoothstep(1.5,4.,aO.w)); vec3 p=aO.xyz; vN=fract(aO.x*3.7+aO.z*1.9);
  if(aX.w>.5){ vec3 z=aX.xyz; float l=length(z); vec3 ri=l>.001?z/l:uOb; vec3 q=normalize(cross(ri,uAuge-p)); p+=ri*e.y*(aO.w+l)+q*e.x*aO.w; }
  else p+=(uRe*e.x+uOb*e.y)*aO.w; gl_Position=uVP*vec4(p,1); }`;
  const FS_TEIL = `in vec2 vU; in vec4 vF; flat in float vA; in float vN; out vec4 aus; uniform vec3 uTon;
void main(){ float r=dot(vU,vU); if(r>1.) discard; if(vA>.5){ float a=(1.-r)*(1.-r)*vF.a; aus=vec4(vF.rgb*a*1.6,a*.6); }
  else { float a=1.-r; a*=a; float w=.75+.25*sin(vU.x*5.+vN*20.)*sin(vU.y*6.+vN*31.); a*=vF.a*w; aus=vec4(vF.rgb*uTon*a,a); } }`;

  // Effektfilme: Feuerball, Schneestoss, Lavafontäne, Lawine
  const VS_FILM = `layout(location=0) in vec4 aO; layout(location=1) in vec4 aB; layout(location=2) in vec4 aF; /* Ort Grösse · Bild, Drehung, Art, Deckung · Farbe */
uniform mat4 uVP; uniform vec3 uRe,uOb; out vec2 vU; flat out vec4 vB; flat out vec4 vF;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e*.5+.5; vB=aB; vF=aF; float c=cos(aB.y),s=sin(aB.y); vec2 q=vec2(c*e.x-s*e.y,s*e.x+c*e.y); vec3 p=aO.xyz+(uRe*q.x+uOb*q.y)*aO.w; gl_Position=uVP*vec4(p,1); }`;
  const FS_FILM = `in vec2 vU; flat in vec4 vB; flat in vec4 vF; uniform sampler2D uA,uB,uC; out vec4 aus;
vec2 zelle(float i,float n){ float x=mod(i,n),y=floor(i/n); vec2 u=clamp(vec2(vU.x,1.-vU.y),.004,.996); return (vec2(x,y)+u)/n; }
void main(){ float b=floor(vB.x),f=vB.x-b; vec4 c;
  if(vB.z<.5){ vec3 a=mix(texture(uA,zelle(min(b,24.),5.)*(2045./2048.)).rgb,texture(uA,zelle(min(b+1.,24.),5.)*(2045./2048.)).rgb,f); float m=max(a.r,max(a.g,a.b)); float d=smoothstep(.03,.24,m); c=vec4(a*vec3(1.25,1.12,1.05)*(1.+m*.5),d); }
  else if(vB.z<2.5){ vec2 o=vec2(vB.z<1.5?0.:.5,0.); vec3 a=mix(texture(uB,zelle(min(b,15.),4.)*vec2(.5,1)+o).rgb,texture(uB,zelle(min(b+1.,15.),4.)*vec2(.5,1)+o).rgb,f); float m=max(a.r,max(a.g,a.b)); if(vB.z<1.5) c=vec4(vec3(1.)*smoothstep(0.,.7,m),smoothstep(0.,.62,m)); else c=vec4(a*1.5,smoothstep(.05,.5,m)*.75); }
  else { float g=mod(vB.x,26.); g=g<13.?g:26.-g; b=floor(g); vec4 a=mix(texture(uC,zelle(b,4.)),texture(uC,zelle(min(b+1.,13.),4.)),g-b); a.rgb=mix(vec3(dot(a.rgb,vec3(.33))),a.rgb,.42); a.rgb=mix(a.rgb,vec3(1.),.14); c=vec4(a.rgb*a.a,a.a); }
  c*=vB.w; c.rgb*=vF.rgb; aus=c; }`;

  const FS_HELLES = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; void main(){ vec3 s=vec3(0); for(int i=0;i<4;i++){ vec4 c=texture(uQ,vU+uE*(vec2(i&1,i>>1)*2.-1.)); s+=c.rgb*c.rgb*(c.a+smoothstep(.93,1.,min(c.r,min(c.g,c.b)))*.15); } aus=vec4(s*.25,1); }";
  const FS_WEICH = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; void main(){ vec3 s=texture(uQ,vU).rgb*.227; s+=(texture(uQ,vU+uE*1.385).rgb+texture(uQ,vU-uE*1.385).rgb)*.316; s+=(texture(uQ,vU+uE*3.231).rgb+texture(uQ,vU-uE*3.231).rgb)*.0703; aus=vec4(s,1); }";
  const FS_ENDE = `in vec2 vU; uniform sampler2D uQ,uB1,uB2; uniform vec4 uSog; /* Stärke, Mitte x, y, Farbsaum */ uniform vec4 uBlende; uniform vec3 uFarbe,uTief; uniform vec4 uGrad; /* Kontrast, Sättigung, Vignette, Körnung */ uniform float uZeit; out vec4 aus;
void main(){ vec2 z=vU-uSog.yz; float r=length(z); vec2 st=z*uSog.x*smoothstep(.12,.85,r); vec3 c=vec3(0); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  for(int i=0;i<6;i++){ float f=(float(i)+j)/6.; c+=texture(uQ,vU-st*f).rgb; } c/=6.;
  if(uSog.w>.0002){ vec2 e=z*uSog.w; c.r=mix(c.r,texture(uQ,vU-st*.4+e).r,.8); c.b=mix(c.b,texture(uQ,vU-st*.4-e).b,.8); }
  vec3 b=texture(uB1,vU).rgb*.9+texture(uB2,vU).rgb*1.15; c=1.-(1.-c)*(1.-clamp(b*vec3(1.05,.95,.85),0.,1.));
  float l=dot(c,vec3(.3,.58,.12)); c=mix(vec3(l),c,uGrad.y); c=mix(c,c*c*(3.-2.*c),uGrad.x); c=mix(uTief,uFarbe,c); 
  c*=1.-uGrad.z*smoothstep(.35,1.05,r*1.15); c+=(j-.5)*uGrad.w; c=mix(c,uBlende.rgb,uBlende.a); aus=vec4(c,1); }`;

  function programm(vs, fs, defs = "") {
    const teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, KOPF + defs.split(" ").filter(Boolean).map((d) => `#define ${d}\n`).join("") + q); gl.compileShader(s); return s; };
    const p = gl.createProgram(), v = teil(gl.VERTEX_SHADER, vs), f = teil(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    return { p, v, f, u: null, defs };
  }
  function fertig(P) { // erst beim ersten Gebrauch prüfen – so rechnet der Treiber die Programme nebeneinander
    if (P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error("Shader " + P.defs + ": " + (gl.getShaderInfoLog(P.v) || "") + (gl.getShaderInfoLog(P.f) || "") + gl.getProgramInfoLog(P.p));
    P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), name = a.name.replace("[0]", ""); P.u[name] = gl.getUniformLocation(P.p, a.name); }
    return P;
  }
  const PROG = {
    fest: programm(VS_WELT, FS_WELT), inst: programm(VS_WELT, FS_WELT, "INST"), loch: programm(VS_WELT, FS_WELT, "INST LOCH"), scherbe: programm(VS_WELT, FS_WELT, "SCHERBE"), held: programm(VS_WELT, FS_WELT, "HELD"),
    sInst: programm(VS_WELT, FS_SCHATTEN, "INST"), sLoch: programm(VS_WELT, FS_SCHATTEN, "INST LOCH"), sHeld: programm(VS_WELT, FS_SCHATTEN, "HELD"),
    himmel: programm(VS_VOLL, FS_HIMMEL), teil: programm(VS_TEIL, FS_TEIL), film: programm(VS_FILM, FS_FILM),
    helles: programm(VS_VOLL, FS_HELLES), weich: programm(VS_VOLL, FS_WEICH), ende: programm(VS_VOLL, FS_ENDE),
  };

  // --- Netze -----------------------------------------------------------------
  // Ein Punkt sind 32 Byte: Ort, Textur, Normale, Schichten (A, B, Mischung, Art), Farbe
  class Netz {
    constructor(scherben) { this.f = []; this.b = []; this.i = []; this.m = scherben ? [] : null; this.n = 0; }
    punkt(x, y, z, u, v, nx, ny, nz, la, lb = 0, mix = 0, art = 0, r = 1, g = 1, b = 1, a = 0) {
      this.f.push(x, y, z, u, v); this.b.push(Math.round(nx * 127) & 255, Math.round(ny * 127) & 255, Math.round(nz * 127) & 255, 0, la, lb, Math.round(kl(mix) * 255), art, Math.round(kl(r) * 255), Math.round(kl(g) * 255), Math.round(kl(b) * 255), Math.round(kl(a) * 255));
      return this.n++;
    }
    mitte(x, y, z, w) { for (let k = 0; k < 4; k++) this.m.push(x, y, z, w); }
    fertig() {
      const roh = new ArrayBuffer(this.n * 32), F = new Float32Array(roh), B = new Uint8Array(roh);
      for (let k = 0; k < this.n; k++) { for (let j = 0; j < 5; j++) F[k * 8 + j] = this.f[k * 5 + j]; for (let j = 0; j < 12; j++) B[k * 32 + 20 + j] = this.b[k * 12 + j]; }
      return netzAusRoh(roh, this.i, this.m);
    }
  }
  function netzAusRoh(roh, idx, mitten) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, roh, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 32, 20); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 32, 24); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 32, 28);
    for (let k = 0; k < 5; k++) gl.enableVertexAttribArray(k);
    if (mitten) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mitten), gl.STATIC_DRAW); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(5); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); const I = idx instanceof Uint32Array ? idx : new Uint32Array(idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, zahl: I.length };
  }

  // --- Mehrfach gezeichnete Dinge (Instanzen) --------------------------------
  // Je Ding 16 Zahlen: Ort + Grösse, Drehung, Streckung + Schicht, Farbe + Glut
  const DINGE = {}; const instPuffer = gl.createBuffer(); let instGross = 0, instDaten = new Float32Array(0);
  function ding(name, netz, { loch = false, schatten = true, max = 256 } = {}) { DINGE[name] = { ...netz, loch, schatten, max, n: 0, d: new Float32Array(max * 16), ab: 0 }; }
  function stell(name, x, y, z, w, q, sx, sy, sz, lag, r, g, b, a) {
    const t = DINGE[name]; if (t.n >= t.max) return; const d = t.d, o = t.n++ * 16;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = q[0]; d[o + 5] = q[1]; d[o + 6] = q[2]; d[o + 7] = q[3]; d[o + 8] = sx; d[o + 9] = sy; d[o + 10] = sz; d[o + 11] = lag; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a;
  }
  function dingeHochladen() {
    let sum = 0; for (const k in DINGE) sum += DINGE[k].n; if (!sum) return;
    if (instDaten.length < sum * 16) instDaten = new Float32Array(Math.ceil(sum * 1.4) * 16);
    let o = 0; for (const k in DINGE) { const t = DINGE[k]; t.ab = o * 4; instDaten.set(t.d.subarray(0, t.n * 16), o); o += t.n * 16; }
    gl.bindBuffer(gl.ARRAY_BUFFER, instPuffer); if (instGross < instDaten.byteLength) { instGross = instDaten.byteLength; } gl.bufferData(gl.ARRAY_BUFFER, instGross, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, instDaten, 0, o);
  }
  function dingeZeichnen(nurSchatten, loch) {
    for (const k in DINGE) {
      const t = DINGE[k]; if (!t.n || t.loch !== loch || (nurSchatten && !t.schatten)) continue;
      gl.bindVertexArray(t.vao); gl.bindBuffer(gl.ARRAY_BUFFER, instPuffer);
      for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(7 + a); gl.vertexAttribPointer(7 + a, 4, gl.FLOAT, false, 64, t.ab + a * 16); gl.vertexAttribDivisor(7 + a, 1); }
      gl.drawElementsInstanced(gl.TRIANGLES, t.zahl, gl.UNSIGNED_INT, 0, t.n); bild.ruf++; bild.dreiecke += (t.zahl / 3) * t.n;
    }
  }

  // --- Bildflächen -----------------------------------------------------------
  const bild = { b: 0, h: 0, stufe: 1, ruf: 0, dreiecke: 0, klein: false };
  const ziel = {};
  function textur(b, h, form = gl.RGBA8) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, form, b, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  function rahmenMit(t) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
  function ziele(b, h) {
    for (const k in ziel) { const z = ziel[k]; if (z.t) gl.deleteTexture(z.t); if (z.f) gl.deleteFramebuffer(z.f); if (z.r) z.r.forEach((r) => gl.deleteRenderbuffer(r)); delete ziel[k]; }
    const glatt = Math.min(bild.stufe < 0.62 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    const rb = (form) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, glatt, form, b, h); return r; };
    const f = gl.createFramebuffer(), c = rb(gl.RGBA8), d = rb(gl.DEPTH_COMPONENT24); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); ziel.szene = { f, r: [c, d], b, h };
    const dazu = (n, x, y) => { x = Math.max(8, x | 0); y = Math.max(8, y | 0); const t = textur(x, y); ziel[n] = { t, f: rahmenMit(t), b: x, h: y }; };
    dazu("flach", b, h); dazu("h1", b / 4, h / 4); dazu("h1b", b / 4, h / 4); dazu("h2", b / 12, h / 12); dazu("h2b", b / 12, h / 12);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bild.b = b; bild.h = h;
  }
  const SG = 1024; const schattenT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, schattenT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SG, SG);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const schattenF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, schattenF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, schattenT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // --- Laden -----------------------------------------------------------------
  const TEX = {};
  bild.klein = Math.max(screen.width, screen.height) < 1100; // Handy: kleinere Texturen, gleiches Bild
  let geladen = 0; const zuLaden = SCHICHTEN.length + 8;
  function schritt() { geladen++; $("balken").style.transform = `scaleX(${kl(geladen / zuLaden)})`; }
  async function holeBild(name) { const a = await fetch(ORT + name + ".webp"); if (!a.ok) throw new Error(name + ": " + a.status); const b = await createImageBitmap(await a.blob(), { premultiplyAlpha: "none" }); return b; }
  async function ladeSchichten() {
    const g = bild.klein ? 768 : 1024; const t = (TEX.schichten = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); const st = Math.floor(Math.log2(g)) + 1; gl.texStorage3D(gl.TEXTURE_2D_ARRAY, st, gl.RGBA8, g, g, SCHICHTEN.length);
    const lw = document.createElement("canvas"); lw.width = lw.height = g; const c = lw.getContext("2d", { willReadFrequently: false });
    await Promise.all(SCHICHTEN.map(async (n, i) => {
      const b = await holeBild("t-" + n); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      let q = b; if (b.width !== g) { c.clearRect(0, 0, g, g); c.imageSmoothingQuality = "high"; c.drawImage(b, 0, 0, g, g); q = lw; }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, g, g, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); b.close(); schritt();
    }));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(bild.klein ? 4 : 8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  async function ladeTextur(schluessel, name, { stufen = true, spiegel = false, um = false, klein = 1 } = {}) {
    let b = await holeBild(name); let q = b; const f = bild.klein ? klein : 1; const lw = Math.round(b.width * f), lh = Math.round(b.height * f);
    if (f !== 1 || um) { const c = document.createElement("canvas"); c.width = lw; c.height = lh; const x = c.getContext("2d"); if (um) { x.translate(0, lh); x.scale(1, -1); } x.drawImage(b, 0, 0, lw, lh); q = c; }
    const t = (TEX[schluessel] = gl.createTexture()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, q); if (stufen) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, spiegel ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    b.close(); schritt();
  }
  const MODELLE = {};
  async function ladeModelle() {
    const roh = await (await fetch(ORT + "modelle.bin")).arrayBuffer(); const n = new DataView(roh).getUint32(0, true); const k = JSON.parse(new TextDecoder().decode(new Uint8Array(roh, 4, n))); const D = 4 + n;
    for (const name in k) {
      const m = k[name], P = new Int16Array(roh, D + m.p, m.v * 3), U = new Uint16Array(roh, D + m.u, m.v * 2), N = new Int8Array(roh, D + m.n, m.v * 4), I = new Uint16Array(roh, D + m.d, m.i);
      const a = new ArrayBuffer(m.v * 32), F = new Float32Array(a), B = new Uint8Array(a), g = m.gr / 32767, lag = L[name] ?? 0;
      for (let i = 0; i < m.v; i++) { F[i * 8] = P[i * 3] * g; F[i * 8 + 1] = P[i * 3 + 1] * g; F[i * 8 + 2] = P[i * 3 + 2] * g; F[i * 8 + 3] = U[i * 2] / 65535; F[i * 8 + 4] = U[i * 2 + 1] / 65535; const o = i * 32 + 20; B[o] = N[i * 4]; B[o + 1] = N[i * 4 + 1]; B[o + 2] = N[i * 4 + 2]; B[o + 4] = lag; B[o + 8] = B[o + 9] = B[o + 10] = 255; }
      MODELLE[name] = { ...netzAusRoh(a, Uint32Array.from(I)), mass: m.mass };
    }
    schritt();
  }

  // ---------------------------------------------------------------------------
  // 4  Die Welt bauen
  // ---------------------------------------------------------------------------
  // Quer zur Strasse liegt ein Profil aus Punkten [x, Höhe, Mischung, Helligkeit];
  // von Reihe zu Reihe (alle 4 m) werden daraus Streifen Gelände.
  const rs = (s, f, i) => berge(s * f, i * 9.7 + 0.3);
  const ab = (s, von, bis, rand = 6) => sm(von - rand, von + rand, s) * (1 - sm(bis - rand, bis + rand, s));
  const kanal = (s) => ab(s, 1212, 1400, 2);      // Lavafluss mitten in der Stadt
  const stadt = (s) => ab(s, STADT.von, STADT.bis, 4);
  const dorf = (s) => ab(s, DORF.von, DORF.bis, 10);
  const steil = (s) => 2.2 + 14 * sm(0.42, 0.72, rausch(s * 0.017, 3.3) * 0.5 + 0.5) + 30 * sm(TUNNEL.von - 60, TUNNEL.von, s);

  function profil0(s) {
    const w = steil(s), n = (i, f) => rs(s, f, i);
    return [
      [-128, w + 68 + n(1, 0.02) * 30, 0.75, 1], [-92, w + 47 + n(2, 0.026) * 20, 0.62, 1], [-62, w + 28 + n(3, 0.03) * 13, 0.72, 1], [-40, w + 13 + n(4, 0.045) * 8, 0.85, 1], [-26, w + 4.5 + n(5, 0.07) * 4, 0.95, 1],
      [-16.5 + n(6, 0.1) * 2, w + n(6, 0.13) * 2.4, 0.3, 0.96], [-12.4 + n(7, 0.17) * 1.8, w * 0.52 + n(8, 0.19) * 1.6 + 0.4, 0.0, 0.78], [-9.3 + n(9, 0.21) * 0.8, 0.75 + n(9, 0.2) * 0.5, 0.3, 0.8], [-7.3, 0.2, 0.97, 0.95], [-5.6, 0.0, 0.7, 0.95],
      [5.6, 0.0, 0.7, 1], [7.4, 0.08, 0.95, 1], [8.8, -0.7 + n(11, 0.2) * 0.3, 0.8, 0.95], [11.5, -4.2 + n(12, 0.15) * 1.6, 0.32, 0.85], [20, -13 + n(13, 0.09) * 4, 0.5, 0.95], [36, -25 + n(14, 0.05) * 7, 0.7, 1], [62, -41 + n(15, 0.035) * 9, 0.8, 1], [104, -58 + n(16, 0.02) * 12, 0.85, 1], [170, -72, 0.9, 1],
    ];
  }
  const band0 = () => [L.fels, L.schnee, 0];

  function profil1(s) {
    const t = stadt(s), k = kanal(s), n = (i, f) => rs(s, f, i);
    return [
      [-150, mi(40 + n(1, 0.02) * 30, 30, t), 0, 0.8], [-96, mi(20 + n(2, 0.03) * 18, 17, t), 0, 0.8], [-60, mi(6 + n(3, 0.05) * 8, 9, t), 0, 0.9], [-36, mi(0.8 + n(4, 0.07) * 3, 4.5, t), 0, 0.9], [-28 + n(5, 0.09) * 3 * (1 - t), mi(-2.6, 1.4, t), 0, 0.9], [mi(-12.5 + n(6, 0.11) * 2.2, -12, t), mi(-2.6, 0.18, t), 0, 0.9], [-8.4, mi(-0.25 + n(7, 0.2) * 0.3, 0.17, t), 0, 0.95], [-5.6, 0.17 * t, 0, 1],
      [5.6, 0.17 * t, 0, 1], [7.4, mi(-0.15, 0.17, t), 0, 0.95], [mi(10 + n(8, 0.13) * 1.6, 7.8, t), mi(-4.8, mi(0.17, -3.2, k), t), 0, 0.8], [mi(54 + n(9, 0.04) * 8, 15.4, t), mi(-4.8, mi(0.17, -3.2, k), t), 0, 0.9], [mi(60, 15.9, t), mi(-2.5, 0.2, t), 0, 0.9], [mi(78, 31, t), mi(5 + n(10, 0.05) * 8, 1.4, t), 0, 0.85], [112, mi(18 + n(11, 0.03) * 16, 10, t), 0, 0.8], [165, mi(34 + n(12, 0.02) * 20, 26, t), 0, 0.8],
    ];
  }
  function band1(i, s) {
    const t = stadt(s) > 0.5, k = kanal(s) > 0.5;
    if (i === 4) return t ? [L.basalt, L.pflaster, 0] : [L.lava, L.lava, ART.LAVA];
    if (i === 10) return !t || k ? [L.lava, L.lava, ART.LAVA] : [L.pflaster, L.basalt, 0];
    if ((i === 9 || i === 11) && k) return [L.mauer, L.basalt, 0];
    if (i >= 5 && i <= 9 && t) return [L.pflaster, L.basalt, 0];
    return [L.basalt, L.basalt, 0];
  }

  function profil2(s) {
    const t = dorf(s), n = (i, f) => rs(s, f, i + 40), c = sm(5, 26, Math.abs(s - ZUG.gleis)), wald = 1 - t;
    return [
      [-150, (48 + n(1, 0.02) * 26) * c, 0.8, 0.95], [-104, (31 + n(2, 0.03) * 16) * c, 0.75, 0.95], [-66, (16 + n(3, 0.045) * 9) * c, 0.85, 0.95], [-38, (6.5 + n(4, 0.07) * 4) * c, 0.95, 1], [-24, mi(2.8 + n(5, 0.09) * 1.8, 1.4, t) * c, 1, 1], [-14, mi(1.3 + n(6, 0.12), 0.2, t) * c, 1, 1], [-8.4, mi(0.75 + n(7, 0.2) * 0.4, 0.17, t) * c, mi(1, 0.62, t), 0.95], [-5.6, mi(0.12, 0.17, t) * c, mi(1, 0.25, t), 0.9],
      [5.6, mi(0.12, 0.17, t) * c, mi(1, 0.25, t), 0.9], [8.4, mi(0.7 + n(8, 0.2) * 0.4, 0.17, t) * c, mi(1, 0.62, t), 0.95], [14, mi(1 + n(9, 0.12), 0.2, t) * c, 1, 1], [24, mi(0.6 + n(10, 0.09) * 2, 1, t) * c, 1, 1], [38, (-1 * wald + n(11, 0.07) * 4) * c, 0.95, 1], [66, (4 * t - 6 * wald + n(12, 0.045) * 8) * c, 0.85, 0.95], [104, (14 + n(13, 0.03) * 14) * c, 0.75, 0.95], [150, (30 + n(14, 0.02) * 22) * c, 0.8, 0.95],
    ];
  }
  function band2(i, s) { const t = dorf(s) > 0.5; if (t && i >= 5 && i <= 9) return [L.pflaster, L.schnee, 0]; return [L.fels, L.schnee, 0]; }

  const kluft = (p, tief) => (s) => p(s).map(([x, h, m, d], i) => [x, Math.min(h, tief + rs(s, 0.12, i + 60) * 2.5 + Math.abs(x) * 0.05), m, d]);
  const GEL = [
    { p: profil0, b: band0, li: 9, re: 10, von: 0, bis: TUNNEL.von, teile: [] },
    { p: profil1, b: band1, li: 7, re: 8, von: 830, bis: 2060, teile: [] },
    { p: profil2, b: band2, li: 7, re: 8, von: 1802, bis: LANG - 8, teile: [] },
  ];
  // Querlage innen in engen Kurven nicht über den Mittelpunkt hinausziehen
  const quer = (r, x) => { const k = r.k; if (k * x > 0.72) return 0.72 / k; return x; };
  // Höhe des Bodens neben der Strasse, über der Strassenhöhe gerechnet
  function boden(w, s, x) {
    if (Math.abs(x) <= 5.6) return inLuecke(w, s) ? (w === 1 ? -7 : -24) : 0;
    const p = GEL[w].p(s); for (let i = 0; i < p.length - 1; i++) if (x >= p[i][0] && x <= p[i + 1][0]) return mi(p[i][1], p[i + 1][1], (x - p[i][0]) / (p[i + 1][0] - p[i][0] || 1));
    return p[x < 0 ? 0 : p.length - 1][1];
  }
  const inLuecke = (w, s) => w > 0 && s > SPRUNG.luecke && s < SPRUNG.ende;

  function eck(N, a, b, c, d, ua, ub, uc, ud, la, lb = 0, art = 0, farbe = [1, 1, 1], leucht = 0, mix = 0) {
    const n = norm(kreuz([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]])), o = N.n;
    for (const [p, u] of [[a, ua], [b, ub], [c, uc], [d, ud]]) N.punkt(p[0], p[1], p[2], u[0], u[1], n[0], n[1], n[2], la, lb, mix, art, farbe[0], farbe[1], farbe[2], leucht);
    N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return o;
  }

  function gelaendeStueck(N, w, s0, s1, profil, strasse) {
    const G = GEL[w], st = 4, reihen = []; const zahl = Math.round((s1 - s0) / st);
    for (let r = -1; r <= zahl + 1; r++) {
      const s = s0 + ((s1 - s0) * r) / zahl, f = rahmen(s, {}), p = profil(kl(s, s0, s1)); let l = 0; const z = [];
      for (let i = 0; i < p.length; i++) { const x = quer(f, p[i][0]); if (i) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); z.push([f.x + f.rx * x, f.y + p[i][1], f.z + f.rz * x, l / 7, s / 7, p[i][2], p[i][3]]); }
      reihen.push(z);
    }
    const nor = (r, i) => { const a = reihen[r][Math.max(0, i - 1)], b = reihen[r][Math.min(reihen[r].length - 1, i + 1)], c = reihen[r - 1][i], d = reihen[r + 1][i]; const n = norm(kreuz([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])); return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n; };
    for (let r = 1; r <= zahl; r++) {
      const sm2 = s0 + ((s1 - s0) * (r - 0.5)) / zahl;
      for (let i = 0; i < reihen[r].length - 1; i++) {
        if (i === G.li && strasse) continue;
        const [la, lb, art] = G.b(i, sm2), o = N.n;
        for (const [rr, ii] of [[r, i], [r, i + 1], [r + 1, i + 1], [r + 1, i]]) {
          const q = reihen[rr][ii], n = nor(rr, ii); const fl = streu(Math.round(q[0] * 3), Math.round(q[2] * 3)) * 0.24 - 0.12;
          N.punkt(q[0], q[1], q[2], q[3], q[4], n[0], n[1], n[2], la, lb, q[5] ? kl(q[5] + fl) : 0, art, q[6], q[6], q[6]);
        }
        N.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
  }
  // Fahrbahn: eigene Spalten, damit Schneereste und Nässe sich verteilen
  function fahrbahn(N, w, s0, s1) {
    const X = [-5.6, -4.2, -1.8, 0, 1.8, 4.2, 5.6], st = 4, zahl = Math.max(1, Math.round((s1 - s0) / st)); let vor = null;
    for (let r = 0; r <= zahl; r++) {
      const s = s0 + ((s1 - s0) * r) / zahl, f = rahmen(s, {}); const t = w === 1 ? stadt(s) : 0; const reihe = [];
      for (const x of X) {
        let mix; const rand = sm(3.6, 5.6, Math.abs(x));
        if (w === 0) mix = rand * 0.62 + sm(0.2, 0.75, rausch(s * 0.05, x * 0.3)) * 0.34;
        else if (w === 1) mix = t;
        else mix = rand * (0.8 - dorf(s) * 0.45) + sm(0.1, 0.8, rausch(s * 0.06, x * 0.35 + 9)) * (0.42 - dorf(s) * 0.2);
        const ny = norm([-f.fx * f.g, 1, -f.fz * f.g]);
        reihe.push(N.punkt(f.x + f.rx * x, f.y, f.z + f.rz * x, x / 6, s / 6, ny[0], ny[1], ny[2], L.asphalt, w === 1 ? L.pflaster : L.schnee, mix, ART.STRASSE, 0.8, 0.8, 0.85));
      }
      if (w > 0 && r < zahl) for (const x of [-5.6, 5.6]) { const s2 = s0 + ((s1 - s0) * (r + 1)) / zahl; eck(N, ort(s, x, -0.05), ort(s2, x, -0.05), ort(s2, x, 0.2), ort(s, x, 0.2), [s / 3, 0], [s2 / 3, 0], [s2 / 3, 0.08], [s / 3, 0.08], w === 1 ? L.mauer : dorf(s) > 0.5 ? L.mauer : L.schnee, 0, 0, w === 1 ? [0.55, 0.5, 0.5] : [0.8, 0.85, 0.9]); }
      if (vor) for (let i = 0; i < X.length - 1; i++) N.i.push(vor[i], vor[i + 1], reihe[i + 1], vor[i], reihe[i + 1], reihe[i]);
      vor = reihe;
    }
  }
  // Senkrechte Wand quer zur Strasse zwischen zwei Profilen (Ränder der Schlucht)
  function klippe(N, s, pa, pb, lag, schnee) {
    const f = rahmen(s, {}), a = pa(s), b = pb(s); let u = 0;
    for (let i = 0; i < a.length - 1; i++) {
      const teile = Math.max(1, Math.ceil((a[i + 1][0] - a[i][0]) / 6)); // breite Stücke unterteilen
      for (let j = 0; j < teile; j++) {
        const t0 = j / teile, t1 = (j + 1) / teile, x0 = mi(a[i][0], a[i + 1][0], t0), x1 = mi(a[i][0], a[i + 1][0], t1); const g = (x, h) => [f.x + f.rx * x, f.y + h, f.z + f.rz * x];
        const h0 = mi(a[i][1], a[i + 1][1], t0), h1 = mi(a[i][1], a[i + 1][1], t1), g0 = mi(b[i][1], b[i + 1][1], t0) - 1, g1 = mi(b[i][1], b[i + 1][1], t1) - 1, du = (x1 - x0) / 7;
        eck(N, g(x0, g0), g(x1, g1), g(x1, h1), g(x0, h0), [u, -g0 / 7], [u + du, -g1 / 7], [u + du, -h1 / 7], [u, -h0 / 7], lag, L.schnee, 0, [0.85, 0.85, 0.85], 0, schnee); u += du;
      }
    }
  }
  // Schanze aus Holzbohlen über die ganze Breite
  const schanzenHoehe = (t, h) => h * Math.pow(kl(t), 1.45);
  function schanze(N, s0, s1, b, h) {
    const n = 8, g = (s, x, y) => ort(s, x, y, [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const a = i / n, e = (i + 1) / n, sa = mi(s0, s1, a), se = mi(s0, s1, e), ha = schanzenHoehe(a, h) + 0.03, he = schanzenHoehe(e, h) + 0.03, hell = 0.72 + streu(i, 5) * 0.28;
      eck(N, g(sa, -b, ha), g(sa, b, ha), g(se, b, he), g(se, -b, he), [0, a * 3], [b / 1.5, a * 3], [b / 1.5, e * 3], [0, e * 3], L.holz, 0, 0, [hell, hell * 0.95, hell * 0.9]);
      for (const x of [-b, b]) eck(N, g(sa, x, 0), g(se, x, 0), g(se, x, he), g(sa, x, ha), [a * 4, 0], [e * 4, 0], [e * 4, he / 2.5], [a * 4, ha / 2.5], L.holz, 0, 0, [0.5, 0.45, 0.4]);
    }
    eck(N, g(s1, -b, 0), g(s1, b, 0), g(s1, b, h), g(s1, -b, h), [0, 0], [b, 0], [b, 1], [0, 1], L.holz, 0, 0, [0.45, 0.4, 0.36]);
    // rot-weisse Kante: von weitem als Absprung zu sehen
    for (let i = 0; i < 12; i++) { const x0 = -b + (2 * b * i) / 12, x1 = x0 + (2 * b) / 12, r = i % 2; eck(N, g(s1 - 0.7, x0, schanzenHoehe(1 - 0.7 / (s1 - s0), h) + 0.06), g(s1 - 0.7, x1, schanzenHoehe(1 - 0.7 / (s1 - s0), h) + 0.06), g(s1, x1, h + 0.07), g(s1, x0, h + 0.07), [0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3], L.schnee, 0, ART.LEUCHTE, r ? [0.9, 0.05, 0.03] : [0.9, 0.85, 0.75], r ? 0.22 : 0.1); }
  }

  // --- Einzelne Dinge --------------------------------------------------------
  function drehkoerper(profil, seg, uv, lag, art = 0, farbe) {
    const N = new Netz(), k = [];
    for (let j = 0; j < profil.length; j++) {
      const [r, y] = profil[j], a = profil[Math.max(0, j - 1)], b = profil[Math.min(profil.length - 1, j + 1)]; const nr = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nr, ny) || 1, ring = [];
      for (let i = 0; i <= seg; i++) { const w = (i / seg) * TAU, c = Math.cos(w), s = Math.sin(w), u = uv(i / seg, j / (profil.length - 1), c, s, r, y), f = farbe ? farbe(j) : [1, 1, 1]; ring.push(N.punkt(c * r, y, s * r, u[0], u[1], (c * nr) / l, ny / l, (s * nr) / l, lag, 0, 0, art, f[0], f[1], f[2], 0)); }
      k.push(ring);
    }
    for (let j = 0; j < k.length - 1; j++) for (let i = 0; i < seg; i++) N.i.push(k[j][i], k[j + 1][i], k[j + 1][i + 1], k[j][i], k[j + 1][i + 1], k[j][i + 1]);
    return N;
  }
  function kasten(N, x0, x1, y0, y1, z0, z1, lag, art = ART.METER, f = [1, 1, 1], leucht = 0) {
    const u = [[0, 1], [1, 1], [1, 0], [0, 0]]; const s = (a, b, c, d) => eck(N, a, b, c, d, u[0], u[1], u[2], u[3], lag, 0, art, f, leucht);
    s([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); s([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    s([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); s([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    s([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); s([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  function dingeBauen() {
    let N = new Netz(); kasten(N, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, L.holz); ding("quader", N.fertig(), { max: 700 });
    // Stein: verbeulte Kugel
    {
      N = new Netz(); const t = (1 + Math.sqrt(5)) / 2; let P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
      let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      for (let k = 0; k < 2; k++) { const M = new Map(), mitte = (a, b) => { const s = a < b ? a + "," + b : b + "," + a; if (!M.has(s)) { P.push(norm([P[a][0] + P[b][0], P[a][1] + P[b][1], P[a][2] + P[b][2]])); M.set(s, P.length - 1); } return M.get(s); }; F = F.flatMap(([a, b, c]) => { const x = mitte(a, b), y = mitte(b, c), z = mitte(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
      const Q = P.map((p) => { let r = 0.5 * (0.86 + 0.3 * berge(p[0] * 1.7 + 4, p[1] * 1.7 + p[2] * 2.3)); const c = 0.42; return p.map((v) => { const w = v * r; return Math.abs(w) > c ? Math.sign(w) * (c + (Math.abs(w) - c) * 0.35) : w; }); });
      for (const [a, b, c] of F) { const n = norm(kreuz([Q[b][0] - Q[a][0], Q[b][1] - Q[a][1], Q[b][2] - Q[a][2]], [Q[c][0] - Q[a][0], Q[c][1] - Q[a][1], Q[c][2] - Q[a][2]])), m = n.map(Math.abs), o = N.n; for (const i of [a, b, c]) { const p = Q[i], g = norm([p[0] * 2 + n[0], p[1] * 2 + n[1], p[2] * 2 + n[2]]), u = m[0] > m[1] && m[0] > m[2] ? [p[2], p[1]] : m[1] > m[2] ? [p[0], p[2]] : [p[0], p[1]]; N.punkt(p[0], p[1], p[2], u[0] * 0.8 + 0.4, u[1] * 0.8 + 0.4, g[0], g[1], g[2], L.fels, 0, 0, 0); } N.i.push(o, o + 1, o + 2); }
      ding("stein", N.fertig(), { max: 420 });
    }
    const kr = (r, c, s) => [0.5 + c * r, 0.5 + s * r];
    N = drehkoerper([[0.001, 0.5], [0.4, 0.5], [0.47, 0.44], [0.5, 0.3], [0.5, -0.3], [0.47, -0.44], [0.4, -0.5], [0.001, -0.5]], 22, (a, j, c, s, r, y) => (j > 0.29 && j < 0.71 ? [0.3 + 0.4 * Math.abs(((a * 6) % 2) - 1), 0.42 + y * 0.16] : kr(Math.min(0.445, r * 0.87), c, s)), L.kaese); ding("kaese", N.fertig(), { max: 60 });
    N = drehkoerper([[0.001, 1], [0.27, 1], [0.29, 0.98], [0.29, 0.68], [0.31, 0.66], [0.29, 0.64], [0.29, 0.36], [0.31, 0.34], [0.29, 0.32], [0.29, 0], [0.001, 0]], 16, (a, j, c, s, r, y) => [a * 2, y], L.schnee, 0, (j) => (j >= 4 && j <= 5) || (j >= 7 && j <= 8) ? [0.35, 0.02, 0.01] : j < 2 ? [0.5, 0.06, 0.03] : [0.72, 0.05, 0.02]); ding("fass", N.fertig(), { max: 60 });
    N = drehkoerper([[0.5, 0], [0.5, 1], [0.001, 1]], 8, (a, j, c, s, r, y) => [a, y], L.holz); ding("pfahl", N.fertig(), { max: 160 });
    N = new Netz(); for (let k = 0; k < 3; k++) { const w = (k * Math.PI) / 3, c = Math.cos(w) * 0.5, s = Math.sin(w) * 0.5, o = N.n; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) N.punkt(x * c, y, x * s, x * 0.5 + 0.5, 1 - y * 0.985 - 0.006, 0, 0.75, 0.66 * (k - 1) || 0.4, L.tanne, 0, 0, 0); N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } ding("tanne", N.fertig(), { loch: true, max: 420 });
    // kleine Schanze: 3.4 m breit, 7 m lang, 1.5 m hoch
    N = new Netz(); for (let i = 0; i < 6; i++) { const a = i / 6, e = (i + 1) / 6, ya = schanzenHoehe(a, 1.5) + 0.03, ye = schanzenHoehe(e, 1.5) + 0.03, za = a * 7 - 7, ze = e * 7 - 7, h = 0.75 + streu(i, 2) * 0.25; eck(N, [1.7, ya, za], [-1.7, ya, za], [-1.7, ye, ze], [1.7, ye, ze], [0, a * 2], [1.3, a * 2], [1.3, e * 2], [0, e * 2], L.holz, 0, 0, [h, h * 0.92, h * 0.85]); for (const x of [-1.7, 1.7]) eck(N, [x, 0, za], [x, 0, ze], [x, ye, ze], [x, ya, za], [a, 0], [e, 0], [e, 0.4], [a, 0.4], L.holz, 0, 0, [0.4, 0.36, 0.32]); }
    kasten(N, -1.7, 1.7, 0, 1.5, -0.15, 0, L.holz, ART.METER, [0.4, 0.36, 0.32]); for (let i = 0; i < 6; i++) { const x = -1.7 + (i * 3.4) / 6; eck(N, [x + 0.567, 1.4, -0.55], [x, 1.4, -0.55], [x, 1.56, 0], [x + 0.567, 1.56, 0], [0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2], L.schnee, 0, ART.LEUCHTE, i % 2 ? [0.9, 0.05, 0.03] : [0.9, 0.85, 0.75], i % 2 ? 0.2 : 0.1); } ding("rampe", N.fertig(), { max: 12 });
    // Bahnwagen: Seiten aus dem Bild, darunter Gestell und Räder
    N = new Netz(); { const l = 8, b = 1.45, h0 = 0.95, h1 = 4.1; for (const z of [1, -1]) eck(N, [-l * z, h0, b * z], [l * z, h0, b * z], [l * z, h1, b * z], [-l * z, h1, b * z], [0.03, 0.775], [0.97, 0.775], [0.97, 0.07], [0.03, 0.07], L.zug); for (const x of [1, -1]) eck(N, [l * x, h0, b * x], [l * x, h0, -b * x], [l * x, h1, -b * x], [l * x, h1, b * x], [0.36, 0.7], [0.46, 0.7], [0.46, 0.57], [0.36, 0.57], L.zug); eck(N, [-l, h1, b], [l, h1, b], [l, h1, -b], [-l, h1, -b], [0.2, 0.1], [0.8, 0.1], [0.8, 0.12], [0.2, 0.12], L.zug); kasten(N, -l + 0.6, l - 0.6, 0.35, 0.95, -1.05, 1.05, L.basalt, ART.METER, [0.5, 0.5, 0.5]); } ding("wagen", N.fertig(), { max: 14 });
    // Zielring auf dem Boden: hier schlägt gleich etwas ein
    N = new Netz(); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, e = ((i + 0.72) / 28) * TAU, p = (w, r) => [Math.cos(w) * r, 0, Math.sin(w) * r]; eck(N, p(a, 0.82), p(a, 1), p(e, 1), p(e, 0.82), [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, [1, 0.24, 0.04], 0.5); } ding("ring", N.fertig(), { max: 10, schatten: false });
    N = new Netz(); kasten(N, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, L.schnee, ART.LEUCHTE, [1, 1, 1], 0.5); ding("licht", N.fertig(), { max: 120, schatten: false });
    for (const n of ["bus", "dreirad", "auto", "stand", "traktor"]) ding(n, MODELLE[n], { max: n === "stand" ? 30 : 12 });
  }

  // --- Häuser und Turm: aus Scherben, damit sie zerspringen können -----------
  function scherbenWand(N, a, b, c, d, u0, v0, u1, v1, raster, lag, art, w, farbe = [1, 1, 1]) { // a unten links, b unten rechts, c oben rechts, d oben links
    const lx = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ly = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), nx = Math.max(1, Math.round(lx / raster)), ny = Math.max(1, Math.round(ly / raster));
    const g = (x, y) => [0, 1, 2].map((k) => mi(mi(a[k], b[k], x), mi(d[k], c[k], x), y));
    // Gitterpunkte leicht verrückt: die Stücke sehen gebrochen aus, passen aber zusammen
    const v = (i, j) => [i === 0 || i === nx ? i / nx : (i + (w() - 0.5) * 0.55) / nx, j === 0 || j === ny ? j / ny : (j + (w() - 0.5) * 0.55) / ny]; const G = []; for (let j = 0; j <= ny; j++) { G.push([]); for (let i = 0; i <= nx; i++) G[j].push(v(i, j)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const e = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], p = e.map(([x, y]) => g(x, y)), u = e.map(([x, y]) => [mi(u0, u1, x), mi(v0, v1, y)]);
      eck(N, p[0], p[1], p[2], p[3], u[0], u[1], u[2], u[3], lag, 0, art, farbe); N.mitte((p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4, (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4, w() * 60 + 1);
    }
  }
  function hausNetz({ b, h, t, lag, quer: q, dach, saat, first }) {
    const N = new Netz(true), w = wuerfel(saat), r = 1.5, x = b / 2, z = t / 2, A = ART.HAUS;
    scherbenWand(N, [-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z], 0, 1, 1, 0.0, r, lag, A, w);
    const s = Math.min(1, t / b); scherbenWand(N, [x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z], 0, 1, s, 0, r, lag, A, w, [0.85, 0.85, 0.85]); scherbenWand(N, [-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z], 1 - s, 1, 1, 0, r, lag, A, w, [0.85, 0.85, 0.85]);
    scherbenWand(N, [x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z], 0, 1, 1, 0, r * 1.6, lag, A, w, [0.7, 0.7, 0.7]);
    const u = 1.1, d = first, schnee = dach === L.schnee, f = schnee ? [1, 1, 1] : [0.85, 0.8, 0.78];
    const platte = (a, e, c, g2, n1, n2) => { scherbenWand(N, a, e, c, g2, 0, 0, n1, n2, r, dach, 0, w, f); };
    if (q) { // Giebel zur Strasse
      const zz = z + u, xx = x + u, hh = h - (u * d) / x, dick = schnee ? 0.42 : 0.18; const lh = Math.hypot(xx, h + d - hh);
      platte([-xx, hh + dick, zz], [0, h + d + dick, zz], [0, h + d + dick, -zz], [-xx, hh + dick, -zz], lh / 5, (2 * zz) / 5); platte([0, h + d + dick, zz], [xx, hh + dick, zz], [xx, hh + dick, -zz], [0, h + d + dick, -zz], lh / 5, (2 * zz) / 5);
      scherbenWand(N, [0, h + d, zz], [-xx, hh, zz], [-xx, hh, -zz], [0, h + d, -zz], 0, 0, 2, 2, r * 1.5, L.holz, 0, w, [0.35, 0.3, 0.26]); scherbenWand(N, [xx, hh, zz], [0, h + d, zz], [0, h + d, -zz], [xx, hh, -zz], 0, 0, 2, 2, r * 1.5, L.holz, 0, w, [0.35, 0.3, 0.26]);
      for (const m of [-1, 1]) { scherbenWand(N, [m * xx, hh, zz], [0, h + d, zz], [0, h + d + dick, zz], [m * xx, hh + dick, zz], 0, 0, 2, 0.1, r, dach, 0, w, f); scherbenWand(N, [m * xx, hh, zz], [m * xx, hh, -zz], [m * xx, hh + dick, -zz], [m * xx, hh + dick, zz], 0, 0, 3, 0.1, r, dach, 0, w, f); }
      for (const m of [1, -1]) scherbenWand(N, [-x * m, h, z * m], [x * m, h, z * m], [0.01 * m, h + d, z * m], [-0.01 * m, h + d, z * m], 0, 1, 2.2, 0, r, L.holz, 0, w, [0.55, 0.42, 0.33]);
    } else { // First längs zur Strasse, Ziegel
      const zz = z + 0.7, xx = x + 0.25, hh = h - (0.7 * d) / z, lh = Math.hypot(zz, h + d - hh);
      platte([-xx, hh, zz], [xx, hh, zz], [xx, h + d, 0], [-xx, h + d, 0], b / 3.2, -lh / 3.2); platte([xx, hh, -zz], [-xx, hh, -zz], [-xx, h + d, 0], [xx, h + d, 0], b / 3.2, -lh / 3.2);
      for (const m of [1, -1]) scherbenWand(N, [x * m, h, z * m], [x * m, h, -z * m], [x * m, h + d, -0.01 * m], [x * m, h + d, 0.01 * m], 0.02, 0.4, 0.3, 0.2, r, lag, 0, w, [0.8, 0.8, 0.8]);
    }
    return N.fertig();
  }
  function turmNetz() {
    const N = new Netz(true), w = wuerfel(77), x = 3.1, h = 21, r = 2.1;
    for (const [a, b] of [[[-x, x], [x, x]], [[x, x], [x, -x]], [[x, -x], [-x, -x]], [[-x, -x], [-x, x]]]) { scherbenWand(N, [a[0], 9, a[1]], [b[0], 9, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], 0.12, 1, 0.88, 0.0, r, L.turm, 0, w); scherbenWand(N, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 9, b[1]], [a[0], 9, a[1]], 0.12, 1, 0.88, 0.45, r, L.turm, 0, w); }
    const y = x + 0.5; for (const [a, b] of [[[-y, y], [y, y]], [[y, y], [y, -y]], [[y, -y], [-y, -y]], [[-y, -y], [-y, y]]]) scherbenWand(N, [a[0], h, a[1]], [b[0], h, b[1]], [0.02, h + 4.5, 0], [-0.02, h + 4.5, 0], 0, 0, 2, -1.8, r, L.ziegel, 0, w, [0.8, 0.75, 0.72]);
    return N.fertig();
  }
  function matQ(p, q, w = 1) { const X = qDreh(q, [w, 0, 0]), Y = qDreh(q, [0, w, 0]), Z = qDreh(q, [0, 0, w]); return new Float32Array([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, p[0], p[1], p[2], 1]); }

  const HAEUSER = []; // { w, s, x, netz, M, art, h, zeit (seit dem Bersten), kraft }
  function haus(w, s, x, netz, mass, gier = 0) { const r = rahmen(s, {}), q = qLage(r.h + (x < 0 ? -1 : 1) * Math.PI / 2 + gier), g = Math.abs(x) - mass.t / 2; const p = ort(s, x, Math.min(boden(w, s, Math.sign(x) * g), 0.2) - 0.1); HAEUSER.push({ w, s, x, netz, M: matQ(p, q), p, q, mass, zeit: -1, kraft: 9 }); return HAEUSER[HAEUSER.length - 1]; }

  // --- Der Tunnel: Bogen aus Betonplatten, jede einzeln beweglich ------------
  const BOGEN = (() => { const p = [[-6.7, 0], [-6.75, 1.5], [-6.7, 3]]; for (let i = 1; i < 8; i++) { const w = Math.PI - (i / 8) * Math.PI; p.push([Math.cos(w) * 6.7, 3 + Math.sin(w) * 4.3]); } p.push([6.7, 3], [6.75, 1.5], [6.7, 0]); return p; })();
  let tunnelNetz, turmN;
  function tunnelBauen() {
    const N = new Netz(true), w = wuerfel(5); let l = [0]; for (let i = 1; i < BOGEN.length; i++) l.push(l[i - 1] + Math.hypot(BOGEN[i][0] - BOGEN[i - 1][0], BOGEN[i][1] - BOGEN[i - 1][1]));
    for (let s = TUNNEL.von; s < TUNNEL.bis; s += 2.5) for (let i = 0; i < BOGEN.length - 1; i++) {
      const a = BOGEN[i], b = BOGEN[i + 1], p = [ort(s, a[0], a[1]), ort(s + 2.5, a[0], a[1]), ort(s + 2.5, b[0], b[1]), ort(s, b[0], b[1])], u = s / 6, e = (s + 2.5) / 6, d = 0.85 + w() * 0.15;
      eck(N, p[0], p[1], p[2], p[3], [u, l[i] / 6], [e, l[i] / 6], [e, l[i + 1] / 6], [u, l[i + 1] / 6], L.tunnel, 0, ART.TUNNEL, [d, d, d]); N.mitte((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, (p[0][2] + p[2][2]) / 2, s + w() * 3);
    }
    for (let s = Math.ceil(TUNNEL.von / 8) * 8; s < TUNNEL.bis; s += 8) for (const x of [-2.6, 2.6]) { const h = 6.55, p = [ort(s - 0.8, x - 0.18, h), ort(s + 0.8, x - 0.18, h), ort(s + 0.8, x + 0.18, h), ort(s - 0.8, x + 0.18, h)]; eck(N, p[0], p[1], p[2], p[3], [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, [1, 0.72, 0.36], 0.8); N.mitte((p[0][0] + p[2][0]) / 2, p[0][1], (p[0][2] + p[2][2]) / 2, s + 1); }
    tunnelNetz = N.fertig();
  }
  function portal(N) { // Felswand mit gemauertem Bogen vor dem Tunnel
    const s = TUNNEL.von, X0 = -66, nx = 48, ny = 20, dx = 3.4, innen = (x, h) => Math.abs(x) < 7.6 && (h < 3 || Math.hypot(x / 7.6, (h - 3) / 5.1) < 1), P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + i * dx, fuss = Math.abs(x) < 9 ? 0 : boden(0, s - 1, x) - 3, kamm = 46 - Math.abs(x - 4) * 0.34 - Math.max(0, x - 26) * 1.35 + berge(x * 0.06, 21) * 20, v = j / ny, h = fuss + (kamm - fuss) * v, weg = sm(7, 15, Math.max(Math.abs(x), h));
      const vor = weg * (berge(x * 0.09 + 3, h * 0.1) * 7 + berge(x * 0.27, h * 0.25 + 5) * 2.4) + Math.pow(v, 1.6) * 30; P.push([...ort(s + 0.4 + vor, x, h), x, h, berge(x * 0.12 + 9, h * 0.14) * 0.5 + 0.24 + v * 0.35]);
    }
    const g = (i, j) => P[kl(j, 0, ny) * (nx + 1) + kl(i, 0, nx)], n = (i, j) => { const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), m = norm(kreuz([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), f = rahmen(s, _r); return m[0] * f.fx + m[2] * f.fz > 0 ? m.map((v) => -v) : m; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [g(a, b), n(a, b)]); if (innen((e[0][0][3] + e[1][0][3]) / 2, (e[0][0][4] + e[2][0][4]) / 2) || e.every(([q]) => innen(q[3], q[4]))) continue; const o = N.n; for (const [q, m] of e) N.punkt(q[0], q[1], q[2], q[3] / 7, -q[4] / 7, m[0], m[1], m[2], L.fels, L.schnee, kl(q[5]), 0, 0.92, 0.92, 0.92); N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    // Bogen: vorstehender Kranz aus Mauersteinen
    const B = (f, v, i) => ort(s - v, BOGEN[i][0] * f, BOGEN[i][1] <= 0 ? -0.3 : 3 + (BOGEN[i][1] - 3) * f), stufen = [[1, 0], [1, 0.9], [1.2, 0.9], [1.24, 0.5], [1.62, -0.6]];
    for (let k = 0; k < stufen.length - 1; k++) for (let i = 0; i < BOGEN.length - 1; i++) { const [f, v] = stufen[k], [f2, v2] = stufen[k + 1], d = k === 0 ? 0.5 : 0.95; eck(N, B(f, v, i), B(f, v, i + 1), B(f2, v2, i + 1), B(f2, v2, i), [i * 0.45, k * 0.3], [(i + 1) * 0.45, k * 0.3], [(i + 1) * 0.45, k * 0.3 + 0.3], [i * 0.45, k * 0.3 + 0.3], k > 2 ? L.fels : L.mauer, L.schnee, 0, [d, d, d], 0, k > 2 ? 0.25 : 0); }
  }

  // --- Was herumsteht: Bäume, Mauerblöcke, Pfosten … nach Abschnitten sortiert
  const FACH = 20; const SACHEN = [new Map(), new Map(), new Map()];
  function sache(w, s, x, h, typ, o = {}) {
    const r = rahmen(s, {}), p = ort(s, quer(r, x), h), q = o.q ? qMul(qLage(r.h, Math.atan(-r.g)), o.q) : qLage(r.h + (o.gier || 0), o.flach ? Math.atan(-r.g) : 0), g = o.w ?? 1, m = o.m || [1, 1, 1], f = o.f || [1, 1, 1];
    const e = { s, x, h, typ, weg: false, w: g, m, f, lag: o.lag ?? -1, hart: o.hart, d: new Float32Array([p[0], p[1], p[2], g, q[0], q[1], q[2], q[3], m[0], m[1], m[2], o.lag ?? -1, f[0], f[1], f[2], o.glut || 0]) };
    const k = Math.floor(s / FACH); if (!SACHEN[w].has(k)) SACHEN[w].set(k, []); SACHEN[w].get(k).push(e); return e;
  }
  function imUmkreis(w, s0, s1, tu) { for (let k = Math.floor(s0 / FACH); k <= Math.floor(s1 / FACH); k++) { const f = SACHEN[w].get(k); if (f) for (const e of f) if (!e.weg && e.s >= s0 && e.s <= s1) tu(e); } }

  function weltBauen() {
    const z = wuerfel(2026), holzF = [0.8, 0.7, 0.6];
    // Gelände und Strasse in Stücken zu 60 m
    GEL.forEach((G, w) => {
      const abschnitte = w === 0 ? [[G.von, G.bis, G.p, true]] : w === 1 ? [[G.von, SPRUNG.luecke, G.p, true], [SPRUNG.luecke, SPRUNG.ende, kluft(G.p, -7), false], [SPRUNG.ende, G.bis, G.p, true]] : [[SPRUNG.luecke, SPRUNG.ende, kluft(G.p, -24), false], [SPRUNG.ende, G.bis, G.p, true]];
      for (const [a, b, p, str] of abschnitte) {
        const n = Math.max(1, Math.round((b - a) / 60));
        for (let i = 0; i < n; i++) {
          const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n, N = new Netz(); const alt = G.b;
          if (!str && w === 1) G.b = () => [L.lava, L.lava, ART.LAVA];
          gelaendeStueck(N, w, s0, s1, p, str); G.b = alt; if (str) fahrbahn(N, w, s0, s1);
          if (!str && i === 0) klippe(N, a, G.p, p, w === 1 ? L.basalt : L.fels, w === 1 ? 0 : 0.35);
          if (!str && i === n - 1) klippe(N, b, G.p, p, w === 1 ? L.basalt : L.fels, w === 1 ? 0 : 0.35);
          if (w === 0 && s1 >= G.bis - 1) portal(N);
          if (w === 1) { if (SPRUNG.rampe >= s0 && SPRUNG.rampe < s1) schanze(N, SPRUNG.rampe, SPRUNG.kante, 5.2, 3.2); }
          if (w === 2) {
            if (ZUG.rampe >= s0 && ZUG.rampe < s1) schanze(N, ZUG.rampe, ZUG.kante, 5.2, 2.9);
            // Lichterketten quer über die Dorfstrasse
            for (let s = Math.ceil(s0 / 34) * 34; s < s1; s += 34) if (s > DORF.von + 10 && s < DORF.bis - 10) { const h = 6.6 + z() * 0.8; let vor = null; for (let k = 0; k <= 16; k++) { const t = k / 16, x = mi(-9.4, 9.4, t), y = h - 1.7 * (1 - Math.pow(2 * t - 1, 2)), q = ort(s + (t - 0.5) * 7, x, y); if (vor) eck(N, vor, q, [q[0], q[1] + 0.03, q[2]], [vor[0], vor[1] + 0.03, vor[2]], [0, 0], [0, 0], [0, 0], [0, 0], L.basalt, 0, 0, [0.1, 0.1, 0.1]); vor = q; if (k && k < 16) { const e = 0.085, f = k % 4 === 2 ? [1, 0.42, 0.2] : [1, 0.76, 0.4]; const r = rahmen(s, {}); eck(N, [q[0] - r.rx * e, q[1] - 2 * e, q[2] - r.rz * e], [q[0] + r.rx * e, q[1] - 2 * e, q[2] + r.rz * e], [q[0] + r.rx * e, q[1], q[2] + r.rz * e], [q[0] - r.rx * e, q[1], q[2] - r.rz * e], [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, f, 0.3); } } }
            // Geleise
            if (ZUG.gleis >= s0 && ZUG.gleis < s1) { for (const d of [-0.72, 0.72]) for (let x = -140; x < 140; x += 14) { const q = [ort(ZUG.gleis + d - 0.05, x, 0.17), ort(ZUG.gleis + d + 0.05, x, 0.17), ort(ZUG.gleis + d + 0.05, x + 14, 0.17), ort(ZUG.gleis + d - 0.05, x + 14, 0.17)]; eck(N, q[0], q[1], q[2], q[3], [0, 0], [0.1, 0], [0.1, 2], [0, 2], L.tunnel, 0, 0, [1, 1, 1]); } for (let x = -120; x < 120; x += 0.85) { if (Math.abs(x) < 5.8) continue; const q = [ort(ZUG.gleis - 1.25, x, 0.07), ort(ZUG.gleis + 1.25, x, 0.07), ort(ZUG.gleis + 1.25, x + 0.3, 0.07), ort(ZUG.gleis - 1.25, x + 0.3, 0.07)]; eck(N, q[0], q[1], q[2], q[3], [0, 0], [1, 0], [1, 0.2], [0, 0.2], L.holz, 0, 0, [0.5, 0.42, 0.35]); } }
          }
          G.teile.push({ s0, s1, ...N.fertig() });
        }
      }
    });
    tunnelBauen(); turmN = turmNetz();

    // Pass: Mauer rechts (Blöcke, die wegfliegen können), Tannen, Schneestangen, Felsbrocken
    for (let s = 6; s < TUNNEL.von - 4; s += 2.05) { if (rausch(s * 0.03, 8) > 0.42) continue; const h = 0.78 + z() * 0.2; sache(0, s, 6.75, h / 2, "quader", { lag: L.mauer, m: [0.62 + z() * 0.1, h, 1.98], gier: (z() - 0.5) * 0.06, flach: true, hart: true, f: [0.95, 0.93, 0.9] }); if (z() < 0.8) sache(0, s, 6.75, h + 0.05, "quader", { lag: L.schnee, m: [0.7, 0.13, 2], flach: true, gier: 0 }); }
    for (let s = 2; s < TUNNEL.von; s += 3.1) {
      if (z() < 0.75) { const x = z.von(12, 90), h = boden(0, s, x); sache(0, s, x, h - 0.4, "tanne", { w: z.von(5, 11), m: [0.5, 1, 0.5], gier: z() * 6, f: [0.95, 0.95, 1] }); }
      if (z() < 0.55 && s < TUNNEL.von - 40) { const x = -z.von(22, 85), h = boden(0, s, x); sache(0, s, x, h - 0.4, "tanne", { w: z.von(5, 10), m: [0.5, 1, 0.5], gier: z() * 6 }); }
      if (z() < 0.5) { const x = -z.von(7.8, 10), g = z.von(0.4, 1.7); sache(0, s, x, boden(0, s, x) + g * 0.2, "stein", { w: g, m: [1.2, 0.8, 1], gier: z() * 6 }); }
    }
    for (let s = 24; s < TUNNEL.von - 10; s += 26) for (const x of [-6.6, 6.2]) { sache(0, s, x, 0, "pfahl", { w: 1, m: [0.09, 2.2, 0.09], lag: L.schnee, f: [0.95, 0.35, 0.05] }); }

    // Lavafeld und Stadt am Vulkan
    for (let s = 860; s < 2050; s += 2.6) {
      if (inLuecke(1, s)) continue; const t = stadt(s) > 0.3;
      if (!t && z() < 0.8) { const li = z() < 0.5, x = li ? -z.von(7, 12) : z.von(6.8, 9.5), g = z.von(0.5, 2.1); sache(1, s, x, boden(1, s, x) + g * 0.18, "stein", { w: g, m: [1.1, 0.9, 1], gier: z() * 6, lag: L.basalt }); }
      if (!t && z() < 0.35) { const x = z() < 0.5 ? -z.von(30, 70) : z.von(16, 50), g = z.von(1.5, 6); sache(1, s, x, boden(1, s, x) + g * 0.2, "stein", { w: g, m: [1, 1.1, 1], gier: z() * 6, lag: L.basalt }); }
    }
    for (let s = 900; s < SPRUNG.rampe - 6; s += 2.4) { if (stadt(s) > 0.2 || rausch(s * 0.05, 4) > 0.15) continue; const h = 0.6 + z() * 0.3; for (const x of [-6.5, 6.5]) if (z() < 0.75) sache(1, s, x, h / 2, "quader", { lag: L.mauer, m: [0.55, h, 2.1 * z.von(0.6, 1)], gier: (z() - 0.5) * 0.2, flach: true, hart: true, f: [0.5, 0.42, 0.4] }); }
    const it = [{ b: 10, h: 9.5, t: 9, lag: L.haus3, dach: L.ziegel, first: 2.4, saat: 1 }, { b: 11, h: 11, t: 9, lag: L.haus4, dach: L.ziegel, first: 2.2, saat: 2 }, { b: 8.4, h: 8, t: 8, lag: L.haus3, dach: L.ziegel, first: 2, saat: 3 }, { b: 9, h: 8.6, t: 8, lag: L.haus4, dach: L.ziegel, first: 2, saat: 4 }].map((m) => ({ ...m, netz: hausNetz(m) }));
    for (const seite of [-1, 1]) {
      let s = STADT.von + 8, n = 0; while (s < STADT.bis - 4) {
        const m = it[(n * 3 + (seite > 0 ? 1 : 0) + Math.floor(z() * 2)) % 4], v = seite > 0 && kanal(s + m.b / 2) > 0.02 ? 16.6 : 8.7 + z() * 1.0, mitte = s + m.b / 2; n++;
        if (seite > 0 && mitte > 1418 && mitte < 1446) { s = 1447; continue; } // hier steht der Kirchturm
        haus(1, mitte, seite * (v + m.t / 2), m.netz, m, (z() - 0.5) * 0.05); s += m.b + z.von(0.3, 1.6);
      }
    }
    for (let s = STADT.von + 14; s < STADT.bis; s += 23) { const x = kanal(s) > 0.02 ? -7.3 : z() < 0.5 ? -7.3 : 7.3; sache(1, s, x, 0.1, "pfahl", { m: [0.11, 4.2, 0.11], lag: L.basalt, f: [0.4, 0.4, 0.4] }); sache(1, s, x, 4.4, "licht", { m: [0.32, 0.5, 0.32], f: [1, 0.6, 0.24] }); }

    // Bergdorf in der Polarnacht
    const ch = [{ b: 10.5, h: 8.2, t: 11, lag: L.haus1, quer: true, dach: L.schnee, first: 3.6, saat: 11 }, { b: 11.5, h: 9, t: 11, lag: L.haus2, quer: true, dach: L.schnee, first: 3.8, saat: 12 }, { b: 9, h: 7.2, t: 9, lag: L.haus1, quer: true, dach: L.schnee, first: 3.1, saat: 13 }, { b: 9.4, h: 7.6, t: 9.5, lag: L.haus2, quer: true, dach: L.schnee, first: 3.2, saat: 14 }].map((m) => ({ ...m, netz: hausNetz(m) }));
    for (const seite of [-1, 1]) { let s = DORF.von + 6 + (seite > 0 ? 6 : 0), n = 0; while (s < DORF.bis - 8) { const m = ch[(n * 3 + (seite > 0 ? 2 : 0) + Math.floor(z() * 2)) % 4]; n++; haus(2, s + m.b / 2, seite * (9.4 + z() * 2 + m.t / 2), m.netz, m, (z() - 0.5) * 0.12); s += m.b + z.von(3.2, 8); } }
    for (const [s, x, k] of [[2030, -44, 0], [2075, 40, 1], [2120, -52, 2], [2190, -46, 1], [2210, 46, 3], [2300, -50, 0], [2330, 44, 2], [2390, -45, 3]]) { const m = ch[k]; const h = haus(2, s, x, m.netz, m, z() - 0.5); h.p[1] += boden(2, s, x) - 0.8; h.M[13] = h.p[1]; }
    for (let s = SPRUNG.ende + 4; s < LANG - 20; s += 1.7) {
      const t = dorf(s) > 0.2, gl2 = Math.abs(s - ZUG.gleis) < 9;
      for (const seite of [-1, 1]) if (z() < (t ? 0.35 : 0.8)) { const nah = !t && z() < 0.55, x = seite * (nah ? z.von(8.6, 20) : z.von(t ? 27 : 14, 95)); if (gl2 && Math.abs(x) > 6) continue; sache(2, s, x, boden(2, s, x) - 0.3, "tanne", { w: z.von(5.5, 12), m: [0.5, 1, 0.5], gier: z() * 6, f: [0.7, 0.8, 0.95] }); }
      if (!t && z() < 0.25) { const x = (z() < 0.5 ? -1 : 1) * z.von(6.8, 9), g = z.von(0.4, 1.3); sache(2, s, x, boden(2, s, x), "stein", { w: g, gier: z() * 6 }); }
    }
    for (let s = SPRUNG.ende + 20; s < RUNDE; s += 26) if (dorf(s) < 0.2 && Math.abs(s - ZUG.gleis) > 30) for (const x of [-6.3, 6.3]) sache(2, s, x, 0, "pfahl", { m: [0.09, 2.2, 0.09], lag: L.schnee, f: [0.95, 0.35, 0.05] });
    for (let s = DORF.von + 20; s < DORF.bis; s += 30) { const x = z() < 0.5 ? -7 : 7; sache(2, s, x, 0.1, "pfahl", { m: [0.11, 4.4, 0.11], lag: L.basalt, f: [0.3, 0.3, 0.3] }); sache(2, s, x, 4.55, "licht", { m: [0.34, 0.44, 0.34], f: [1, 0.72, 0.4] }); }
    // Abrisskanten: Brocken am Rand der Schlucht
    for (const w of [1, 2]) for (const [s, dir] of [[SPRUNG.luecke, -1], [SPRUNG.ende, 1]]) for (let k = 0; k < 16; k++) { const x = z.von(-7, 7), g = z.von(0.6, 1.9); if (w === 2 && dir < 0) continue; sache(w, s - dir * z.von(0, 0.9), x, -z.von(0.3, 1.4), "stein", { w: g, m: [1.3, 0.7, 1], gier: z() * 6, lag: w === 1 ? L.basalt : L.mauer }); }
  }

  // ---------------------------------------------------------------------------
  // 5  Hindernisse und Ereignisse
  // ---------------------------------------------------------------------------
  // Alles, was sich bewegt, hängt am Abstand zum Laster und nicht an der Uhr:
  // Ein Bus, der bei Meter 500 im Weg steht, steht dort bei jedem Tempo.
  // So bleibt jede Stelle fair, und es gibt immer eine freie Spur.
  //   hart: kostet Käse · weich: zerspringt, gibt Punkte
  const SP = 3.4;
  const ARTEN = {
    stein: { hart: 2, hw: 0.95, hl: 0.9, h: 1.7 }, roll: { hart: 2, hw: 1.1, hl: 1.0, h: 2.1 }, meteor: { hart: 2, hw: 1.1, hl: 1.1, h: 1.7 },
    bus: { hart: 3, hw: 1.35, hl: 3.7, h: 3, v: 0.5, punkte: 200 }, auto: { hart: 2, hw: 1.0, hl: 1.8, h: 1.7, v: 0.62, punkte: 120 }, dreirad: { hart: 2, hw: 0.9, hl: 1.7, h: 1.9, v: 0.42, punkte: 120 }, traktor: { hart: 3, hw: 1.2, hl: 2.7, h: 3, v: 0.25, punkte: 150 },
    schranke: { hw: 5.4, hl: 0.2, h: 1.6, punkte: 50 }, zaun: { hw: 1.7, hl: 0.2, h: 1.3, punkte: 25 }, kisten: { hw: 1.2, hl: 0.8, h: 1.8, punkte: 30 }, stand: { hw: 1.7, hl: 1.5, h: 3, punkte: 60 }, schneemann: { hw: 0.8, hl: 0.7, h: 2.2, punkte: 40 },
    fass: { hw: 0.75, hl: 0.6, h: 1.5, punkte: 100 }, kaese: { hw: 1.0, hl: 0.9, h: 1.6 }, rampe: { hw: 1.75, hl: 0, h: 0 },
  };
  const PLAN = [
    // Pass – sanft anfangen, dann kommt der Berg herunter
    [118, 0, "schranke"], [165, SP, "kisten"], [165, -SP, "zaun"], [205, 0, "rampe"], [238, 0, "kaese"], [262, -SP, "stein"], [296, SP, "stein"], [330, -SP, "auto"], [330, SP, "fass"], [362, 0, "roll"], [392, -SP, "zaun"], [392, 0, "zaun"], [392, SP, "zaun"],
    [420, SP, "roll"], [446, -SP, "roll"], [446, SP, "fass"], [474, 0, "roll"], [505, -0.6, "bus"], [540, SP, "rampe"], [540, 0, "stein"], [576, -SP, "kaese"], [600, -SP, "roll"], [600, 0, "stein"], [632, SP, "roll"], [632, 0, "kisten"], [664, -SP, "auto"], [664, 0, "fass"], [696, 0, "roll"], [696, SP, "stein"], [728, -SP, "zaun"], [728, 0, "zaun"], [728, SP, "zaun"], [758, 0, "fass"], [758, SP, "fass"],
    [832, 0, "schranke"], [850, -SP, "fass"], [850, SP, "fass"],
    // Lavafeld
    [946, -SP, "meteor"], [976, SP, "meteor"], [1004, 0, "meteor"], [1004, SP, "fass"], [1034, -SP, "dreirad"], [1034, SP, "kaese"], [1064, 0, "rampe"],
    // Stadt am Vulkan
    [1096, -4, "stand"], [1096, 4, "stand"], [1118, 0, "kisten"], [1142, 0, "dreirad"], [1142, 4, "stand"], [1172, SP, "meteor"], [1172, -4, "stand"], [1198, 0, "fass"], [1198, -SP, "stein"], [1226, SP, "rampe"], [1226, 0, "kisten"], [1262, -SP, "auto"], [1262, 0, "stein"], [1292, SP, "meteor"], [1292, 0, "kisten"], [1318, -SP, "meteor"], [1318, 0, "fass"], [1344, 0, "stand"], [1344, SP, "kaese"], [1372, -SP, "dreirad"], [1372, SP, "stein"], [1400, -SP, "fass"], [1400, 0, "fass"], [1424, 0, "stein"], [1484, -4, "stand"], [1484, 4, "stand"], [1484, 0, "kisten"],
    // Lavakurven bis zum grossen Sprung
    [1520, 0, "roll"], [1548, SP, "meteor"], [1548, -SP, "kaese"], [1576, -0.8, "auto"], [1606, -SP, "roll"], [1606, SP, "stein"], [1606, 0, "fass"], [1636, 0, "rampe"], [1636, SP, "stein"], [1676, -SP, "meteor"], [1676, 0, "stein"], [1708, 0.6, "bus"], [1738, -SP, "zaun"], [1738, 0, "zaun"], [1738, SP, "zaun"], [1764, -SP, "fass"], [1764, 0, "fass"], [1764, SP, "fass"],
    // Bergdorf
    [1946, 0, "schneemann"], [1946, SP, "schneemann"], [1978, -SP, "traktor"], [2006, SP, "kisten"], [2006, 0, "stein"], [2036, -SP, "schneemann"], [2036, SP, "fass"], [2066, SP, "rampe"], [2066, 0, "stein"], [2104, 0, "auto"], [2104, -SP, "kaese"], [2134, -SP, "fass"], [2134, SP, "stein"], [2162, 4, "stand"], [2162, -4, "stand"], [2162, 0, "schneemann"], [2192, SP, "auto"], [2192, 0, "fass"], [2222, SP, "stein"], [2222, 0, "kisten"], [2252, 0.7, "bus"], [2284, SP, "stein"], [2284, 0, "schneemann"], [2284, -SP, "fass"], [2314, -SP, "traktor"], [2314, 0, "stein"], [2344, SP, "auto"], [2344, -SP, "stand"], [2374, 0, "stein"], [2374, SP, "fass"], [2402, -SP, "zaun"], [2402, 0, "zaun"], [2402, SP, "zaun"], [2434, -SP, "fass"], [2434, 0, "fass"], [2434, SP, "fass"],
    // Waldkurven
    [2592, 0, "roll"], [2592, SP, "kaese"], [2620, -SP, "roll"], [2620, 0, "kisten"], [2648, SP, "roll"], [2648, 0, "stein"], [2676, -SP, "auto"], [2676, SP, "fass"], [2704, 0, "rampe"], [2704, -SP, "stein"], [2742, -SP, "roll"], [2742, 0, "roll"], [2770, SP, "roll"], [2770, -SP, "schneemann"], [2798, 0, "stein"], [2798, -SP, "fass"], [2826, -SP, "traktor"], [2826, SP, "schneemann"], [2854, 0, "fass"],
  ];
  // Häuser, die in die Luft gehen, wenn der Laster noch ein Stück davor ist
  const KNALL = [[1132, -1], [1178, 1], [1230, -1], [1282, 1], [1330, -1], [1372, 1], [1410, -1], [1472, 1], [2056, 1], [2112, -1], [2150, 1], [2206, -1], [2262, 1], [2318, -1], [2352, 1], [2392, -1], [2424, 1]];
  // Lavafontänen neben der Strasse
  const FONTAENEN = [[905, 17], [930, -19], [985, 16], [1022, -18], [1236, 11.5], [1276, 11.5], [1326, 11.5], [1366, 11.5], [1530, 17], [1590, -18], [1650, 17], [1720, -18], [1812, -9], [1822, 8], [1838, -5], [1850, 6]];

  const T = { s: 0, x: 0, h: 0, v: 0, vx: 0, vh: 0, luft: false, g: 17, rad: 0, lenk: 0, gier: 0, roll: 0, nick: 0, fed: 0, fedV: 0, schub: 0, schutz: 0, kratzt: 0, luftZeit: 0, tot: 0, dreh: 0 };
  const spiel = { zustand: "laden", welt: 0, runde: 0, zeit: 0, echt: 0, start: 0, punkte: 0, mal: 1, kette: 0, ketteZeit: 0, kaese: 12, kaputt: 0, tempo: 1, lupe: 0, lupeT: 1, bruch: -1, blitz: 0, blitzF: [1, 1, 1], beben: 0, sog: 0, innen: 0, rot: 0, best: 0, auto: false, meter: 0, wechsel: 0 };
  let HI = [], ladung = [], knalle = [], turm = null;
  const lawine = { an: 0, vor: -40, wolken: [], wand: 0 };
  const zug = { u: 999 };

  function rundeStellen() {
    HI = PLAN.map(([s, x, typ]) => {
      const a = ARTEN[typ], um = spiel.runde % 2 === 1 && !a.v; // jede zweite Runde gespiegelt
      return { s, x: um ? -x : x, typ, a, weg: false, vorbei: false, nah: 9, saat: streu(s, x * 10 + 7), dreh: streu(s, 3) * 6, laut: false };
    });
    knalle = KNALL.map(([s, seite]) => { let b = null, d = 99; for (const h of HAEUSER) { if (h.w !== weltBei(s) || Math.sign(h.x) !== seite || Math.abs(h.x) > 26) continue; const e = Math.abs(h.s - s); if (e < d) { d = e; b = h; } } return { s: b.s, x: b.x, haus: b, weg: false, meteor: false }; });
    for (const h of HAEUSER) h.zeit = -1;
    for (const w of SACHEN) for (const f of w.values()) for (const e of f) e.weg = false;
    turm = { s: 1433, x: 13.2, zeit: -1, um: 0, kaputt: -1 }; spiel.bruch = -1; lawine.wand = 0; zug.u = 999; zug.laut = false;
  }

  // ---------------------------------------------------------------------------
  // 6  Trümmer, Funken, Explosionen
  // ---------------------------------------------------------------------------
  // Trümmer fliegen in Streckenkoordinaten (s, x, h) und prallen am Boden ab.
  const TR = []; const TRMAX = () => (bild.klein ? 150 : 260);
  function truemmer(s, x, h, vs, vx, vh, typ, o = {}) {
    if (TR.length > TRMAX()) TR.shift();
    const w = [zu(-1, 1), zu(-1, 1), zu(-1, 1)], l = Math.hypot(...w) || 1;
    TR.push({ s, x, h, vs, vx, vh, typ, w: o.w ?? 1, m: o.m || [1, 1, 1], lag: o.lag ?? -1, f: o.f || [1, 1, 1], glut: o.glut || 0, q: o.q || qLage(zu(6), zu(6)), a: w.map((v) => v / l), dw: o.dw ?? zu(4, 14), alter: 0, leben: o.leben || zu(2.2, 3.6), r: o.r ?? 0.3, sprung: o.sprung ?? 0.42, kaese: o.kaese || false, rauch: o.rauch || 0, roll: o.roll || false });
    return TR[TR.length - 1];
  }
  const FI = []; // Effektfilme
  function film(p, w, art, o = {}) { if (FI.length > (bild.klein ? 34 : 60)) FI.shift(); FI.push({ p: [...p], w, art, b: o.b || 0, fps: o.fps || 24, ende: o.ende ?? (art === 0 ? 24 : 15), d: o.d ?? zu(TAU), deck: o.deck ?? 1, f: o.f || [1, 1, 1], v: o.v || [0, 0, 0], wachs: o.wachs || 0, warte: o.warte || 0, unten: o.unten || false }); }
  // Teilchen: feste Zahl Plätze im Kreis
  const PN = bild.klein ? 700 : 1300, PB = 18, PA = new Float32Array(PN * PB); let pNaechst = 0;
  function teil(p, vx, vy, vz, w0, w1, leben, r, g, b, a, art = 0, fall = 0, brems = 1.2) { const o = pNaechst * PB; pNaechst = (pNaechst + 1) % PN; PA[o] = p[0]; PA[o + 1] = p[1]; PA[o + 2] = p[2]; PA[o + 3] = vx; PA[o + 4] = vy; PA[o + 5] = vz; PA[o + 6] = 0; PA[o + 7] = leben; PA[o + 8] = w0; PA[o + 9] = w1; PA[o + 10] = r; PA[o + 11] = g; PA[o + 12] = b; PA[o + 13] = a; PA[o + 14] = art; PA[o + 15] = fall; PA[o + 16] = brems; }
  function funken(p, n, kraft, o = {}) { const f = o.f || [1, 0.62, 0.2]; for (let i = 0; i < n; i++) { const w = zu(TAU), e = zu(-0.2, 1), c = Math.sqrt(Math.max(0, 1 - e * e)), k = kraft * zu(0.35, 1); teil(p, Math.cos(w) * c * k + (o.v?.[0] || 0), e * k + (o.v?.[1] || 0), Math.sin(w) * c * k + (o.v?.[2] || 0), o.w || zu(0.03, 0.08), 0.01, zu(0.5, 1.3), f[0], f[1] * zu(0.7, 1), f[2], 1, 1, 16, 0.9); } }
  function wolke(p, n, kraft, w, farbe, deck = 0.4, leben = 1.6) { for (let i = 0; i < n; i++) { const a = zu(TAU), k = kraft * zu(0.3, 1); teil([p[0] + zu(-1, 1) * w * 0.4, p[1] + zu(0, 0.6) * w * 0.4, p[2] + zu(-1, 1) * w * 0.4], Math.cos(a) * k, zu(0.1, 0.8) * k * 0.6, Math.sin(a) * k, w * zu(0.35, 0.6), w * zu(1, 1.7), leben * zu(0.6, 1.2), farbe[0], farbe[1], farbe[2], deck * zu(0.6, 1), 0, -0.6, 2.2); } }
  const LICHTER = []; function licht(p, r, f, dauer) { if (LICHTER.length >= 4) LICHTER.shift(); LICHTER.push({ p: [...p], r, f, t: 0, dauer }); }

  const STAUB = [[0.95, 0.96, 1], [0.34, 0.27, 0.25], [0.86, 0.92, 1]];
  function stoss(st, abstand = 0) { const k = st / (1 + Math.max(0, abstand) * 0.035); spiel.beben = Math.min(1.6, Math.max(spiel.beben, k)); return k; }

  function knall(s, x, h, g, o = {}) {
    const p = ort(s, x, h), fern = s - T.s, w = spiel.welt; const feuer = o.feuer !== false;
    if (feuer) {
      film([p[0], p[1] + g * 0.55, p[2]], g * 1.5, 0, { fps: 20 / (0.7 + g * 0.05), wachs: 0.35, v: [0, 2, 0] });
      const n = Math.min(4, 1 + Math.round(g / 3)); for (let i = 0; i < n; i++) film([p[0] + zu(-1, 1) * g * 0.7, p[1] + zu(0.2, 1) * g * 0.7, p[2] + zu(-1, 1) * g * 0.7], g * zu(0.7, 1.15), 0, { fps: zu(17, 26) / (0.7 + g * 0.05), warte: zu(0.02, 0.22), wachs: 0.4, v: [0, 3, 0] });
      { const k = w === 0 ? 0.34 : w === 2 ? 0.55 : 0.6; licht([p[0], p[1] + g * 0.6, p[2]], g * 8, [9 * k, 4.2 * k, 1.3 * k], 0.7); } funken([p[0], p[1] + 0.6, p[2]], Math.min(46, 10 + g * 6), 9 + g * 2.2);
    }
    wolke([p[0], p[1] + g * 0.3, p[2]], 5 + g, 4 + g, g * 1.0, feuer && w === 1 ? [0.2, 0.17, 0.17] : STAUB[w], 0.42, 2);
    // Druckwelle am Boden
    const ring = 14; for (let i = 0; i < ring; i++) { const a = (i / ring) * TAU, k = 9 + g * 3; teil([p[0], p[1] + 0.3, p[2]], Math.cos(a) * k, 0.8, Math.sin(a) * k, g * 0.3, g * 0.9, 0.7, STAUB[w][0], STAUB[w][1], STAUB[w][2], 0.3, 0, 0, 2.6); }
    const m = Math.min(26, 6 + g * 3); for (let i = 0; i < m; i++) { const a = zu(TAU), k = zu(3, 7 + g * 1.4), holz = o.stoff === "holz" ? 1 : o.stoff === "stein" ? 0 : Math.random() < 0.5; truemmer(s + zu(-1, 1), x + zu(-1, 1), h + zu(0.3, 1.4), Math.cos(a) * k + (o.mit || 0), Math.sin(a) * k, zu(5, 9 + g * 1.3), holz ? "quader" : "stein", holz ? { m: [zu(0.08, 0.2), zu(0.06, 0.12), zu(0.7, 2.2)], lag: L.holz, f: feuer ? [0.5, 0.38, 0.3] : [0.85, 0.75, 0.65], glut: feuer && Math.random() < 0.35 ? 0.9 : 0, rauch: feuer && Math.random() < 0.25 ? 1 : 0 } : { w: zu(0.15, 0.55), lag: w === 1 ? L.basalt : w === 2 && Math.random() < 0.5 ? L.schnee : L.fels, glut: feuer && w === 1 ? 0.5 : 0 }); }
    // Was in der Nähe steht, fliegt mit
    imUmkreis(w, s - g * 1.3, s + g * 1.3, (e) => { const dx = e.x - x, ds = e.s - s, d = Math.hypot(dx, ds); if (d < g * 1.35 && Math.abs(e.h) < 7) wegsprengen(e, ds * 1.5 + zu(-2, 2), dx * 1.6 + zu(-2, 2), zu(5, 10)); });
    const k = stoss(kl(0.35 + g * 0.11, 0, 1.25), fern); if (feuer && fern < 40) spiel.blitz = Math.max(spiel.blitz, k * 0.28), (spiel.blitzF = [1, 0.8, 0.5]);
    ton.explosion(g, fern, x, feuer); if (fern < 25) schuetteln(kl(g * 0.4, 0.5, 2.4));
  }
  function wegsprengen(e, vs, vx, vh) { e.weg = true; truemmer(e.s, e.x, e.h + (e.typ === "tanne" ? 0.2 : 0), vs, vx, vh, e.typ, { w: e.w, m: e.m, lag: e.lag, f: e.f, q: [e.d[4], e.d[5], e.d[6], e.d[7]], dw: e.typ === "tanne" ? zu(1.5, 3) : zu(4, 10), leben: 3.2 }); }
  function hausKnall(h, kraft = 10) {
    if (h.zeit >= 0) return; h.zeit = 0; h.kraft = kraft; const r = h.mass.t / 2; const vorn = h.x - Math.sign(h.x) * r;
    knall(h.s, vorn, 2.2, 6.5, { stoff: "holz" }); const p = ort(h.s, h.x, h.mass.h * 0.7); film(p, 9, 0, { warte: 0.1, fps: 17, wachs: 0.3 }); film([p[0], p[1] + 3, p[2]], 8, 0, { warte: 0.28, fps: 15, wachs: 0.3 });
    for (let i = 0; i < 12; i++) truemmer(h.s + zu(-4, 4), vorn, zu(1, h.mass.h), zu(-9, 5), -Math.sign(h.x) * zu(4, 13), zu(2, 10), "quader", { m: Math.random() < 0.5 ? [zu(0.15, 0.3), zu(0.12, 0.2), zu(1.4, 3.4)] : [zu(0.4, 1.1), zu(0.12, 0.3), zu(0.5, 1.2)], lag: Math.random() < 0.6 ? L.holz : L.mauer, f: [0.55, 0.45, 0.4], glut: Math.random() < 0.4 ? 0.8 : 0, rauch: Math.random() < 0.3 ? 1 : 0, leben: 3.6 });
    imUmkreis(spiel.welt, h.s - 7, h.s + 7, (e) => { if (Math.sign(e.x) === Math.sign(h.x) && Math.abs(e.x) < 9) wegsprengen(e, zu(-4, 6), -Math.sign(h.x) * zu(3, 8), zu(4, 9)); });
    ton.spiel("k-stein", 0.7, 0.9, h.x); ton.spiel("k-holz", 0.7, 0.85, h.x);
  }

  // --- Ladung: zwölf Laibe auf der Brücke ------------------------------------
  function laden() { ladung = []; for (let i = 0; i < 12; i++) { const oben = i >= 6, r = i % 2, z = Math.floor((i % 6) / 2); ladung.push({ x: (r ? 0.46 : -0.46) + (oben ? zu(-0.06, 0.06) : 0), y: oben ? 1.67 : 1.34, z: -0.6 - z * 0.84 + (oben ? zu(-0.04, 0.12) : 0), n: oben ? zu(-0.12, 0.12) : 0, r: oben ? zu(-0.12, 0.12) : 0, w: 0.9, dreh: zu(6), hoch: 0, v: 0 }); } }
  function kaeseWeg(n) {
    for (let i = 0; i < n && spiel.kaese > 0; i++) {
      spiel.kaese--; const k = ladung.pop(); if (!k) break;
      const vor = i % 2 === 0; const e = truemmer(T.s + k.z, T.x + k.x, T.h + k.y, T.v * (vor ? zu(1.05, 1.2) : zu(0.5, 0.8)), (Math.random() < 0.5 ? -1 : 1) * zu(1, 4), zu(5, 9), "kaese", { w: k.w, m: [1, 0.32, 1], dw: zu(6, 12), leben: 7, r: 0.4, sprung: 0.55, kaese: vor, roll: true }); e.frei = 0.7;
    }
    hud();
  }
  function kaeseDazu() { if (spiel.kaese >= 12) { punkte(50, "Käse"); return; } spiel.kaese++; const i = ladung.length, alt = ladung; laden(); const voll = ladung; ladung = alt; const k = voll[i]; k.hoch = 1.2; ladung.push(k); punkte(30, "+1 Käse"); ton.spiel("k-kaese", 0.7, 1.25); hud(); }

  // --- Punkte ----------------------------------------------------------------
  function punkte(n, wort) { spiel.kette++; spiel.ketteZeit = 3.6; spiel.mal = Math.min(9, 1 + Math.floor(spiel.kette / 3)); const p = n * spiel.mal; spiel.punkte += p; if (spiel.zustand === "faehrt") schwebe(wort, p); hud(); }
  const schuetteln = (st) => { if (spiel.zustand === "faehrt" && navigator.vibrate) try { navigator.vibrate(Math.round(18 * st)); } catch { /* egal */ } };
  const lupe = (dauer, f) => { spiel.lupe = dauer; spiel.lupeT = f; };

  // --- Zusammenstoss ---------------------------------------------------------
  function bretter(o, n, mit) { for (let i = 0; i < n; i++) truemmer(o.s + zu(-0.3, 0.3), o.x + zu(-1, 1) * o.a.hw * 0.9, zu(0.3, 1.5), mit * zu(0.7, 1.35), zu(-6, 6), zu(2.5, 9), "quader", { m: [zu(0.1, 0.18), zu(0.05, 0.09), zu(0.5, 1.7)], lag: L.holz, f: [0.95, 0.85, 0.75] }); }
  function treffer(o) {
    o.weg = true; const v = T.v, p = ort(o.s, o.x, 0.9); const g = o.typ;
    if (g === "kaese") { kaeseDazu(); funken(p, 8, 5, { f: [1, 0.85, 0.3] }); return; }
    if (!o.a.hart) {
      spiel.kaputt++;
      if (g === "fass") { knall(o.s, o.x, 0.4, 3.6, { mit: v * 0.6 }); T.schub = 1; punkte(o.a.punkte, "Fass"); T.fedV -= 2; T.v = Math.min(T.v + 5, 54); return; }
      if (g === "schranke" || g === "zaun") { bretter(o, g === "zaun" ? 9 : 22, v); ton.spiel("k-holz", 0.95, zu(0.9, 1.15), o.x); stoss(0.5); wolke(p, 4, 5, 1.2, STAUB[spiel.welt], 0.3, 1); }
      if (g === "kisten") { for (let i = 0; i < 7; i++) truemmer(o.s + zu(-0.5, 0.5), o.x + zu(-0.8, 0.8), zu(0.3, 1.6), v * zu(0.6, 1.3), zu(-6, 6), zu(3, 9), "quader", { m: [zu(0.4, 0.75), zu(0.4, 0.7), zu(0.4, 0.75)], lag: L.holz, r: 0.35 }); bretter(o, 8, v); ton.spiel("k-holz", 0.9, 1.1, o.x); stoss(0.42); }
      if (g === "stand") { bretter(o, 18, v); for (let i = 0; i < 8; i++) truemmer(o.s + zu(-1, 1), o.x + zu(-1.2, 1.2), zu(0.8, 2.6), v * zu(0.5, 1.2), zu(-7, 7), zu(3, 11), Math.random() < 0.4 ? "kaese" : "quader", { w: zu(0.35, 0.6), m: Math.random() < 0.5 ? [1, 0.35, 1] : [0.8, 0.8, 0.8], lag: -1, f: [1, 0.8, 0.5] }); truemmer(o.s, o.x, 2.6, v * 0.5, zu(-5, 5), 11, "quader", { m: [3.2, 0.05, 2.4], lag: L.schnee, f: [0.8, 0.12, 0.08], dw: 5 }); ton.spiel("k-holz", 1, 0.85, o.x); ton.spiel("k-blech", 0.35, 1.2, o.x); stoss(0.6); wolke(p, 5, 6, 1.6, STAUB[spiel.welt], 0.35, 1.2); }
      if (g === "schneemann") { film([p[0], p[1] + 0.6, p[2]], 3, 1, { fps: 24 }); for (let i = 0; i < 9; i++) truemmer(o.s, o.x + zu(-0.4, 0.4), zu(0.4, 1.9), v * zu(0.6, 1.3), zu(-6, 6), zu(3, 9), "stein", { w: zu(0.2, 0.6), lag: L.schnee }); ton.spiel("k-schnee", 0.9, 1.1, o.x); stoss(0.35); }
      T.v *= g === "stand" ? 0.95 : 0.975; T.fedV -= 1.5; punkte(o.a.punkte, { schranke: "Schranke", zaun: "Zaun", kisten: "Kisten", stand: "Marktstand", schneemann: "Schneemann" }[g]); return;
    }
    // hart: kostet Käse, und was im Weg war, fliegt
    if (T.schutz > 0) { o.weg = false; o.frei = true; return; }
    const seite = Math.sign(T.x - o.x) || 1; T.vx = seite * 7; T.v *= g === "bus" || g === "traktor" ? 0.6 : 0.68; T.schutz = 1.25; T.fedV -= 5; T.dreh = -seite * 0.35; spiel.rot = 1; lupe(0.35, 0.35); spiel.kette = 0; spiel.mal = 1; spiel.kaputt++;
    funken(p, 30, 14); ton.spiel("k-blech", 1, g === "bus" ? 0.8 : 1, o.x); schuetteln(4); stoss(1.05); kaeseWeg(o.a.hart);
    if (o.a.v) { const l = DINGE[g]; void l; truemmer(o.s, o.x, 0.4, v * 0.85, -seite * zu(5, 8), zu(8, 11), g, { q: qLage(Math.PI + rahmen(o.s, {}).h), dw: zu(3, 5), leben: 3.2, r: 0.9, rauch: 2 }); knall(o.s, o.x, 0.8, g === "bus" ? 6 : 4.4, { mit: v * 0.5 }); spiel.punkte += o.a.punkte; schwebe("Totalschaden", o.a.punkte); }
    else { const lag = g === "meteor" || spiel.welt === 1 ? L.basalt : spiel.welt === 2 ? L.schnee : L.fels; for (let i = 0; i < 12; i++) truemmer(o.s, o.x + zu(-0.6, 0.6), zu(0.4, 1.4), v * zu(0.5, 1.3), -seite * zu(-2, 8), zu(3, 11), "stein", { w: zu(0.25, 0.8), lag, glut: g === "meteor" ? 1 : 0 }); if (g === "meteor") knall(o.s, o.x, 0.4, 3.4, { mit: v * 0.4 }); else { wolke(p, 8, 7, 1.6, STAUB[spiel.welt], 0.5, 1.4); ton.spiel("k-stein", 1, 1, o.x); ton.bass(0.7); } }
    if (spiel.kaese <= 0) ende();
  }

  function ende() {
    if (spiel.zustand !== "faehrt") return; spiel.zustand = "aus"; T.tot = 0.001; spiel.echtAus = spiel.echt; knall(T.s + 5, T.x + 1, T.h + 0.8, 4.6, { mit: T.v * 0.7 }); knall(T.s + 9, T.x - 2, T.h + 1.5, 6, { mit: T.v * 0.7 }); T.vh = 11; T.luft = true; T.g = 15; lupe(2.2, 0.28); stoss(1.6); ton.aus();
    const r = Math.round(spiel.punkte); const rekord = r > spiel.best; if (rekord) { spiel.best = r; try { localStorage.setItem("ohneBremsen.best", String(r)); } catch { /* egal */ } } setTimeout(() => ergebnis(r, rekord), 2300);
  }

  // --- Hindernisse: wo stehen sie gerade? ------------------------------------
  function wo(o) { // Ort relativ zum Laster-Abstand u
    const u = o.s - T.s; o.os = o.s; o.ox = o.x; o.oh = 0;
    if (o.a.v) o.os = o.s + Math.max(0, Math.min(u, 260)) * o.a.v + Math.min(0, u) * o.a.v;
    else if (o.typ === "roll") { const seite = o.saat < 0.5 && spiel.welt !== 0 ? 1 : -1; const e = Math.max(0, u - 44) * 0.5 + Math.min(0, u + 5) * 0.3; o.ox = o.x + seite * e; if (u > 0) o.os = o.s - Math.min(u, 90) * 0.22; // kommt früh in seine Spur und rollt dem Laster dann voraus
      if (u > 0) { const ax = Math.abs(o.ox); const b = ax > 7 ? Math.max(0, boden(spiel.welt, kl(o.s, 0, LANG - 3), quer(rahmen(o.s, _r2), o.ox))) : 0; o.oh = b + Math.abs(Math.sin(u * 0.16)) * 1.6 * kl(u / 30); } else o.oh = Math.abs(Math.sin(u * 0.16)) * 0.5; }
    else if (o.typ === "meteor") { const d = u - 34; o.oh = d > 0 ? d * 1.15 : 0; o.os = o.s + Math.max(0, d) * 0.8; o.ox = o.x + Math.max(0, d) * (o.x > 0 ? 0.5 : -0.5); }
    return u;
  }
  const _r2 = {};

  function rampenHoehe(s, x) {
    if (spiel.welt === 1 && s >= SPRUNG.rampe && s <= SPRUNG.kante) return [schanzenHoehe((s - SPRUNG.rampe) / (SPRUNG.kante - SPRUNG.rampe), 3.2), "gross"];
    if (spiel.welt === 2 && s >= ZUG.rampe && s <= ZUG.kante) return [schanzenHoehe((s - ZUG.rampe) / (ZUG.kante - ZUG.rampe), 2.9), "zug"];
    for (const o of HI) if (o.typ === "rampe" && s >= o.s - 7 && s <= o.s && Math.abs(x - o.x) < 2.2) return [schanzenHoehe((s - o.s + 7) / 7, 1.5), "klein"];
    return [0, ""];
  }

  // Selbstfahrer für das Titelbild (und zum Prüfen)
  function selbst() {
    let best = 1e9, bx = 0; for (let x = -4.2; x <= 4.21; x += 0.6) { let k = Math.abs(x - T.x) * 1.5 + Math.abs(x) * 0.4; for (const o of HI) { const u = o.s - T.s; if (o.weg || u < -4 || u > 58) continue; const d = Math.abs(x - o.x); if (o.a.hart) { if (d < o.a.hw + 1.5) k += (62 - u) * 3; } else if (o.typ === "rampe") { if (d < 1.2 && !HI.some((q) => q.a.hart && q.s > o.s && q.s < o.s + 8)) k -= 6; } else if (d < o.a.hw) k -= o.typ === "fass" || o.typ === "kaese" ? 14 : 5; } if (k < best) { best = k; bx = x; } }
    const d = bx - T.x - T.vx * 0.12; return Math.abs(d) < 0.25 ? 0 : Math.sign(d);
  }

  // ---------------------------------------------------------------------------
  //    Fahren
  // ---------------------------------------------------------------------------
  function fahren(dt, lenk) {
    const w = spiel.welt, tot = spiel.zustand === "aus";
    if (tot) { T.tot += dt; T.v = Math.max(6, T.v - 9 * dt); }
    // Tempo: von selbst, immer schneller
    const basis = mi(20, 31, sm(0, 240, T.s + (spiel.runde ? 400 : 0))) + 4 * sm(300, TUNNEL.von, T.s + (spiel.runde ? 900 : 0)) + (w > 0 ? 2.5 : 0) + (w > 1 ? 2 : 0) + spiel.runde * 4.5; T.schub = Math.max(0, T.schub - dt * 0.65);
    if (!T.luft && !tot) { const soll = basis + T.schub * 9; T.v += kl(soll - T.v, -7 * dt, (9 + T.schub * 16) * dt); }
    const sAlt = T.s; T.s += T.v * dt; spiel.meter += T.v * dt; T.rad += (T.v * dt) / 0.43;
    // Seitwärts: direkt, mit etwas Gewicht; in Kurven zieht es nach aussen
    const k = rahmen(T.s, _r2).k, halt = T.luft ? 0.55 : 1; const ziel2 = lenk * (8.6 + T.v * 0.06) * halt - (T.luft ? 0 : k * T.v * T.v * 0.2);
    T.vx += (ziel2 - T.vx) * (1 - Math.exp(-dt * (T.luft ? 3.5 : 8.5))); T.x += T.vx * dt;
    const rand = 4.62; if (Math.abs(T.x) > rand && !tot) {
      const sg = Math.sign(T.x); T.x = sg * rand; if (T.vx * sg > 0) T.vx *= 0.2; if (!T.luft) kratzen(dt, sg);
    } else T.kratzt = Math.max(0, T.kratzt - dt * 2);
    // Auf und ab
    const [ho, art] = rampenHoehe(T.s, T.x), vorher = rampenHoehe(sAlt, T.x);
    if (!T.luft) {
      if (vorher[0] > 0.7 && ho < vorher[0] - 0.4) abheben(vorher[1]);
      else { const alt = T.h; T.h = ho; T.nick += (-Math.atan((ho - alt) / Math.max(0.01, T.v * dt)) * 0.9 - T.nick) * (1 - Math.exp(-dt * 16)); if (ho > alt + 0.02 && ho < 0.4) T.fedV -= 1; }
    } else {
      T.luftZeit += dt; T.h += T.vh * dt - 0.5 * T.g * dt * dt; T.vh -= T.g * dt; T.nick += (-Math.atan(T.vh / Math.max(12, T.v)) * 0.75 - T.nick) * (1 - Math.exp(-dt * 5));
      if (T.h <= ho && T.vh < 0 && !inLuecke(w, T.s)) { if (tot) { if (T.vh < -4) { knall(T.s, T.x, 0.4, 5, { mit: T.v * 0.4 }); } T.h = 0; T.vh = Math.max(0, -T.vh * 0.3); if (T.vh < 1) { T.luft = false; T.vh = 0; } } else landen(ho); }
    }
    T.lenk += (lenk * 0.42 - T.lenk) * (1 - Math.exp(-dt * 12)); T.dreh *= Math.exp(-dt * 3.2);
    const gz = kl(-T.vx / Math.max(14, T.v), -0.4, 0.4) * 1.15 + T.dreh; T.gier += (gz - T.gier) * (1 - Math.exp(-dt * 11));
    const rz = kl((ziel2 - T.vx) * 0.018 + T.vx * 0.006, -0.16, 0.16); T.roll += (rz - T.roll) * (1 - Math.exp(-dt * 8));
    T.fedV += (-T.fed * 190 - T.fedV * 11) * dt; T.fed += T.fedV * dt; T.fed = kl(T.fed, -0.28, 0.3); if (!T.luft && Math.random() < dt * 14) T.fedV += zu(-0.5, 0.5);
    T.schutz = Math.max(0, T.schutz - dt);
    for (const l of ladung) { l.v += (-l.hoch * 60 - l.v * 5) * dt + (T.luft ? Math.max(0, -T.fedV) * dt : 0); if (T.luft && T.vh < 3) l.v += 9 * dt * (0.6 + l.w * 0.5); l.hoch = Math.max(0, l.hoch + l.v * dt); if (l.hoch === 0 && l.v < 0) l.v = -l.v * 0.3; }

    // Hindernisse
    if (!tot) for (const o of HI) {
      if (o.weg || o.typ === "rampe") continue; const u = wo(o); if (u > 190 || u < -14) continue;
      if (o.a.v && !o.laut && u < 74) { o.laut = true; ton.spiel("k-horn", o.typ === "bus" ? 0.8 : 0.5, o.typ === "bus" ? 1 : o.typ === "dreirad" ? 1.45 : 1.2, o.x); }
      if (o.typ === "meteor") {
        if (!o.pfeif && u < 92) { o.pfeif = true; ton.spiel("k-meteor", 0.65, zu(0.95, 1.1), o.x); }
        if (u > 34) { const p = ort(o.os, o.ox, o.oh); if (u < 130 && Math.random() < 0.9) { teil(p, zu(-1, 1), zu(0, 2), zu(-1, 1), 1.1, 3.4, 1.0, 0.25, 0.2, 0.2, 0.5, 0, -0.5, 1); teil(p, zu(-2, 2), zu(0, 3), zu(-2, 2), 1.4, 0.3, 0.35, 1, 0.5, 0.12, 0.9, 1, 0, 1); } }
        else if (!o.da) { o.da = true; knall(o.s, o.x, 0.3, 4.2, { stoff: "stein" }); }
        if (u > 34) continue;
      }
      if (o.typ === "roll" && u > 0 && u < 90 && o.oh < 1.2 && Math.random() < 0.35) wolke(ort(o.os, o.ox, o.oh), 1, 2, 1.4, STAUB[w], 0.4, 1.1);
      const ds = Math.abs(o.os - T.s), dx = Math.abs(o.ox - T.x);
      if (ds < o.a.hl + 2.5 && dx < o.a.hw + 0.9 && T.h < o.a.h + o.oh && T.h + 2 > o.oh && !o.frei) { treffer(o); if (spiel.zustand === "aus") return; }
      else if (o.a.hart && ds < o.a.hl + 2.4) o.nah = Math.min(o.nah, dx - o.a.hw - 0.9);
      if (!o.vorbei && o.os < T.s - o.a.hl - 2.5) { o.vorbei = true; if (o.a.hart && !o.frei && o.nah < 1.15) { punkte(o.a.v ? 80 : 50, o.a.v ? "Haarscharf" : "Knapp"); spiel.beben = Math.max(spiel.beben, 0.3); } if (o.a.v) ton.spiel("k-vorbei", 0.7, zu(0.9, 1.15), Math.sign(o.x - T.x) * 5); }
    }
    ereignisse(dt);
    if (T.s >= RUNDE) neueRunde();
  }
  function kratzen(dt, sg) {
    T.kratzt += dt * 1; T.v -= 9 * dt; const p = ort(T.s + zu(-2, 2), T.x + sg * 1.05, 0.5); const r = rahmen(T.s, _r2);
    if (Math.random() < dt * 60) funken(p, 5, 7, { v: [r.fx * T.v * 0.6, 1, r.fz * T.v * 0.6] }); if (Math.random() < dt * 24) wolke(p, 1, 3, 1, STAUB[spiel.welt], 0.4, 1); spiel.beben = Math.max(spiel.beben, 0.34);
    imUmkreis(spiel.welt, T.s - 1, T.s + 3.4, (e) => { if (e.hart && e.x * sg > 0) { wegsprengen(e, T.v * zu(0.5, 0.9), sg * zu(4, 9), zu(3, 8)); if (Math.random() < 0.5) ton.spiel("k-stein", 0.55, zu(0.9, 1.3), e.x); spiel.punkte += 5; } else if (Math.abs(e.x) < 7.4 && e.x * sg > 0) wegsprengen(e, T.v * zu(0.6, 1), sg * zu(3, 7), zu(3, 7)); });
    if (T.kratzt > 0.05 && !T.kratzton) { T.kratzton = true; ton.spiel("k-blech", 0.5, 1.25, T.x); setTimeout(() => (T.kratzton = false), 420); }
    if (T.kratzt > 1.1) { T.kratzt = 0.2; kaeseWeg(1); if (spiel.kaese <= 0) ende(); }
  }
  function abheben(art) {
    T.luft = true; T.luftZeit = 0; const v = T.v;
    if (art === "klein") { T.vh = 0.2 * v + 1.2; T.g = 16; }
    else { const bis = art === "gross" ? SPRUNG.ende + 9 : ZUG.gleis + 30, h0 = art === "gross" ? 3.2 : 2.9, z = (bis - T.s) / v; T.vh = art === "gross" ? 0.31 * v : 0.3 * v; T.g = (2 * (h0 + T.vh * z)) / (z * z); lupe(art === "gross" ? 2.0 : 1.3, art === "gross" ? 0.55 : 0.5); if (art === "gross") ton.spiel("k-spannung", 0.8, 1.6); }
    T.sprung = art; T.fedV += 2; ton.spiel("k-turm", 0.25, 1.6); const p = ort(T.s, T.x, 0.4); wolke(p, 6, 6, 1.4, STAUB[spiel.welt], 0.4, 1);
  }
  function landen(h) {
    const st = kl(-T.vh / 14, 0.3, 1.3); T.luft = false; T.h = h; T.vh = 0; T.fedV = -4.5 * st; const p = ort(T.s, T.x, 0.2); ton.spiel("k-landung", 0.6 + st * 0.4, zu(0.9, 1.05)); ton.bass(0.5 + st * 0.5); stoss(0.45 + st * 0.6); schuetteln(2.5);
    wolke(p, 10, 9, 1.8, STAUB[spiel.welt], 0.5, 1.3); film([p[0], p[1] + 0.4, p[2]], 3.4 + st * 2.4, 1, { fps: 26, f: spiel.welt === 1 ? [0.35, 0.28, 0.26] : [1, 1, 1], deck: 0.75 }); const r = rahmen(T.s, _r2); funken(p, 16, 8, { v: [r.fx * T.v * 0.5, 1, r.fz * T.v * 0.5] }); for (const l of ladung) l.v += st * zu(2, 4.5);
    punkte(T.sprung === "klein" ? 60 : 300, T.sprung === "gross" ? "Lavasprung" : T.sprung === "zug" ? "Über den Zug" : "Sprung"); if (T.sprung !== "klein") spiel.blitz = Math.max(spiel.blitz, 0.35);
    imUmkreis(spiel.welt, T.s - 6, T.s + 6, (e) => { if (Math.abs(e.x) < 7.2) wegsprengen(e, zu(-2, 6), Math.sign(e.x) * zu(3, 7), zu(3, 7)); });
  }

  function weltSetzen(w, laut = true) {
    spiel.welt = w; document.body.dataset.welt = String(w); FI.length = 0; TR.length = 0; PA.fill(0); LICHTER.length = 0; if (laut) { spiel.wechsel = 1; ansage(["Bergpass", "Vulkanstadt", "Polarnacht"][w]); ton.musik(w); }
  }
  function neueRunde() { spiel.runde++; T.s -= RUNDE; rundeStellen(); weltSetzen(0); spiel.blitz = 1.2; spiel.blitzF = [1, 1, 1]; stoss(1.1); ton.spiel("k-lawine", 0.8, 1.2, 0, 2.5); ton.bass(1); T.schub = 1; punkte(500, "Runde " + spiel.runde); lawine.wand = 0; }

  // --- Ereignisse auf der Strecke --------------------------------------------
  function ereignisse(dt) {
    const s = T.s, w = spiel.welt;
    // Lawine: erst hinter dem Laster, ab Meter 380 überholt sie links
    const soll = w === 0 ? (s < 90 ? 1 : ab(s, 385, 790, 12)) : w === 2 ? Math.max(ab(s, 2590, 2900, 20)) : 0; lawine.an += (soll - lawine.an) * (1 - Math.exp(-dt * 2)); lawine.vor = w === 0 ? (s < 200 ? -22 : mi(-26, 40, sm(385, 560, s))) : mi(-26, 34, sm(2590, 2740, s));
    if (((w === 0 && s > 385 && s < 780) || (w === 2 && s > 2600)) && Math.random() < dt * 13) { const a = s + zu(10, 70); const p = ort(a, -zu(9, 13), zu(1, 4)); teil(p, zu(-2, 2), 1, zu(-2, 2), 1.5, 6, 1.6, 1, 1, 1, 0.5, 0, 0.5, 0.8); truemmer(a, -zu(9, 14), zu(2, 6), zu(2, 9), zu(5, 13), zu(2, 7), Math.random() < 0.3 ? "quader" : "stein", Math.random() < 0.3 ? { m: [0.18, 0.14, zu(1.5, 3)], lag: L.holz } : { w: zu(0.2, 0.75), lag: L.schnee }); }
    if (w === 0 && s > 400 && s < 780) imUmkreis(0, s + lawine.vor - 8, s + lawine.vor + 6, (e) => { if (e.x < -11 && e.typ === "tanne" && Math.random() < dt * 5) wegsprengen(e, zu(2, 8), zu(5, 10), zu(4, 8)); });
    if (w === 2 && s > 2852) lawine.wand = 1;
    // Der Tunnel zerspringt
    if (w === 0 && s > TUNNEL.bruch - 62 && !spiel.spannung) { spiel.spannung = true; ton.spiel("k-spannung", 0.9, 1.75); ton.dumpf(true); }
    if (w === 0 && s >= TUNNEL.bruch) {
      spiel.spannung = false; spiel.bruch = 0; weltSetzen(1); spiel.blitz = 1.15; spiel.blitzF = [1, 0.78, 0.5]; stoss(1.6); lupe(1.5, 0.3); ton.dumpf(false); ton.spiel("k-bruch", 1, 1); ton.spiel("k-vulkan", 0.7, 1, 0, 7); ton.bass(1.4); schuetteln(6); punkte(250, "Durchbruch");
      for (let i = 0; i < 6; i++) film(ort(s + 30 + i * 13, i % 2 ? 11 : -11, 3 + (i % 3) * 2), 6.5, 0, { warte: i * 0.08, fps: 17, wachs: 0.3 }); funken(ort(s + 8, 0, 3), 60, 20); for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1; truemmer(s + zu(4, 42), e * zu(4, 6.5), zu(1, 6), zu(-6, 14), e * zu(-6, 7), zu(3, 12), i % 3 ? "stein" : "quader", i % 3 ? { w: zu(0.3, 1.2), lag: L.tunnel, glut: 0.5 } : { m: [zu(0.8, 2), zu(0.15, 0.3), zu(0.8, 2)], lag: L.tunnel, glut: 0.4 }); }
    }
    if (spiel.bruch >= 0) spiel.bruch += dt;
    // Häuser
    for (const k of knalle) { if (k.weg || weltBei(k.s) !== w) continue; const u = k.s - s; if (u < 105 && !k.pfeif && w === 1) { k.pfeif = true; ton.spiel("k-meteor", 0.4, zu(0.9, 1.1), k.x); } if (w === 1 && u < 118 && u > 60) { const p = ort(k.s + (u - 60) * 0.5, k.x * 0.85 + (u - 60) * 0.35 * Math.sign(k.x), k.haus.mass.h * 0.7 + (u - 60) * 1.0); k.p = p; teil(p, zu(-1, 1), zu(0, 2), zu(-1, 1), 1.3, 4.5, 1.2, 0.22, 0.18, 0.18, 0.5, 0, -0.5, 1); teil(p, zu(-2, 2), zu(0, 3), zu(-2, 2), 1.7, 0.3, 0.35, 1, 0.5, 0.12, 0.9, 1, 0, 1); } else k.p = null; if (u < 60) { k.weg = true; hausKnall(k.haus, w === 1 ? 11 : 12); } }
    // Kirchturm: kippt über die Strasse und zerschellt vor dem Laster
    if (w === 1 && turm.zeit < 0 && turm.s - s < 128) { turm.zeit = 0; const p = ort(turm.s, turm.x - 3, 3); film(p, 7, 0, { fps: 20 }); knall(turm.s, turm.x - 3.4, 1.5, 5); ton.spiel("k-turm", 0.9, 0.9, 5); }
    if (turm.zeit >= 0 && turm.kaputt < 0) { const u = turm.s - s; turm.um = Math.pow(kl((128 - u) / 84), 2.3) * 1.5; turm.zeit += dt; if (Math.random() < dt * 20) wolke(ort(turm.s + zu(-3, 3), turm.x + zu(-4, 1), zu(0, 3)), 1, 3, 2.4, STAUB[1], 0.5, 1.6); if (u < 44) { turm.kaputt = 0; stoss(1.4); ton.spiel("k-stein", 1, 0.7); ton.spiel("k-explosion2", 0.9, 0.8); ton.bass(1.2); for (let i = 0; i < 7; i++) { const x = 10 - i * 3.2; knall(turm.s, x, 0.3, i % 3 ? 2.6 : 4.4, { stoff: "stein", feuer: i % 3 === 0 }); } } }
    if (turm.kaputt >= 0) turm.kaputt += dt;
    // Lavafontänen
    if (w === 1) for (const f of FONTAENEN) { const u = f[0] - s; if (u > 6 && u < 170 && Math.random() < dt * (u < 90 ? 0.95 : 0.6)) { const b = f[0] > SPRUNG.luecke ? -7 : Math.abs(f[1]) < 13 ? -3.2 : -4, g = zu(7, 12); const p = ort(f[0], f[1], b + g * 0.92); film(p, g, 2, { fps: 13, d: 0 }); licht(ort(f[0], f[1], 3), 34, [4.5, 1.5, 0.3], 1); if (u < 80) ton.spiel("k-meteor", 0.25, 0.6, f[1]); } }
    // Zug
    if (w === 2) { const u = ZUG.gleis - s; zug.u = u; if (u < 230 && !zug.laut) { zug.laut = true; ton.spiel("k-horn", 0.9, 0.8, -4); } if (u < 150 && u > 20 && !zug.laut2) { zug.laut2 = true; ton.spiel("k-horn", 1, 0.75, -4); } if (u < 0 && !zug.bum) { zug.bum = true; ton.spiel("k-vorbei", 1, 0.7); } }
    // Weltwechsel mitten im Sprung über die Lava
    if (w === 1 && s >= SPRUNG.wechsel) { weltSetzen(2); spiel.blitz = 1.5; spiel.blitzF = [0.8, 0.92, 1]; stoss(1.2); ton.spiel("k-donner", 1, 1); ton.bass(1.3); film(ort(s + 26, -6, 2), 10, 1, { fps: 16 }); film(ort(s + 32, 7, 1), 11, 1, { fps: 15 }); }
    // Umgebung: Asche und Glut, Schneeflocken, Gischt
    const n = bild.klein ? 0.6 : 1, h = kam.p; if (w === 1) { if (Math.random() < dt * 60 * n) { const p = ort(s + zu(-4, 55), zu(-22, 22), zu(0, 14)); teil(p, zu(-2, 2), zu(0.5, 4), zu(-2, 2), zu(0.03, 0.09), 0.02, zu(1.2, 2.6), 1, zu(0.3, 0.6), 0.1, 1, 1, -1, 0.4); } }
    else if (Math.random() < dt * (w === 2 ? 130 : 50) * n) { const p = ort(s + zu(0, 46), zu(-18, 18), zu(0, 12)); teil(p, zu(-2, 2), zu(-3, -1), zu(-2, 2), zu(0.03, 0.07), 0.05, zu(1.5, 3), 0.95, 0.97, 1, 0.85, 0, 0.6, 0.3); }
    void h;
  }

  // Staubfahne, Bremsfunken, Auspuff
  let staubUhr = 0;
  function fahrspur(dt) {
    staubUhr += dt * T.v; if (T.luft || spiel.zustand === "aus") return; const r = rahmen(T.s, _r2), f = STAUB[spiel.welt];
    while (staubUhr > 1.15) { staubUhr -= 1.15; for (const sg of [-1, 1]) { const p = ort(T.s - 1.6, T.x + sg * 0.95, 0.15); teil(p, r.fx * T.v * 0.35 + zu(-1, 1) + r.rx * sg * 1.6, zu(0.6, 2), r.fz * T.v * 0.35 + zu(-1, 1) + r.rz * sg * 1.6, 0.35, zu(1.3, 2.4), zu(0.5, 0.95), f[0], f[1], f[2], spiel.welt === 1 ? 0.24 : 0.36, 0, 0.6, 2); } if (Math.abs(T.vx) > 5 || Math.random() < 0.1) { const p = ort(T.s + 1.9, T.x + (Math.random() < 0.5 ? -0.95 : 0.95), 0.12); funken(p, 2, 4, { v: [r.fx * T.v * 0.7, 1.5, r.fz * T.v * 0.7], w: 0.035 }); } }
    if (T.schub > 0.15) for (const sg of [-0.75, 0.75]) { const p = ort(T.s - 2.9, T.x + sg, 0.55); teil(p, r.fx * T.v * 0.8, zu(0, 1), r.fz * T.v * 0.8, 0.42, 0.1, 0.16, 1, 0.55, 0.16, T.schub, 1, 0, 1); teil(p, r.fx * T.v * 0.5 + zu(-2, 2), zu(0, 2), r.fz * T.v * 0.5 + zu(-2, 2), 0.18, 0.05, 0.4, 1, 0.4, 0.1, 1, 1, 0, 1); }
  }

  function bewegen(dt) {
    for (let i = TR.length - 1; i >= 0; i--) {
      const t = TR[i]; t.alter += dt; if (t.alter > t.leben || t.s < T.s - 24) { TR.splice(i, 1); continue; }
      t.s += t.vs * dt; t.x += t.vx * dt; t.vh -= 17 * dt; t.h += t.vh * dt; const b = Math.abs(t.x) < 5.8 ? (inLuecke(spiel.welt, t.s) ? -30 : 0) : boden(spiel.welt, kl(t.s, 1, LANG - 4), t.x), u = b + t.r;
      if (t.h < u && t.vh < 0) { t.h = u; t.vh = Math.abs(t.vh) * t.sprung; const rb = t.roll ? 0.97 : 0.62; t.vs *= rb; t.vx *= rb; t.dw *= t.roll ? 0.9 : 0.55; if (t.roll) { t.vs = Math.max(t.vs, T.v * 0.86); t.dw = 0; t.liegt = true; } if (t.vh < 1.2) t.vh = 0; else if (t.w * Math.max(...t.m) > 0.8 && Math.random() < 0.5) wolke(ort(t.s, t.x, b + 0.2), 1, 2, 0.9, STAUB[spiel.welt], 0.35, 0.8); }
      if (t.liegt) { t.rw = (t.rw || 0) + (t.vs * dt) / 0.45; t.q = qMul(qLage(rahmen(kl(t.s, 0, LANG - 3), _r2).h + kl(-t.vx * 0.05, -0.5, 0.5)), qMul(qAchse(1, 0, 0, t.rw), qAchse(0, 0, 1, Math.PI / 2))); t.x = kl(t.x, -5, 5); t.vx *= Math.exp(-dt); }
      else if (t.dw) t.q = qMul(qAchse(t.a[0], t.a[1], t.a[2], t.dw * dt), t.q);
      if (t.rauch && Math.random() < dt * 22 * t.rauch) { const p = ort(t.s, t.x, t.h); teil(p, 0, 1, 0, 0.3 * t.rauch, 1.3 * t.rauch, 0.8, 0.18, 0.16, 0.16, 0.5, 0, -1, 1); if (t.glut || t.rauch > 1) teil(p, zu(-1, 1), 1, zu(-1, 1), 0.45, 0.1, 0.25, 1, 0.45, 0.12, 0.9, 1, 0, 1); }
      if (t.kaese && t.alter > t.frei && Math.abs(t.s - T.s) < 3 && Math.abs(t.x - T.x) < 1.7 && T.h < 1.6 && spiel.zustand === "faehrt") { TR.splice(i, 1); kaeseDazu(); }
    }
    for (let i = FI.length - 1; i >= 0; i--) { const f = FI[i]; if (f.warte > 0) { f.warte -= dt; continue; } f.b += f.fps * dt; f.w += f.w * f.wachs * dt; f.p[0] += f.v[0] * dt; f.p[1] += f.v[1] * dt; f.p[2] += f.v[2] * dt; if (f.b >= f.ende) FI.splice(i, 1); }
    for (let i = 0; i < PN; i++) { const o = i * PB; if (PA[o + 7] <= 0) continue; const a = (PA[o + 6] += dt); if (a >= PA[o + 7]) { PA[o + 7] = 0; continue; } const b = Math.exp(-PA[o + 16] * dt); PA[o + 3] *= b; PA[o + 4] = PA[o + 4] * b - PA[o + 15] * dt; PA[o + 5] *= b; PA[o] += PA[o + 3] * dt; PA[o + 1] += PA[o + 4] * dt; PA[o + 2] += PA[o + 5] * dt; }
    for (let i = LICHTER.length - 1; i >= 0; i--) { LICHTER[i].t += dt; if (LICHTER[i].t > LICHTER[i].dauer) LICHTER.splice(i, 1); }
    for (const h of HAEUSER) if (h.zeit >= 0 && h.zeit < 6) h.zeit += dt;
  }

  // ---------------------------------------------------------------------------
  // 7  Kamera und Bild
  // ---------------------------------------------------------------------------
  // Je Welt: Himmel, Sonne (oder Mond, oder Glut), Umgebungslicht, Nebel, Farben
  const STIMMUNG = [
    { himmel: "h0", mitte: 0, seite: -0.32, hoch: 0.27, sonne: [3.7, 2.45, 1.35], oben: [0.5, 0.66, 1.0], unten: [0.3, 0.3, 0.36], zenit: [0.42, 0.56, 0.74], nebel: [0.0021, 0.34, 0, 0], nebelT: [1, 1, 1], nacht: 0, nass: 0.5, hell: 0.5, sicht: 520, dunkel: 1, rauch: [1, 0.95, 0.9], farbe: [1.03, 1, 0.95], tief: [0.012, 0.012, 0.03], grad: [0.35, 1.12, 0.42, 0.02], schein: 0.25 },
    { himmel: "h1", mitte: 0, seite: 0.1, hoch: 0.5, sonne: [1.5, 0.74, 0.4], oben: [0.3, 0.33, 0.6], unten: [0.66, 0.26, 0.12], zenit: [0.05, 0.05, 0.1], nebel: [0.0042, 0.3, 0, 0], nebelT: [1.15, 0.95, 0.9], nacht: 1, nass: 0.55, hell: 1.12, sicht: 360, dunkel: 1.08, rauch: [0.75, 0.5, 0.42], farbe: [1.04, 1, 0.98], tief: [0.02, 0.008, 0.025], grad: [0.4, 1.14, 0.55, 0.026], schein: 1.7 },
    { himmel: "h2", mitte: 0, seite: 0.5, hoch: 0.55, sonne: [0.6, 0.84, 1.15], oben: [0.2, 0.38, 0.5], unten: [0.14, 0.18, 0.28], zenit: [0.02, 0.06, 0.12], nebel: [0.0036, 0.05, 0, 0], nebelT: [1.05, 1.05, 1.1], nacht: 1, nass: 1, hell: 1.05, sicht: 360, dunkel: 1.1, rauch: [0.62, 0.76, 0.95], farbe: [0.98, 1, 1.04], tief: [0.008, 0.014, 0.04], grad: [0.4, 1.12, 0.5, 0.026], schein: 1.9 },
  ];
  STIMMUNG.forEach((m, w) => { let a = 0, n = 0; const [von, bis] = w === 1 ? [880, 1840] : WELTEN[w]; for (let s = von; s < Math.min(bis, RUNDE); s += 5) { a += BAHN.h[s]; n++; } m.mitte = a / n; const az = m.mitte + m.seite; m.richtung = norm([Math.sin(az) * Math.cos(m.hoch), Math.sin(m.hoch), Math.cos(az) * Math.cos(m.hoch)]); });

  const kam = { p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], x: 0, h: 0, phi: 2.7, rad: 8, fov: 1, sicht: 0, seite: 1, zit: 0 };
  const mP = M4(), mV = M4(), mVP = M4(), mSP = M4(), mSV = M4(), mS = M4();
  let heldM = matQ([0, 0, 0], [0, 0, 0, 1]);

  function kamera(dt) {
    const hoch = bild.h > bild.b, titel = spiel.zustand === "titel" || spiel.zustand === "laden"; let phi;
    if (titel) { kam.zit += dt * 0.16; phi = 2.75 + Math.sin(kam.zit * 1.3) * 0.62; } else phi = kam.phi * (1 - sm(0.5, 2.7, spiel.start));
    if (spiel.zustand === "aus") phi = kam.phi2 = (kam.phi2 || 0) + dt * 0.25; else kam.phi2 = 0;
    const b = kl(1 - Math.abs(phi) / 1.6); // 1 = Verfolgung, 0 = Blick auf den Laster
    const R = mi(hoch ? 7.6 : 6.6, hoch ? 8.4 : 7.5, b) + T.schub * 0.8, cs = T.s - Math.cos(phi) * R, xx = T.x * (b > 0.5 ? 0.78 : 0.9);
    kam.x += (xx - kam.x) * (1 - Math.exp(-dt * 9)); kam.h += (T.h - kam.h) * (1 - Math.exp(-dt * (T.luft ? 5 : 11)));
    let cx = kam.x + Math.sin(phi) * R * 0.92; const eng = spiel.welt === 0 && T.s > TUNNEL.von - 14 ? 5.3 : 40; cx = kl(cx, -eng, eng);
    const ch = mi(hoch ? 2.0 : 1.5, hoch ? 3.55 : 3.05, b) + kam.h * 0.82; const e = ort(cs, cx, ch), bo = Math.abs(cx) > 6 ? boden(spiel.welt, kl(cs, 0, LANG - 4), cx) + 0.8 : 0; if (ch < bo) e[1] += bo - ch;
    const zv = ort(T.s + (hoch ? 13 : 10), T.x * 0.62 + kam.x * 0.25, (hoch ? 0.6 : 1.15) + kam.h * 0.72), zl = ort(T.s + (titel ? 0.4 : 0), T.x, 1.25 + T.h); const zi = [mi(zl[0], zv[0], sm(0.4, 1, b)), mi(zl[1], zv[1], sm(0.4, 1, b)), mi(zl[2], zv[2], sm(0.4, 1, b))];
    const bb = spiel.beben * spiel.beben, t = spiel.echt * 34; const w = (k) => rausch(t * 0.9, k * 7.7);
    e[0] += w(1) * bb * 0.34; e[1] += w(2) * bb * 0.3; e[2] += w(3) * bb * 0.34;
    let v = norm([zi[0] - e[0], zi[1] - e[1] + (T.fed * 0.4), zi[2] - e[2]]); let r = norm(kreuz(v, [0, 1, 0])), u = kreuz(r, v);
    const ro = -T.vx * 0.0065 * b + w(4) * bb * 0.05 + rahmen(T.s, _r2).k * 3.2 * b, c = Math.cos(ro), s = Math.sin(ro); const r2 = [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s], u2 = [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s];
    kam.p = e; kam.r = r2; kam.u = u2; kam.v = v; kam.s = cs;
    const seite = bild.b / bild.h, tempo = sm(20, 48, T.v); let f = mi(0.98, 1.2, tempo) + T.schub * 0.16 + (T.luft && T.sprung !== "klein" ? 0.08 : 0); if (seite < 1.2) f = 2 * Math.atan((Math.tan(f / 2) * 1.02) / Math.max(0.6, Math.pow(seite, 0.5))); if (titel) f = hoch ? 1.15 : 0.82; else f = mi(0.9, f, b); kam.fov += (f - kam.fov) * (1 - Math.exp(-dt * 4)); kam.sicht = Math.tan(kam.fov / 2); kam.seite = seite;
    perspektive(mP, kam.fov, seite, 0.25, 900); sicht(mV, e, r2, u2, v); mul(mVP, mP, mV);
  }

  function heldLage() {
    const r = rahmen(T.s, _r2), p = ort(T.s, T.x, T.h + 0.02 + T.fed * 0.35); let q = qLage(r.h + T.gier, Math.atan(-r.g) + T.nick + T.fed * 0.12, T.roll);
    if (T.tot) q = qMul(q, qMul(qAchse(0, 0, 1, Math.min(T.tot * 2.6, 7.2)), qAchse(1, 0, 0, Math.min(T.tot * 1.1, 3))));
    if (T.tot) p[1] += 0.9; heldM = matQ(p, q); T.q = q; T.p = p;
    if (T.tot) { const d = qDreh(q, [0, -0.9, 0]); heldM[12] += d[0]; heldM[13] += d[1]; heldM[14] += d[2]; }
  }
  const amHeld = (x, y, z) => { const d = qDreh(T.q, [x, y, z]); return [heldM[12] + d[0], heldM[13] + d[1], heldM[14] + d[2]]; };

  function aufstellen(M) {
    for (const k in DINGE) DINGE[k].n = 0; const w = spiel.welt, s0 = kam.s - 10, s1 = kam.s + (bild.klein ? Math.min(M.sicht, 270) : M.sicht); const ruck = kam.phi > 1 && spiel.start < 2.4 ? 60 : 0;
    // Herumstehendes: fertige 16 Zahlen je Ding
    for (let k = Math.floor((s0 - ruck) / FACH); k <= Math.floor(s1 / FACH); k++) { const f = SACHEN[w].get(k); if (!f) continue; for (const e of f) { if (e.weg) continue; const t = DINGE[e.typ]; if (t.n < t.max) t.d.set(e.d, t.n++ * 16); } }
    for (const o of HI) {
      if (o.weg || weltBei(o.s) !== w && !(w === 0 && o.s < TUNNEL.bruch)) continue; const u = wo(o); if (u > 215 || u < -26) continue; const r = rahmen(o.os, _r2), h = r.h, st = Math.atan(-r.g), p = ort(o.os, o.ox, o.oh), t = o.typ;
      const F = (n, x, y, z, m, lag, f = [1, 1, 1], gl2 = 0, q2) => { const q = qLage(h, st), d = qDreh(q, [-x, y, z]); stell(n, p[0] + d[0], p[1] + d[1], p[2] + d[2], 1, q2 ? qMul(q, q2) : q, m[0], m[1], m[2], lag, f[0], f[1], f[2], gl2); };
      if (o.a.v) stell(t, p[0], p[1], p[2], 1, qLage(h + (t === "traktor" ? 0 : Math.PI), t === "traktor" ? st : -st, Math.sin(spiel.zeit * 9 + o.saat * 9) * 0.02), 1, 1, 1, -1, 1, 1, 1, 0);
      else if (t === "stand") stell(t, p[0], p[1], p[2], 1, qLage(h + (o.x > 0 ? 1 : o.x < 0 ? -1 : 0) * Math.PI / 2 + Math.PI * (o.x === 0 ? 1 : 0), 0), 1, 1, 1, -1, 1, 1, 1, 0);
      else if (t === "stein") { stell("stein", p[0], p[1] + 0.55, p[2], 2.1, qLage(o.dreh, 0), 1, 0.85, 0.95, w === 1 ? L.basalt : L.fels, 1, 1, 1, w === 1 ? 0.12 : 0); stell("stein", p[0] + 0.7, p[1] + 0.2, p[2] - 0.5, 0.9, qLage(o.dreh + 2, 0), 1, 0.8, 1, w === 1 ? L.basalt : L.fels, 1, 1, 1, 0); }
      else if (t === "roll") stell("stein", p[0], p[1] + 1.0, p[2], 2.3, qMul(qLage(h), qMul(qAchse(0, 0, 1, Math.max(0, u - 44) * 0.4 * (o.ox < o.x ? -1 : 1)), qAchse(1, 0, 0, -u * 0.3))), 1, 1, 1, w === 1 ? L.basalt : L.schnee, 1, 1, 1, w === 1 ? 0.35 : 0);
      else if (t === "meteor") { if (u > 34) { const q = ort(o.s, o.x, 0.09), g = 1.5 + Math.sin(spiel.zeit * 9) * 0.12 + sm(120, 34, u) * -0.1; if (u < 175) stell("ring", q[0], q[1], q[2], g, qLage(rahmen(o.s, _r2).h, st), 1, 1, 1, -1, 1, 1, 1, 0); if (u < 125) stell("stein", p[0], p[1] + 1, p[2], 2, qLage(u * 0.2, u * 0.1), 1, 1, 1, L.basalt, 1, 1, 1, 1.4); } else { stell("stein", p[0], p[1] + 0.6, p[2], 2.2, qLage(o.dreh, 0.4), 1, 0.9, 1, L.basalt, 1, 1, 1, 0.75 + Math.sin(spiel.zeit * 7) * 0.12); } }
      else if (t === "fass") { for (const [x, z, q] of [[-0.42, 0, 0], [0.42, 0.1, 1], [0, 0.55, 2]]) F("fass", x, 0, z, [1.25, 1.2, 1.25], -1, [1, 1, 1], 0, qAchse(0, 1, 0, q)); F("quader", 0, 1.28, 0.2, [0.5, 0.5, 0.06], L.schnee, [1, 0.62, 0.02], 0.25, qAchse(0, 0, 1, Math.PI / 4)); }
      else if (t === "kisten") { for (const [x, y, z, g, d] of [[-0.62, 0.5, 0, 1, 0.1], [0.55, 0.5, 0.1, 1, -0.2], [-0.05, 1.45, 0, 0.9, 0.35], [0.05, 0.45, -0.95, 0.85, 0.5]]) F("quader", x, y, z, [g, g, g], L.holz, [1, 0.92, 0.8], 0, qAchse(0, 1, 0, d)); }
      else if (t === "zaun" || t === "schranke") { const b = o.a.hw, n = t === "zaun" ? 3 : 7; for (let i = 0; i < n; i++) F("quader", mi(-b, b, i / (n - 1)), 0.65, 0, [0.15, 1.35, 0.15], L.holz, [0.9, 0.8, 0.7]); if (t === "zaun") for (const y of [0.45, 0.85, 1.2]) F("quader", 0, y, -0.1, [b * 2.1, 0.17, 0.06], L.holz, [1, 0.92, 0.82], 0, qAchse(0, 0, 1, (y - 0.8) * 0.06)); else for (let i = 0; i < 12; i++) { const x = mi(-b, b, (i + 0.5) / 12); for (const y of [0.75, 1.25]) F("quader", x, y, -0.1, [(b * 2) / 12, 0.26, 0.07], L.schnee, i % 2 ? [0.85, 0.06, 0.03] : [0.95, 0.95, 0.95]); } }
      else if (t === "schneemann") { F("stein", 0, 0.5, 0, [1.35, 1.2, 1.35], L.schnee); F("stein", 0, 1.25, 0, [0.95, 0.9, 0.95], L.schnee); F("stein", 0, 1.82, 0, [0.62, 0.62, 0.62], L.schnee); F("fass", 0, 2.02, 0, [0.75, 0.42, 0.75], L.basalt, [0.25, 0.25, 0.3]); F("quader", 0, 1.82, -0.42, [0.07, 0.07, 0.4], L.schnee, [1, 0.3, 0.02]); F("quader", 0, 1.53, 0, [0.72, 0.13, 0.72], L.schnee, [0.8, 0.04, 0.03]); }
      else if (t === "kaese") { const q = qMul(qLage(h + spiel.zeit * 2.4), qAchse(1, 0, 0, Math.PI / 2)); stell("kaese", p[0], p[1] + 1.05 + Math.sin(spiel.zeit * 4) * 0.12, p[2], 1.25, q, 1, 0.34, 1, -1, 1, 1, 1, 0.22); }
      else if (t === "rampe") stell("rampe", p[0], p[1], p[2], 1, qLage(h, st), 1, 1, 1, -1, 1, 1, 1, 0);
    }
    for (const t of TR) { const p = ort(t.s, t.x, t.h), a = sm(t.leben, t.leben - 0.4, t.alter); if (DINGE[t.typ].loch && t.typ === "tanne") p[1] -= 0.1; stell(t.typ, p[0], p[1], p[2], t.w * (a || 0.01), t.q, t.m[0], t.m[1], t.m[2], t.lag, t.f[0], t.f[1], t.f[2], t.glut * Math.exp(-t.alter * 0.8)); }
    for (const l of ladung) { const p = amHeld(l.x, l.y + l.hoch, l.z), q = qMul(T.q, qMul(qAchse(1, 0, 0, l.n - l.hoch * 0.3), qMul(qAchse(0, 0, 1, l.r + l.hoch * 0.25), qAchse(0, 1, 0, l.dreh)))); stell("kaese", p[0], p[1], p[2], l.w, q, 1, 0.32, 1, -1, 1, 1, 1, 0); }
    for (const k of knalle) if (k.p && !k.weg) stell("stein", k.p[0], k.p[1], k.p[2], 2.6, qLage(k.p[1] * 0.3, k.p[1] * 0.2), 1, 1, 1, L.basalt, 1, 1, 1, 1.5);
    if (w === 2 && zug.u < 260 && zug.u > -30) { for (let i = 0; i < 6; i++) { const x = zug.u * 0.62 - 26 + i * 16.7 - 20 * 0; const p = ort(ZUG.gleis, -x, 0.18), r = rahmen(ZUG.gleis, _r2); stell("wagen", p[0], p[1], p[2], 1, qLage(r.h, 0), 1, 1, 1, -1, 1, 1, 1, 0); } }
  }

  // --- Lawine und Filme in einen Puffer --------------------------------------
  const filmP = gl.createBuffer(), teilP = gl.createBuffer(), filmV = gl.createVertexArray(), teilV = gl.createVertexArray(), leerV = gl.createVertexArray(); const FD = new Float32Array(160 * 12), PD = new Float32Array(PN * 12);
  for (const [v, p, g] of [[filmV, filmP, FD.byteLength], [teilV, teilP, PD.byteLength]]) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferData(gl.ARRAY_BUFFER, g, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } }
  gl.bindVertexArray(null);
  for (let i = 0; i < 30; i++) lawine.wolken.push({ a: streu(i, 1), b: streu(i, 2), c: streu(i, 3), d: streu(i, 4) });
  function filmListe(M) {
    const z = []; const dazu = (p, w, b, d, art, deck, f) => { const t = (p[0] - kam.p[0]) * kam.v[0] + (p[1] - kam.p[1]) * kam.v[1] + (p[2] - kam.p[2]) * kam.v[2]; if (t > 0.5) z.push([t, p, w, b, d, art, deck * sm(art === 3 ? 6 : 2.5, art === 3 ? 16 : 10, t) * (art === 0 && b > 12 ? mi(0.8, 0.45, (b - 12) / 12) : 1), f]); };
    for (const f of FI) if (f.warte <= 0) dazu(f.p, f.w, f.b, f.d, f.art, f.deck, f.f);
    const lf = spiel.welt === 0 ? [1.32, 1.24, 1.16] : [0.5, 0.62, 0.82];
    if (lawine.an > 0.02) {
      const hinten = spiel.welt === 0 && T.s < 200; for (let i = 0; i < 30; i++) {
        const w = lawine.wolken[i], anim = spiel.zeit * 15 + w.d * 26; let s, x, g, hoehe = null, deck = lawine.an * 0.97;
        if (hinten) { s = T.s - 25 - w.a * 34 - T.s * 0.12; x = (w.b - 0.5) * 44; g = 9 + w.c * 9; } else { const l = (w.a * 72 + spiel.zeit * 6) % 72; s = T.s + lawine.vor - l + 12; const nah = i % 5 < 3; x = nah ? -10.2 - w.b * 5 : -17 - w.b * 36; g = nah ? 4.2 + w.c * 3.4 + l * 0.05 : 7 + w.c * 6 + w.b * 7; deck *= sm(0, 9, l) * sm(72, 58, l); if (nah) hoehe = 0.4 + w.d * 3.5; }
        const h = hoehe ?? boden(spiel.welt, kl(s, 1, LANG - 4), kl(x, -120, 100)); if (hinten) dazu(ort(s, x, Math.max(-6, Math.min(h, 14)) + g * 0.62), g, anim, 0, 3, deck, lf); else dazu(ort(s, x, h + g * 0.55), g, anim, 0, 3, deck, lf);
      }
    }
    if (lawine.wand) for (let i = 0; i < 26; i++) { const w = lawine.wolken[i], g = 9 + w.c * 7; dazu(ort(RUNDE + 8 + w.a * 26, (w.b - 0.5) * 52, g * 0.6 + w.d * 5), g, spiel.zeit * 15 + w.d * 26, 0, 3, 0.95, lf); }
    z.sort((a, b) => b[0] - a[0]); const n = Math.min(160, z.length); for (let i = 0; i < n; i++) { const [, p, w, b, d, art, deck, f] = z[i], o = i * 12; FD[o] = p[0]; FD[o + 1] = p[1]; FD[o + 2] = p[2]; FD[o + 3] = w; FD[o + 4] = b; FD[o + 5] = d; FD[o + 6] = art; FD[o + 7] = kl(deck); FD[o + 8] = f[0]; FD[o + 9] = f[1]; FD[o + 10] = f[2]; FD[o + 11] = 0; } void M;
    return n;
  }
  function teilListe(art) { let n = 0; for (let i = 0; i < PN; i++) { const o = i * PB, l = PA[o + 7]; if (l <= 0 || (PA[o + 14] > 0.5) !== (art === 1)) continue; const t = PA[o + 6] / l, q = n++ * 12, st = 0.035; PD[q] = PA[o]; PD[q + 1] = PA[o + 1]; PD[q + 2] = PA[o + 2]; PD[q + 3] = mi(PA[o + 8], PA[o + 9], art ? t : Math.sqrt(t)); PD[q + 4] = PA[o + 10]; PD[q + 5] = PA[o + 11]; PD[q + 6] = PA[o + 12]; PD[q + 7] = PA[o + 13] * (art ? 1 - t * t : Math.min(1, t * 9) * (1 - t)); PD[q + 8] = PA[o + 3] * st; PD[q + 9] = PA[o + 4] * st; PD[q + 10] = PA[o + 5] * st; PD[q + 11] = art; } return n; }
  function glanz(p, w, f, a) { if (glanz.n >= 60) return; const q = glanz.n++ * 12; glanz.d.set([p[0], p[1], p[2], w, f[0], f[1], f[2], a, 0, 0, 0, 1], q); }
  glanz.d = new Float32Array(60 * 12); glanz.n = 0;

  const U = (P, n, art, ...w) => { const u = P.u[n]; if (u !== undefined) gl["uniform" + art](u, ...w); };
  function lichtSetzen(P, M, innen) {
    U(P, "uAuge", "3fv", kam.p); U(P, "uSonne", "3fv", M.richtung); U(P, "uSonneF", "3fv", M.sonne); U(P, "uObenF", "3fv", M.oben); U(P, "uUntenF", "3fv", M.unten); U(P, "uNebel", "4fv", M.nebel); U(P, "uNebelT", "3fv", M.nebelT);
    U(P, "uNacht", "1f", M.nacht); U(P, "uNass", "1f", M.nass); U(P, "uZeit", "1f", spiel.zeit); U(P, "uInnen", "1f", innen); U(P, "uHell", "1f", M.hell); const la = Math.pow(0.5 + 0.5 * Math.cos(T.s * 0.7854), 3); U(P, "uLampe", "2f", la, 0); U(P, "uLampeF", "3f", 2.4, 1.6, 0.8);
    const lp = new Float32Array(16), lf = new Float32Array(12); LICHTER.forEach((l, i) => { const k = 1 - l.t / l.dauer, a = k * k; lp.set([l.p[0], l.p[1], l.p[2], l.r], i * 4); lf.set([l.f[0] * a, l.f[1] * a, l.f[2] * a], i * 3); }); U(P, "uLP", "4fv", lp); U(P, "uLF", "3fv", lf);
    const sp = amHeld(0, 0.95, 2.6), sr = qDreh(T.q, [0, -0.09, 1]); U(P, "uSW", "4f", sp[0], sp[1], sp[2], T.tot ? 0 : Math.max(M.nacht * M.schein, spiel.innen * 1.4)); U(P, "uSR", "3fv", norm(sr));
    U(P, "uS", "1i", 1); U(P, "uH", "1i", 2); U(P, "uT", "1i", 0); U(P, "uHeld", "1i", 3); U(P, "uSchatten", "1f", bild.ohneSchatten ? 0 : 1); U(P, "uHim", "4f", M.mitte, Math.PI, 1 / 3, M.dunkel); U(P, "uZenit", "3fv", M.zenit); U(P, "uRelief", "1f", 0.075);
    { const g = rahmen(T.s, _r2).h + T.gier; U(P, "uAO", "4f", heldM[12], heldM[14], Math.sin(g), Math.cos(g)); U(P, "uAOs", "1f", T.tot ? 0 : Math.exp(-T.h * 1.1)); }
    U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uZeitV", "1f", spiel.zeit);
  }
  function voll(P) { gl.bindVertexArray(leerV); gl.drawArrays(gl.TRIANGLES, 0, 3); bild.ruf++; void P; }
  const sichtbarS = (s0, s1, a, b) => s1 > a && s0 < b;

  function zeichnen() {
    const M = STIMMUNG[spiel.welt]; bild.ruf = 0; bild.dreiecke = 0; heldLage(); aufstellen(M); dingeHochladen();
    const zurueck = kam.v[0] * Math.sin(BAHN.h[Math.max(0, T.s | 0)]) + kam.v[2] * Math.cos(BAHN.h[Math.max(0, T.s | 0)]) < 0.3; const a = kam.s - (zurueck ? 220 : 30), b = kam.s + (zurueck ? 60 : bild.klein ? Math.min(M.sicht, 420) : M.sicht);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEX.schichten);
    // Schatten um den Laster
    if (!bild.ohneSchatten) {
      const mitte = ort(T.s + 9, T.x * 0.5, 0), l = M.richtung, e = [mitte[0] + l[0] * 60, mitte[1] + l[1] * 60, mitte[2] + l[2] * 60], v = [-l[0], -l[1], -l[2]], r = norm(kreuz(v, [0, 1, 0])), u = kreuz(r, v); parallel(mSP, 22, 22, 5, 130); sicht(mSV, e, r, u, v); mul(mS, mSP, mSV);
      gl.bindFramebuffer(gl.FRAMEBUFFER, schattenF); gl.viewport(0, 0, SG, SG); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      for (const [n, loch] of [["sInst", false], ["sLoch", true]]) { const P = fertig(PROG[n]); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mS); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uT", "1i", 0); dingeZeichnen(true, loch); }
      const P = fertig(PROG.sHeld); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mS); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uM", "Matrix4fv", false, heldM); U(P, "uRad", "1f", T.rad); U(P, "uLenk", "1f", T.lenk); gl.bindVertexArray(MODELLE.laster.vao); gl.drawElements(gl.TRIANGLES, MODELLE.laster.zahl, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, ziel.szene.f); gl.viewport(0, 0, bild.b, bild.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, schattenT); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, TEX[M.himmel]); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, TEX.laster);
    let P = fertig(PROG.held); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); U(P, "uM", "Matrix4fv", false, heldM); U(P, "uRad", "1f", T.rad); U(P, "uLenk", "1f", T.lenk); gl.bindVertexArray(MODELLE.laster.vao); gl.drawElements(gl.TRIANGLES, MODELLE.laster.zahl, gl.UNSIGNED_INT, 0); bild.ruf++;
    P = fertig(PROG.inst); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); dingeZeichnen(false, false);
    // Häuser, Turm, Tunnel
    P = fertig(PROG.scherbe); gl.useProgram(P.p); lichtSetzen(P, M, 0);
    for (const h of HAEUSER) { if (h.w !== spiel.welt || !sichtbarS(h.s - 8, h.s + 8, a, b) || h.zeit > 4.5) continue; U(P, "uM", "Matrix4fv", false, h.M); if (h.zeit >= 0) { const q = ort(h.s, h.x - Math.sign(h.x) * 1.5, 1.5); U(P, "uBruch", "4f", q[0], q[1], q[2], h.kraft); U(P, "uFront", "4f", 0, 1, h.zeit, 2); } else U(P, "uFront", "4f", 0, 1, 0, 0); gl.bindVertexArray(h.netz.vao); gl.drawElements(gl.TRIANGLES, h.netz.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    if (spiel.welt === 1 && turm.kaputt < 4 && sichtbarS(turm.s - 8, turm.s + 8, a, b)) { const r = rahmen(turm.s, {}), q0 = qLage(r.h - Math.PI / 2 * -1), fuss = ort(turm.s, turm.x, 0); const q = qMul(qAchse(r.fx, 0, r.fz, -turm.um), q0), dr = ort(turm.s, turm.x - 3.1, 0), v = qDreh(qAchse(r.fx, 0, r.fz, -turm.um), [fuss[0] - dr[0], 0, fuss[2] - dr[2]]); U(P, "uM", "Matrix4fv", false, matQ([dr[0] + v[0], dr[1] + v[1] - 0.2, dr[2] + v[2]], q)); if (turm.kaputt >= 0) { const m = ort(turm.s, 2, -3); U(P, "uBruch", "4f", m[0], m[1], m[2], 8); U(P, "uFront", "4f", 0, 0.7, turm.kaputt, 2); } else U(P, "uFront", "4f", 0, 1, 0, 0); gl.bindVertexArray(turmN.vao); gl.drawElements(gl.TRIANGLES, turmN.zahl, gl.UNSIGNED_INT, 0); }
    if (spiel.welt === 0 && b > TUNNEL.von || (spiel.welt === 1 && spiel.bruch >= 0 && spiel.bruch < 3.2)) { U(P, "uInnen", "1f", spiel.welt === 0 ? 1 : Math.exp(-spiel.bruch * 5)); U(P, "uM", "Matrix4fv", false, EINS); const m = ort(T.s, 0, 2); U(P, "uBruch", "4f", m[0], m[1], m[2], 9); U(P, "uFront", "4f", TUNNEL.bruch - 4 + Math.max(0, spiel.bruch) * 190, 190, 0, spiel.bruch >= 0 ? 1 : 0); gl.bindVertexArray(tunnelNetz.vao); gl.drawElements(gl.TRIANGLES, tunnelNetz.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    // Gelände und Strasse
    P = fertig(PROG.fest); gl.useProgram(P.p); lichtSetzen(P, M, 0); for (const t of GEL[spiel.welt].teile) if (sichtbarS(t.s0, t.s1, a, b)) { gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES, t.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; bild.dreiecke += t.zahl / 3; }
    if (spiel.welt === 0 && b > TUNNEL.von) { U(P, "uInnen", "1f", 1); gl.bindVertexArray(tunnelBoden.vao); gl.drawElements(gl.TRIANGLES, tunnelBoden.zahl, gl.UNSIGNED_INT, 0); }
    P = fertig(PROG.loch); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); dingeZeichnen(false, true);
    // Himmel dahinter
    P = fertig(PROG.himmel); gl.useProgram(P.p); gl.depthMask(false); U(P, "uH", "1i", 2); U(P, "uHim", "4f", M.mitte, Math.PI, 1 / 3, M.dunkel); U(P, "uZenit", "3fv", M.zenit); U(P, "uR", "3fv", kam.r); U(P, "uO", "3fv", kam.u); U(P, "uV", "3fv", kam.v); U(P, "uFeld", "2f", kam.sicht * kam.seite, kam.sicht); U(P, "uInnen", "1f", 0); U(P, "uBlitz", "1f", 0); voll(P);
    // Rauch, Staub, Feuer, Funken
    gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.7);
    const nf = filmListe(M); if (nf) { P = fertig(PROG.film); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uRe", "3fv", kam.r); U(P, "uOb", "3fv", kam.u); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, TEX.feuer); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, TEX.rest); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, TEX.lawine); U(P, "uA", "1i", 4); U(P, "uB", "1i", 5); U(P, "uC", "1i", 6); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (spiel.welt === 0) gl.blendColor(0, 0, 0, 0.35); gl.bindVertexArray(filmV); gl.bindBuffer(gl.ARRAY_BUFFER, filmP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, FD, 0, nf * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nf); bild.ruf++; }
    P = fertig(PROG.teil); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uRe", "3fv", kam.r); U(P, "uOb", "3fv", kam.u); U(P, "uAuge", "3fv", kam.p); U(P, "uTon", "3fv", M.rauch.map((v) => v * (1 - spiel.innen * 0.7))); gl.bindVertexArray(teilV); gl.bindBuffer(gl.ARRAY_BUFFER, teilP);
    let n = teilListe(0); if (n) { gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PD, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    n = teilListe(1); glanz.n = 0; if (!T.tot) { const stark = M.nacht || spiel.innen; for (const x of [-0.83, 0.83]) glanz(amHeld(x, 0.8, -2.86), stark ? 0.2 : 0.13, [1, 0.08, 0.03], stark ? 0.9 : 0.5); if (stark || kam.phi > 1) for (const x of [-0.72, 0.72]) { const p = amHeld(x, 1.05, 2.55), d = (kam.p[0] - p[0]) * qDreh(T.q, [0, 0, 1])[0] + (kam.p[2] - p[2]) * qDreh(T.q, [0, 0, 1])[2]; if (d > 0) glanz(p, 0.42, [1, 0.85, 0.55], stark ? 0.7 : 0.4); } }
    for (const o of HI) if (o.a.v && !o.weg && weltBei(o.s) === spiel.welt && o.typ !== "traktor") { const u = o.os - T.s; if (u > 0 && u < 210) for (const x of [-1, 1]) glanz(ort(o.os - o.a.hl + 0.1, o.ox + x * o.a.hw * 0.62, 0.95), M.nacht ? 0.8 : 0.42, [1, 0.88, 0.62], 0.85); }
    if (M.nacht) imUmkreis(spiel.welt, kam.s + 2, kam.s + 170, (e) => { if (e.typ === "licht") glanz([e.d[0], e.d[1], e.d[2]], 1.5, e.f, 0.4); });
    PD.set(glanz.d.subarray(0, Math.min(glanz.n, PN - n) * 12), n * 12); n += Math.min(glanz.n, PN - n);
    if (n) { gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PD, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // Glätten, Leuchten, Endbild
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ziel.szene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ziel.flach.f); gl.blitFramebuffer(0, 0, bild.b, bild.h, 0, 0, bild.b, bild.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    const gang = (prog, quelle, nach, ex, ey) => { const Q = fertig(PROG[prog]); gl.useProgram(Q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, ziel[nach].f); gl.viewport(0, 0, ziel[nach].b, ziel[nach].h); gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, ziel[quelle].t); U(Q, "uQ", "1i", 7); U(Q, "uE", "2f", ex, ey); voll(Q); };
    gang("helles", "flach", "h1", 1 / bild.b, 1 / bild.h); gang("weich", "h1", "h1b", 1 / ziel.h1.b, 0); gang("weich", "h1b", "h1", 0, 1 / ziel.h1.h); gang("weich", "h1", "h2", 1.6 / ziel.h1.b, 0); gang("weich", "h2", "h2b", 1 / ziel.h2.b, 1 / ziel.h2.h); gang("weich", "h2b", "h2", 1.6 / ziel.h2.b, -1.6 / ziel.h2.h);
    P = fertig(PROG.ende); gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, flaeche.width, flaeche.height); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, ziel.flach.t); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, ziel.h1.t); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, ziel.h2.t); U(P, "uQ", "1i", 7); U(P, "uB1", "1i", 8); U(P, "uB2", "1i", 9);
    const titel = spiel.zustand === "titel", sog = titel ? 0.02 : sm(20, 46, T.v) * 0.075 + T.schub * 0.075 + spiel.beben * 0.03; U(P, "uSog", "4f", sog, 0.5, 0.52, 0.0012 + spiel.beben * 0.0035 + T.schub * 0.0012); const bl = Math.min(1, spiel.blitz); U(P, "uBlende", "4f", ...spiel.blitzF, bl); const dunkel = spiel.innen * 0.1; U(P, "uFarbe", "3f", M.farbe[0] + spiel.rot * 0.06, M.farbe[1] - spiel.rot * 0.2, M.farbe[2] - spiel.rot * 0.22); U(P, "uTief", "3fv", M.tief); U(P, "uGrad", "4f", M.grad[0], M.grad[1], M.grad[2] + dunkel, M.grad[3]); U(P, "uZeit", "1f", spiel.zeit); voll(P);
    for (let i = 0; i < 10; i++) { gl.activeTexture(gl.TEXTURE0 + i); if (i !== 0) gl.bindTexture(gl.TEXTURE_2D, null); }
  }
  const EINS = matQ([0, 0, 0], [0, 0, 0, 1]); let tunnelBoden;

  // Grösse und Auflösung: so scharf, wie es das Gerät flüssig schafft
  const guete = { stufe: kl(parseFloat(frage.get("q")) || 1, 0.35, 1.5), fest: frage.has("q"), ms: 16, n: 0, uhr: 0, runter: 0, hoch: 1 };
  function groesse(zwingen) {
    const b = Math.max(1, innerWidth), h = Math.max(1, innerHeight), dpr = Math.min(devicePixelRatio || 1, 2.5); const hoechst = (bild.klein ? 1.15e6 : 2.1e6) * guete.stufe * guete.stufe; const f = Math.min(dpr, Math.sqrt(hoechst / (b * h))); const x = Math.round(b * f), y = Math.round(h * f);
    if (!zwingen && x === flaeche.width && y === flaeche.height) return; flaeche.width = x; flaeche.height = y; bild.stufe = guete.stufe; ziele(x, y);
  }
  function gueteMessen(ms) {
    if (guete.fest || ms > 250) return; guete.ms += (ms - guete.ms) * 0.06; guete.uhr += ms; if (guete.uhr < 1300) return;
    if (guete.ms > 21.5 && guete.stufe > 0.45) { guete.stufe = Math.max(0.45, guete.stufe - (guete.ms > 32 ? 0.22 : 0.11)); guete.runter++; if (guete.stufe < 0.62) bild.ohneSchatten = guete.ms > 30; guete.uhr = 0; guete.ms = 17; groesse(true); }
    else if (guete.ms < 17.6 && guete.stufe < 0.95 && guete.uhr > 9000 && guete.runter < 3) { guete.stufe += 0.08; guete.uhr = 0; groesse(true); }
  }

  // ---------------------------------------------------------------------------
  // 8  Klang
  // ---------------------------------------------------------------------------
  const ton = (() => {
    const DATEI = ["k-explosion", "k-explosion2", "k-holz", "k-lawine", "k-motor", "k-bruch", "k-blech", "k-stein", "k-schnee", "k-landung", "k-horn", "k-turm", "k-vulkan", "k-vorbei", "k-reifen", "k-donner", "k-kaese", "k-spannung", "k-meteor", "musik1", "musik2"];
    const puffer = {}; let ac = null, aus = null, bMusik, fMusik, bFx, bMotor, motor, motorG, lawG, windG, windF, verz, laeuft = null, stumm = false; const letzte = {}; let fertigLaden = null;
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    function laden() { return (fertigLaden = fertigLaden || Promise.all(DATEI.map(async (n) => { try { const r = await fetch(ORT + n + ".mp3"); const a = await r.arrayBuffer(); const o = new Off(1, 1, 44100); puffer[n] = await new Promise((ja, nein) => { const p = o.decodeAudioData(a, ja, nein); if (p && p.catch) p.catch(nein); }); } catch (e) { console.warn("Klang fehlt:", n, e); } }))); }
    const G = (v, nach) => { const g = ac.createGain(); g.gain.value = v; if (nach) g.connect(nach); return g; };
    function start() {
      if (ac) { ac.resume?.().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC({ latencyHint: "interactive" }); ac.resume?.().catch(() => {});
      const ko = ac.createDynamicsCompressor(); ko.threshold.value = -15; ko.knee.value = 14; ko.ratio.value = 7; ko.attack.value = 0.004; ko.release.value = 0.17; aus = G(0.95, ac.destination); ko.connect(aus);
      fMusik = ac.createBiquadFilter(); fMusik.type = "lowpass"; fMusik.frequency.value = 20000; bMusik = G(0.62, ko); fMusik.connect(bMusik); bFx = G(0.95, ko); bMotor = G(1, ko);
      // Bass: Verzerrer legt Obertöne dazu, damit man ihn auch am Handy hört
      verz = ac.createWaveShaper(); const k = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * 2.6; k[i] = Math.tanh(x) * 0.9 + Math.tanh(x * x * x * 0.5) * 0.1; } verz.curve = k; verz.connect(G(0.8, ko));
      // Fahrtwind aus Rauschen
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); let l = 0; for (let i = 0; i < nd.length; i++) { l = l * 0.96 + (Math.random() * 2 - 1) * 0.16; nd[i] = l; } const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; windF = ac.createBiquadFilter(); windF.type = "bandpass"; windF.frequency.value = 500; windF.Q.value = 0.5; windG = G(0, ko); ns.connect(windF); windF.connect(windG); ns.start();
      laden().then(() => { schleifen(); if (soll !== null) musik(soll); });
    }
    let soll = null;
    function schleife(n, g) { if (!puffer[n]) return null; const s = ac.createBufferSource(); s.buffer = puffer[n]; s.loop = true; s.loopStart = 0.06; s.loopEnd = puffer[n].duration - 0.06; s.connect(g); s.start(0, 0.06); return s; }
    function schleifen() { if (motor) return; motorG = G(0, bMotor); motor = schleife("k-motor", motorG); lawG = G(0, bFx); schleife("k-lawine", lawG); }
    function musik(w) {
      soll = w; if (!ac) return; const n = w === 1 ? "musik2" : "musik1"; if (!puffer[n]) return; const t = ac.currentTime; if (laeuft) { const a = laeuft; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, w === 1 ? 0.02 : 0.25); a.s.stop(t + 1.5); }
      const g = G(0, fMusik), s = ac.createBufferSource(); s.buffer = puffer[n]; s.loop = true; s.loopEnd = puffer[n].duration - 0.05; s.connect(g); s.playbackRate.value = w === 2 ? 1.06 : 1; g.gain.setTargetAtTime(1, t, w === 1 ? 0.005 : 0.12); s.start(t, w === 2 ? 12 : 0); laeuft = { s, g, rate: w === 2 ? 1.06 : 1 };
    }
    function spiel_(n, laut = 1, rate = 1, x = 0, dauer = 0) {
      if (!ac || !puffer[n] || ac.state !== "running") return; const t = ac.currentTime; if (letzte[n] && t - letzte[n] < 0.045) return; letzte[n] = t; const s = ac.createBufferSource(); s.buffer = puffer[n]; s.playbackRate.value = rate * (spiel.tempo < 0.8 ? mi(0.72, 1, spiel.tempo) : 1); const g = G(laut, null); s.connect(g);
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = kl((x - T.x) / 14, -0.8, 0.8); g.connect(p); p.connect(bFx); } else g.connect(bFx); s.start(t); if (dauer) { g.gain.setTargetAtTime(0, t + dauer * 0.6, dauer * 0.2); s.stop(t + dauer * 1.6); }
    }
    function bass(st) {
      if (!ac || ac.state !== "running") return; const t = ac.currentTime; if (letzte.bass && t - letzte.bass < 0.09) return; letzte.bass = t; const o = ac.createOscillator(), g = G(0, verz), d = 0.55 + st * 0.55; o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); o.frequency.exponentialRampToValueAtTime(27, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.min(1.5, 0.6 + st * 0.7), t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.05);
      // Musik weicht dem Schlag kurz aus
      const m = bMusik.gain; m.cancelScheduledValues(t); m.setTargetAtTime(0.62 * mi(0.65, 0.22, kl(st)), t, 0.012); m.setTargetAtTime(0.62, t + 0.16 + st * 0.14, 0.22);
    }
    return {
      laden, start, musik, bass, spiel: spiel_, get da() { return !!ac; }, anhalten() { ac?.suspend?.().catch(() => {}); }, weiter() { ac?.resume?.().catch(() => {}); },
      explosion(g, fern, x, feuer) { const l = kl(1.15 - fern / 130, 0.15, 1); spiel_(Math.random() < 0.5 ? "k-explosion" : "k-explosion2", (feuer ? 0.7 + g * 0.05 : 0.4) * l, zu(0.85, 1.15) * (g < 4 ? 1.15 : 0.95), x); bass(kl(0.35 + g * 0.12, 0, 1.2) * l); },
      dumpf(an) { if (!ac) return; fMusik.frequency.cancelScheduledValues(ac.currentTime); fMusik.frequency.setTargetAtTime(an ? 420 : 20000, ac.currentTime, an ? 0.4 : 0.03); },
      aus() { if (!ac) return; if (laeuft) { laeuft.s.playbackRate.setTargetAtTime(0.35, ac.currentTime, 0.7); laeuft.g.gain.setTargetAtTime(0.25, ac.currentTime, 0.9); } },
      stumm(an) { stumm = an; if (aus) aus.gain.setTargetAtTime(an ? 0 : 0.95, ac.currentTime, 0.02); }, get istStumm() { return stumm; }, get knoten() { return { ac, aus }; },
      takt() { if (!ac || !motor) return; const t = ac.currentTime, an = spiel.zustand === "faehrt" ? 1 : 0; motor.playbackRate.setTargetAtTime((0.62 + T.v / 46 + (T.luft ? 0.35 : 0) + T.schub * 0.2) * mi(0.6, 1, spiel.tempo), t, 0.06); motorG.gain.setTargetAtTime(an * (0.34 + T.schub * 0.15), t, 0.1); lawG.gain.setTargetAtTime(spiel.zustand === "faehrt" || spiel.zustand === "titel" ? Math.max(lawine.an * (T.s < 200 ? 0.75 : 0.9), lawine.wand) : 0, t, 0.2); windG.gain.setTargetAtTime(an * sm(15, 50, T.v) * (T.luft ? 0.5 : 0.22), t, 0.08); windF.frequency.setTargetAtTime(350 + T.v * 16, t, 0.1); if (laeuft && spiel.zustand === "faehrt") laeuft.s.playbackRate.setTargetAtTime(laeuft.rate * mi(0.72, 1, sm(0.3, 0.9, spiel.tempo)), t, 0.05); },
    };
  })();

  // ---------------------------------------------------------------------------
  // 9  Bedienung und Ablauf
  // ---------------------------------------------------------------------------
  const taste = { l: false, r: false }, finger = new Map(); let gedrueckt = false;
  const lenkung = () => { let l = taste.l, r = taste.r; let zuletzt = 0; for (const v of finger.values()) zuletzt = v; if (zuletzt < 0) { l = true; r = false; } else if (zuletzt > 0) { r = true; l = false; } return (r ? 1 : 0) - (l ? 1 : 0); };
  addEventListener("keydown", (e) => { if (["ArrowLeft", "a", "A"].includes(e.key)) taste.l = true; else if (["ArrowRight", "d", "D"].includes(e.key)) taste.r = true; else if ([" ", "Enter"].includes(e.key)) { if (!e.repeat) losOderNochmal(); } else if (e.key === "m" || e.key === "M") tonKnopf(); else return; e.preventDefault(); });
  addEventListener("keyup", (e) => { if (["ArrowLeft", "a", "A"].includes(e.key)) taste.l = false; if (["ArrowRight", "d", "D"].includes(e.key)) taste.r = false; });
  addEventListener("pointerdown", (e) => { if (e.target.closest?.("button, a")) return; e.preventDefault(); if (spiel.zustand !== "faehrt") { gedrueckt = true; return; } finger.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); }, { passive: false });
  addEventListener("pointermove", (e) => { if (finger.has(e.pointerId)) finger.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); });
  // Losfahren erst beim Loslassen: Nur das gilt auf iPhone und iPad als Berührung,
  // die Ton erlaubt.
  addEventListener("pointerup", (e) => { finger.delete(e.pointerId); if (gedrueckt && spiel.zustand !== "faehrt") losOderNochmal(); gedrueckt = false; if (ton.da && spiel.zustand === "faehrt") ton.weiter(); });
  addEventListener("pointercancel", (e) => { finger.delete(e.pointerId); gedrueckt = false; });
  for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) document.addEventListener(t, (e) => { if (!e.target.closest?.("button, a")) e.preventDefault(); }, { passive: false });
  addEventListener("blur", () => { taste.l = taste.r = false; finger.clear(); });
  const tonKnopf = () => { ton.stumm(!ton.istStumm); $("ton").classList.toggle("aus", ton.istStumm); $("ton").setAttribute("aria-pressed", String(ton.istStumm)); };
  $("ton").addEventListener("click", tonKnopf);

  // Anzeigen
  let hPunkte = -1; const kaeseE = $("kaese"); for (let i = 0; i < 12; i++) kaeseE.appendChild(document.createElement("i"));
  const zahl = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  function hud() { [...kaeseE.children].forEach((e, i) => e.classList.toggle("weg", i >= spiel.kaese)); $("mal").textContent = "×" + spiel.mal; $("mal").classList.toggle("an", spiel.mal > 1); }
  function schwebe(wort, p) { const e = document.createElement("div"); e.className = "schwebe"; e.innerHTML = `<b>+${zahl(p)}</b> ${wort}`; const k = $("schweben"); k.prepend(e); while (k.children.length > 3) k.lastChild.remove(); setTimeout(() => e.remove(), 1500); }
  let ansageUhr = 0; function ansage(t) { const e = $("ansage"); e.textContent = t; e.classList.remove("an"); void e.offsetWidth; e.classList.add("an"); clearTimeout(ansageUhr); ansageUhr = setTimeout(() => e.classList.remove("an"), 2300); }

  function auf0(s) { Object.assign(T, { s, x: 0, h: 0, v: 20, vx: 0, vh: 0, luft: false, gier: 0, roll: 0, nick: 0, fed: 0, fedV: 0, schub: 0, schutz: 0, kratzt: 0, tot: 0, dreh: 0 }); kam.x = 0; kam.h = 0; spiel.kaese = 12; laden(); rundeStellen(); TR.length = 0; FI.length = 0; PA.fill(0); LICHTER.length = 0; }
  function titel() { spiel.zustand = "titel"; spiel.runde = 0; spiel.welt = 0; document.body.dataset.welt = "0"; auf0(30); spiel.auto = true; lawine.an = 1; }
  function losOderNochmal() { if (spiel.zustand === "titel" || (spiel.zustand === "fertig" && spiel.echt - spiel.echtAus > 2.6)) los(); else if (spiel.zustand === "pause") weiter(); }
  function los() {
    ton.start(); const erst = spiel.zustand === "titel"; Object.assign(spiel, { zustand: "faehrt", welt: 0, runde: 0, start: erst ? 0 : 1.2, punkte: 0, mal: 1, kette: 0, kaputt: 0, meter: 0, tempo: 1, lupe: 0, blitz: erst ? 0.4 : 1, blitzF: [1, 1, 1], beben: 0.5, innen: 0, rot: 0, auto: frage.has("auto"), spannung: false }); document.body.dataset.welt = "0"; document.body.className = "faehrt"; auf0(4); kam.phi = 2.7; lawine.an = 1; hPunkte = -1; hud(); finger.clear(); ton.musik(0); ton.dumpf(false);
    ton.spiel("k-horn", 0.6, 1); ton.bass(0.8); setTimeout(() => { if (spiel.zustand === "faehrt") ansage("Bremse kaputt!"); }, erst ? 1500 : 500);
  }
  function ergebnis(r, rekord) { if (spiel.zustand !== "aus") return; spiel.zustand = "fertig"; document.body.className = "fertig"; $("ergPunkte").textContent = zahl(r); $("ergRekord").textContent = rekord ? "Neue Bestmarke" : "Bestmarke " + zahl(spiel.best); $("ergMeter").textContent = zahl(spiel.meter) + " m"; $("ergKaputt").textContent = zahl(spiel.kaputt); }
  function pause() { if (spiel.zustand !== "faehrt") return; spiel.zustand = "pause"; document.body.classList.add("pause"); ton.anhalten(); }
  function weiter() { spiel.zustand = "faehrt"; document.body.classList.remove("pause"); ton.start(); ton.weiter(); letzte = 0; }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); ton.anhalten(); } else if (spiel.zustand !== "pause") ton.weiter(); });
  $("nochmal").addEventListener("click", () => { if (spiel.zustand === "fertig") los(); });

  function schrittWelt(dtEcht) {
    spiel.echt += dtEcht; if (spiel.lupe > 0) spiel.lupe -= dtEcht; const st = spiel.lupe > 0 ? spiel.lupeT : 1; spiel.tempo += (st - spiel.tempo) * (1 - Math.exp(-dtEcht * (st < spiel.tempo ? 22 : 5))); const dt = dtEcht * (spiel.zustand === "titel" ? 0.62 : spiel.tempo); spiel.zeit += dt;
    if (spiel.zustand === "faehrt") spiel.start += dtEcht;
    spiel.beben = Math.max(0, spiel.beben - dtEcht * (spiel.beben > 0.8 ? 1.9 : 1.35)); spiel.blitz = Math.max(0, spiel.blitz - dtEcht * (spiel.blitz > 0.9 ? 2.6 : 3.4)); spiel.rot = Math.max(0, spiel.rot - dtEcht * 2.6); const inn = spiel.welt === 0 ? sm(TUNNEL.von - 3, TUNNEL.von + 8, T.s) : spiel.bruch >= 0 ? Math.exp(-spiel.bruch * 5) * (spiel.welt === 1 ? 1 : 0) : 0; spiel.innen = inn;
    if (spiel.ketteZeit > 0 && spiel.zustand === "faehrt") { spiel.ketteZeit -= dt; if (spiel.ketteZeit <= 0) { spiel.kette = 0; spiel.mal = 1; hud(); } }
    if (spiel.zustand !== "laden" && spiel.zustand !== "fertig" || T.tot) { const l = spiel.zustand === "aus" || spiel.zustand === "fertig" ? 0 : spiel.auto || spiel.zustand === "titel" ? selbst() : lenkung(); const n = dt > 0.02 ? 2 : 1; for (let i = 0; i < n; i++) fahren(dt / n, l); }
    if (spiel.zustand === "titel" && T.s > 104) { auf0(24); spiel.blitz = 0.9; spiel.blitzF = [1, 1, 1]; }
    fahrspur(dt); bewegen(dt); if (spiel.zustand === "faehrt") spiel.punkte += T.v * dt * 0.5; kamera(dtEcht); ton.takt();
    const p = Math.round(spiel.punkte); if (p !== hPunkte) { hPunkte = p; $("punkte").textContent = zahl(p); $("tempo").textContent = Math.round(T.v * 4.05); }
  }
  let letzte = 0;
  function bildlauf(jetzt) {
    requestAnimationFrame(bildlauf); if (spiel.zustand === "laden" || spiel.zustand === "pause") { letzte = 0; return; } const ms = letzte ? jetzt - letzte : 16; letzte = jetzt; if (letzte) gueteMessen(ms);
    schrittWelt(Math.min(0.05, ms / 1000)); zeichnen();
  }
  addEventListener("resize", () => { if (spiel.zustand !== "laden") groesse(); });
  flaeche.addEventListener("webglcontextlost", (e) => { e.preventDefault(); location.reload(); });

  (async () => {
    try { spiel.best = parseInt(localStorage.getItem("ohneBremsen.best"), 10) || 0; } catch { /* privat */ }
    const klang = ton.laden();
    await Promise.all([ladeSchichten(), ladeModelle(), ladeTextur("laster", "laster", { klein: 0.5 }), ladeTextur("h0", "himmel1", { um: true, spiegel: true, klein: 0.75 }), ladeTextur("h1", "himmel2", { um: true, spiegel: true, klein: 0.75 }), ladeTextur("h2", "himmel3", { um: true, spiegel: true, klein: 0.75 }), ladeTextur("feuer", "fx-feuer", { stufen: false, klein: 0.75 }), ladeTextur("rest", "fx-rest", { stufen: false }), ladeTextur("lawine", "fx-lawine", { stufen: false, klein: 0.75 })]);
    $("laden").textContent = "Berge auftürmen …"; await new Promise((r) => setTimeout(r, 20));
    dingeBauen(); weltBauen(); { const N = new Netz(); fahrbahn(N, 0, TUNNEL.von, TUNNEL.bis); tunnelBoden = N.fertig(); } for (const k in PROG) fertig(PROG[k]);
    groesse(true); titel(); schrittWelt(0.016); zeichnen(); document.body.className = "titel"; if (spiel.best) $("best").textContent = "Bestmarke " + zahl(spiel.best); void klang; requestAnimationFrame(bildlauf);
  })().catch((e) => { console.error(e); $("laden").textContent = "Das Laden hat nicht geklappt – bitte die Seite neu öffnen."; });

  // Griff für die Prüfung (scripts): nur, wenn die Adresse ihn verlangt
  if (frage.has("pruefen")) window.OhneBremsen = { T, spiel, kam, bild, guete, HI: () => HI, schrittWelt, zeichnen, setzen(s, w) { T.s = s; if (w !== undefined) { spiel.welt = w; document.body.dataset.welt = String(w); } }, halt() { spiel.zustand = "pause"; }, weiter, los, ton, TR, FI, DINGE };
})();
