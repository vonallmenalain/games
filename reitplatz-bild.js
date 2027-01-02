/* =====================================================================
   Reitplatzferien – die Papierwelt (WebGL)

   Alles, was man sieht, liegt auf EINER Zeichenfläche:
     1. Schatten   – alle stehenden Figuren als Schattenriss in ein kleines
                     Bild (überlappende Teile werden so nicht doppelt dunkel)
     2. Boden      – ein einziges Rechteck; der Schattierer schneidet aus
                     zwei kleinen Abstandskarten (reitplatz-land.js) die
                     Papierlagen: Wiese in drei Stufen, Wald, Weg, Sand,
                     Wasser als Loch, am Rand die Buchseiten
     3. Figuren    – Bilder aus den Bogen, alle in einem Schwung
     4. Licht      – nachts und im Glimmerwald ein kleines Lichtbild,
                     das über alles gelegt wird
     5. Glanz      – Funken, Regen, Glitzer

   Haare: Grau im Bild heisst «Haarfarbe», Türkis heisst «Strähne». Der
   Schattierer färbt beides ein – darum genügt jeder Kopf einmal.
   ===================================================================== */

(function () {
  "use strict";

  const R = (window.Reitplatz = window.Reitplatz || {});
  const ORDNER = "bilder/reitplatzferien/";
  // Nummer der Bilder und Töne: erhöhen, wenn sich eine Datei unter ihrem alten
  // Namen ändert. Dann lädt jedes Gerät alle neu (32 MB) – besser also, das Neue
  // bekommt einen neuen Namen.
  const STAND = "?v=2";
  const KARTE = window.ReitplatzAtlas;

  /* ---------------------------------------------------------------- *
   *  Schattierer
   * ---------------------------------------------------------------- */
  const FIGUR_V = `
attribute vec2 aOrt; attribute vec2 aUv; attribute vec4 aTon; attribute vec4 aHaar; attribute vec4 aStr; attribute vec4 aBlitz; attribute float aBlatt;
uniform vec2 uGr; varying vec2 vUv; varying vec4 vTon, vHaar, vStr, vBlitz; varying float vBlatt;
void main(){ vUv=aUv; vTon=aTon; vHaar=aHaar; vStr=aStr; vBlitz=aBlitz; vBlatt=aBlatt;
 gl_Position=vec4(aOrt.x/uGr.x*2.-1., 1.-aOrt.y/uGr.y*2., 0., 1.); }`;
  const FIGUR_F = `
precision mediump float;
varying vec2 vUv; varying vec4 vTon, vHaar, vStr, vBlitz; varying float vBlatt;
uniform sampler2D uT0,uT1,uT2,uT3,uT4,uT5,uT6,uT7;
vec4 hol(float b, vec2 u){
 if(b<.5) return texture2D(uT0,u); if(b<1.5) return texture2D(uT1,u); if(b<2.5) return texture2D(uT2,u); if(b<3.5) return texture2D(uT3,u);
 if(b<4.5) return texture2D(uT4,u); if(b<5.5) return texture2D(uT5,u); if(b<6.5) return texture2D(uT6,u); return texture2D(uT7,u); }
vec3 rampe(vec3 f, float v){ // Papierfalten: dunkler Grund bleibt farbig, helle Kanten werden heller
 float t=v*1.32; return t<1. ? f*(.30+.70*t) : mix(f,vec3(1.),min(1.,(t-1.)*1.15)); }
void main(){
 vec4 c=hol(vBlatt,vUv); if(c.a<.004) discard;
 vec3 r=c.rgb/c.a;
 if(vHaar.a>.01){
  float hi=max(r.r,max(r.g,r.b)), lo=min(r.r,min(r.g,r.b)); float s=hi>.01?(hi-lo)/hi:0.;
  if(vHaar.a<.75){ // Haare: Grau -> Haarfarbe, Türkis -> Strähne
   float tq=smoothstep(-.02,.06,min(r.g,r.b)-r.r), w=smoothstep(.10,.48,s); vec3 h=rampe(vHaar.rgb,hi);
   r=mix(mix(r,h,(1.-smoothstep(.05,.13,s))*smoothstep(.10,.26,hi)),mix(h,rampe(vStr.rgb,hi),w),tq);
  } else { r=r*vHaar.rgb; } // Haut oder Fell tönen
 }
 float g=dot(r,vec3(.3,.59,.11)); r=mix(r,vec3(g*.92+.04),vStr.a);
 r=mix(r,vBlitz.rgb,vBlitz.a);
 gl_FragColor=vec4(r*c.a*vTon.rgb, c.a*vTon.a);
}`;
  const FLAECHE_V = `attribute vec2 aOrt; varying vec2 vQ; void main(){ vQ=aOrt*.5+.5; gl_Position=vec4(aOrt,0.,1.); }`;
  const BODEN_F = `
precision highp float;
varying vec2 vQ;
uniform vec2 uGr; uniform vec4 uKam; uniform vec2 uWelt; uniform float uZeit;
uniform sampler2D uS1,uS2,uRausch,uMaske,uSchatten;
uniform vec3 uA[12]; uniform vec3 uB[12]; uniform vec3 uWelle; uniform vec4 uArt; // Art: x Maske wirkt, y Wasser leuchtet, z Schattenstärke, w Tuch
vec3 far(int i, float w){ // Farbe der Jahreszeit (neu im Kreis, alt draussen)
 vec3 a=uA[0],b=uB[0];
 if(i==1){a=uA[1];b=uB[1];} else if(i==2){a=uA[2];b=uB[2];} else if(i==3){a=uA[3];b=uB[3];} else if(i==4){a=uA[4];b=uB[4];}
 else if(i==5){a=uA[5];b=uB[5];} else if(i==6){a=uA[6];b=uB[6];} else if(i==7){a=uA[7];b=uB[7];} else if(i==8){a=uA[8];b=uB[8];}
 else if(i==9){a=uA[9];b=uB[9];} else if(i==10){a=uA[10];b=uB[10];} else if(i==11){a=uA[11];b=uB[11];}
 return mix(b,a,w); }
float px;
vec3 lage(vec3 unten, vec3 f, float d, float ds, float tief){
 float s=smoothstep(-tief,tief*.25,ds)*(1.-smoothstep(-px,px,d));
 unten*=1.-.40*s;
 float k=1.-smoothstep(0.,2.6+px,d);
 return mix(unten,f*(1.+.13*k)+.03*k,smoothstep(-px*.7,px*.7,d)); }
void main(){
 vec2 s=vec2(vQ.x,1.-vQ.y)*uGr; vec2 p=(s-uGr*.5)/uKam.z+uKam.xy; px=1./uKam.z;
 vec2 u=p/uWelt; vec2 lv=vec2(-5.,-8.)/uWelt;
 vec4 a=(texture2D(uS1,u)-.5)*128., as=(texture2D(uS1,u+lv)-.5)*128.;
 vec4 b=(texture2D(uS2,u)-.5)*128., bs=(texture2D(uS2,u+lv)-.5)*128.;
 vec4 n=texture2D(uRausch,p/420.); vec4 n2=texture2D(uRausch,p/1450.+.37);
 float w=1.-smoothstep(-30.,30.,length(p-uWelle.xy)-uWelle.z+(n2.r-.5)*120.);
 if(uArt.x>2.5) w=smoothstep(.42,.52,texture2D(uMaske,u).r+(n2.r-.5)*.34); // Bösewichtland: zwei Farbreihen, die Maske entscheidet
 // Wiese in Stufen
 vec3 c=far(0,w);
 float h=b.g+(n2.g-.5)*16., hs=bs.g+(texture2D(uRausch,(p+vec2(-5.,-8.))/1450.+.37).g-.5)*16.;
 c=lage(c,far(1,w),h-2.,hs-2.,9.);
 c=lage(c,far(2,w),h-24.,hs-24.,9.);
 // Waldboden
 c=lage(c,far(6,w),a.a,as.a,10.);
 c=lage(c,far(7,w),a.a-26.+(n2.b-.5)*30.,as.a-26.+(n2.b-.5)*30.,8.);
 // Besonderes (Moos, Eisplatten, Wolkenkissen)
 c=lage(c,far(11,w),b.b,bs.b,10.);
 // Weg und Sand
 c=lage(c,far(4,w),a.r+4.,as.r+4.,8.);
 c=lage(c,far(3,w),a.r-3.,as.r-3.,5.);
 c=lage(c,far(4,w)*1.02,a.b+7.,as.b+7.,8.);
 c=lage(c,far(5,w),a.b,as.b,6.);
 // Wasser ist ein Loch im Papier: die oberen Lagen werfen Schatten hinein
 if(a.g>-6.){
  float wl=sin(p.x*.021+uZeit*.7+sin(p.y*.017+uZeit*.4)*1.6)*5.;
  float d=a.g, ds=as.g; vec3 q=far(8,w);
  float t1=d-15.+wl*.5, t2=d-34.+wl, t1s=ds-15.+wl*.5, t2s=ds-34.+wl;
  q=mix(q*(1.-.34*(1.-smoothstep(0.,15.,ds))),q*1.16,(1.-smoothstep(0.,3.,d)));
  vec3 q2=far(9,w)*(1.-.30*(1.-smoothstep(0.,12.,t1s))); q2=mix(q2*1.18,q2,smoothstep(0.,2.6,t1)); q=mix(q,q2,smoothstep(-px,px,t1));
  vec3 q3=far(10,w)*(1.-.28*(1.-smoothstep(0.,12.,t2s))); q3=mix(q3*1.2,q3,smoothstep(0.,2.6,t2)); q=mix(q,q3,smoothstep(-px,px,t2));
  float gl=texture2D(uRausch,p/210.+vec2(uZeit*.013,uZeit*-.009)).b*texture2D(uRausch,p/170.-vec2(uZeit*.011,0.)).b;
  q+=smoothstep(.40,.52,gl)*(.20+.55*uArt.y);
  q=mix(q,q*1.25+vec3(.02,.10,.12),uArt.y*smoothstep(0.,50.,d));
  c=mix(c,q,smoothstep(-px*.7,px*.7,d));
 }
 // Papierkorn und feine Fasern
 c*=1.+(n.r-.5)*.15+(n.g-.5)*.07;
 // Maske: verwunschen (0) oder befreit (1)
 if(uArt.x>.0&&uArt.x<2.5){ float m=texture2D(uMaske,u).r+(n2.r-.5)*.34; m=smoothstep(.42,.52,m); float g=dot(c,vec3(.3,.59,.11));
  vec3 d=mix(vec3(g)*.92,vec3(g*.50+.03,g*.44+.02,g*.62+.06),step(1.5,uArt.x)); c=mix(d,c,m); }
 // Schatten der Figuren
 vec2 q=vec2(vQ.x,vQ.y); vec2 e=1.6/uGr; float sch=(texture2D(uSchatten,q+e).a+texture2D(uSchatten,q-e).a+texture2D(uSchatten,q+vec2(e.x,-e.y)).a+texture2D(uSchatten,q+vec2(-e.x,e.y)).a)*.25;
 c*=1.-uArt.z*sch;
 // Buchrand: aufeinanderliegende Seiten, dahinter ein Tuch
 float r=b.r;
 if(r<1.){
  float aus=-r; vec3 t=mix(vec3(.30,.20,.38),vec3(.10,.09,.20),uArt.w); t*=.92+.16*n.r; t+=.05*step(.93,texture2D(uRausch,p/300.).b);
  float st=floor(aus/9.); vec3 seite=vec3(.97,.93,.85)-st*.035; seite*=.90+.10*smoothstep(0.,4.,mod(aus,9.)); seite*=1.+(n.r-.5)*.1;
  vec3 o=mix(seite,t*(.55+.45*smoothstep(46.,63.,aus)),step(45.,aus));
  c=mix(o,c,smoothstep(-px,px,r)); }
 gl_FragColor=vec4(c,1.);
}`;
  const LICHT_F = `precision mediump float; varying vec2 vQ; uniform sampler2D uL; void main(){ gl_FragColor=vec4(texture2D(uL,vQ).rgb,1.); }`;

  /* ---------------------------------------------------------------- *
   *  Kleine Papierformen, die kein eigenes Bild brauchen
   * ---------------------------------------------------------------- */
  const FORMEN = {}; // Name -> [x, y, b, h] im Malkasten
  function malkasten() {
    const K = 1024;
    const Z = 128;
    const c = document.createElement("canvas");
    c.width = c.height = K;
    const g = c.getContext("2d");
    let nr = 0;
    const platz = (name, malen, b = 1) => {
      if ((nr % 8) + b > 8) nr += 8 - (nr % 8);
      const x = (nr % 8) * Z;
      const y = Math.floor(nr / 8) * Z;
      nr += b;
      g.save();
      g.beginPath();
      g.rect(x + 1, y + 1, Z * b - 2, Z - 2);
      g.clip();
      g.translate(x + (Z * b) / 2, y + Z / 2);
      malen(g);
      g.restore();
      FORMEN[name] = [x + 2, y + 2, Z * b - 4, Z - 4];
    };
    const papier = (farbe, pfad, schatten = 1) => {
      g.save();
      if (schatten) {
        g.shadowColor = "rgba(30,20,50,.35)";
        g.shadowBlur = 5;
        g.shadowOffsetX = 2;
        g.shadowOffsetY = 3;
      }
      g.fillStyle = farbe;
      g.beginPath();
      pfad();
      g.fill();
      g.restore();
    };
    const stern = (n, r1, r2, d = 0) => {
      for (let i = 0; i < n * 2; i++) {
        const r = i % 2 ? r2 : r1;
        const w = d - Math.PI / 2 + (i * Math.PI) / n;
        g[i ? "lineTo" : "moveTo"](Math.cos(w) * r, Math.sin(w) * r);
      }
      g.closePath();
    };
    platz("weiss", () => { g.fillStyle = "#fff"; g.fillRect(-64, -64, 128, 128); });
    platz("schein", () => {
      const v = g.createRadialGradient(0, 0, 0, 0, 0, 61);
      v.addColorStop(0, "rgba(255,255,255,1)");
      v.addColorStop(0.25, "rgba(255,255,255,.55)");
      v.addColorStop(0.6, "rgba(255,255,255,.14)");
      v.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = v;
      g.fillRect(-64, -64, 128, 128);
    });
    platz("funke", () => { // vierzackiges Glitzern
      g.fillStyle = "#fff";
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const w = (i * Math.PI) / 2;
        g.lineTo(Math.cos(w) * 58, Math.sin(w) * 58);
        g.quadraticCurveTo(Math.cos(w + 0.4) * 9, Math.sin(w + 0.4) * 9, Math.cos(w + Math.PI / 4) * 10, Math.sin(w + Math.PI / 4) * 10);
      }
      g.fill();
    });
    platz("stern", () => papier("#fff", () => stern(5, 54, 25)));
    platz("scheibe", () => papier("#fff", () => g.arc(0, 0, 50, 0, 7)));
    platz("ring", () => {
      g.strokeStyle = "#fff";
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, 54, 0, 7);
      g.stroke();
    });
    platz("schnitz", () => papier("#fff", () => { g.moveTo(-26, -40); g.lineTo(34, -26); g.lineTo(22, 40); g.lineTo(-34, 24); }, 0)); // Konfetti
    platz("tropfen", () => papier("#fff", () => { g.moveTo(0, -52); g.bezierCurveTo(16, -18, 30, 2, 30, 20); g.arc(0, 20, 30, 0, Math.PI); g.bezierCurveTo(-30, 2, -16, -18, 0, -52); }, 0));
    platz("flocke", () => {
      g.strokeStyle = "#fff";
      g.lineWidth = 9;
      g.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        g.save();
        g.rotate((i * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(0, -30); g.lineTo(-15, -44); g.moveTo(0, -30); g.lineTo(15, -44);
        g.stroke();
        g.restore();
      }
    });
    platz("blatt", () => {
      papier("#fff", () => { g.moveTo(0, -56); g.bezierCurveTo(44, -26, 36, 32, 0, 54); g.bezierCurveTo(-36, 32, -44, -26, 0, -56); }, 0);
      g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -44); g.lineTo(0, 52); g.stroke();
    });
    platz("ahorn", () => {
      papier("#fff", () => stern(5, 56, 22, 0.1), 0);
      g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -40); g.lineTo(3, 50); g.stroke();
    });
    platz("bluete", () => {
      for (let i = 0; i < 5; i++) { g.save(); g.rotate((i * Math.PI * 2) / 5); papier("#fff", () => g.ellipse(0, -30, 18, 27, 0, 0, 7)); g.restore(); }
      papier("#ffd25a", () => g.arc(0, 0, 14, 0, 7));
    });
    platz("margrite", () => {
      for (let i = 0; i < 9; i++) { g.save(); g.rotate((i * Math.PI * 2) / 9); papier("#fff", () => g.ellipse(0, -33, 11, 24, 0, 0, 7)); g.restore(); }
      papier("#f5b83c", () => g.arc(0, 0, 15, 0, 7));
    });
    platz("gras", () => { // Büschel aus Papierstreifen, wird eingefärbt
      for (const [x, h, k, t] of [[-26, 60, -20, 0.72], [22, 66, 22, 0.8], [-10, 88, -8, 0.92], [10, 80, 12, 1], [0, 54, -2, 0.84]]) {
        const v = Math.round(255 * t);
        papier(`rgb(${v},${v},${v})`, () => { g.moveTo(x - 8, 56); g.quadraticCurveTo(x - 5, 56 - h * 0.6, x + k, 56 - h); g.quadraticCurveTo(x + 9, 56 - h * 0.5, x + 8, 56); });
      }
    });
    platz("stein", () => {
      papier("#c9c6cf", () => { g.moveTo(-50, 34); g.lineTo(-40, -8); g.lineTo(-8, -30); g.lineTo(34, -20); g.lineTo(52, 14); g.lineTo(44, 36); });
      papier("#e2dfe6", () => { g.moveTo(-32, 2); g.lineTo(-6, -22); g.lineTo(26, -14); g.lineTo(8, 8); }, 0);
    });
    platz("huf", () => { // Hufabdruck
      g.strokeStyle = "#fff"; g.lineWidth = 17; g.lineCap = "round"; g.beginPath(); g.arc(0, -4, 34, Math.PI * 0.72, Math.PI * 2.28); g.stroke();
    });
    platz("glied", () => { // Kettenglied der Dunkelfesseln
      g.strokeStyle = "#3a2450"; g.lineWidth = 20; g.beginPath(); g.ellipse(0, 0, 44, 26, 0, 0, 7); g.stroke();
      g.strokeStyle = "#8a5cc0"; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -3, 44, 26, 0, Math.PI, Math.PI * 1.9); g.stroke();
    });
    platz("blitz", () => papier("#fff", () => { g.moveTo(14, -60); g.lineTo(-30, 8); g.lineTo(-4, 8); g.lineTo(-18, 60); g.lineTo(32, -14); g.lineTo(4, -14); g.lineTo(26, -60); }));
    platz("herz", () => papier("#fff", () => { g.moveTo(0, 46); g.bezierCurveTo(-70, -4, -44, -56, 0, -24); g.bezierCurveTo(44, -56, 70, -4, 0, 46); }));
    platz("note", () => papier("#fff", () => { g.ellipse(-16, 34, 20, 15, -0.3, 0, 7); g.rect(-1, -48, 8, 82); g.moveTo(7, -48); g.quadraticCurveTo(38, -34, 30, -4); g.quadraticCurveTo(26, -22, 7, -26); }));
    platz("pfeil", () => papier("#fff", () => { g.moveTo(-40, -34); g.lineTo(0, 44); g.lineTo(40, -34); g.lineTo(0, -14); }));
    platz("loch", () => { // Graben, Moosloch, Schnitt im Boden
      const v = g.createRadialGradient(0, 0, 4, 0, 0, 60);
      v.addColorStop(0, "rgba(20,10,34,1)"); v.addColorStop(0.72, "rgba(38,24,54,1)"); v.addColorStop(0.9, "rgba(60,44,74,.9)"); v.addColorStop(1, "rgba(60,44,74,0)");
      g.fillStyle = v; g.beginPath(); g.arc(0, 0, 61, 0, 7); g.fill();
    });
    platz("wolke", () => papier("#fff", () => { for (const [x, y, r] of [[-30, 14, 24], [0, -6, 33], [30, 12, 26]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.rect(-30, 14, 60, 24); }, 0));
    platz("fallter1", () => { papier("#fff", () => { g.ellipse(24, -18, 30, 24, -0.6, 0, 7); g.moveTo(40, 22); g.ellipse(20, 20, 20, 24, 0.5, 0, 7); }, 0); }); // rechter Flügel
    platz("blase", () => { // Sprechblase / Türschild
      papier("#fffaf0", () => { g.moveTo(-14, 34); g.lineTo(0, 58); g.lineTo(14, 34); g.arc(0, -8, 48, Math.PI * 0.4, Math.PI * 2.6); });
    });
    platz("bogen", () => { // Regenbogen-Streifen quer: sechs Farben
      ["#f0564f", "#f79a3c", "#f8d648", "#6cc76a", "#4aa6e0", "#9a6ad0"].forEach((f, i) => { g.fillStyle = f; g.fillRect(-64, -60 + i * 20, 128, 20.5); });
    });
    platz("welle", () => { // Papierwelle
      papier("#fff", () => { g.moveTo(-62, 50); g.lineTo(-62, 6); g.bezierCurveTo(-40, -46, 18, -62, 46, -28); g.bezierCurveTo(58, -8, 40, 8, 26, 0); g.bezierCurveTo(34, -10, 26, -20, 12, -16); g.bezierCurveTo(-8, -8, -2, 30, 62, 50); });
    });
    platz("ranke", () => {
      g.strokeStyle = "#5f9c46"; g.lineWidth = 13; g.beginPath(); g.moveTo(-64, 0); g.bezierCurveTo(-30, -26, 30, 26, 64, 0); g.stroke();
      papier("#8cc65c", () => g.ellipse(-22, -28, 14, 24, 0.6, 0, 7)); papier("#79b84f", () => g.ellipse(26, 30, 14, 24, 0.6, 0, 7));
    });
    platz("eisplatte", () => { papier("#bfe6f5", () => { g.moveTo(-62, -28); g.lineTo(-10, -44); g.lineTo(62, -30); g.lineTo(58, 28); g.lineTo(6, 42); g.lineTo(-58, 30); }); papier("#e4f6fc", () => { g.moveTo(-46, -20); g.lineTo(-8, -32); g.lineTo(20, -10); g.lineTo(-20, 6); }, 0); });
    platz("hand", () => { // zeigt, wie man zieht
      papier("#ffe3c8", () => { g.moveTo(-10, -52); g.quadraticCurveTo(0, -62, 9, -52); g.lineTo(11, -8); g.lineTo(34, 0); g.quadraticCurveTo(44, 8, 38, 26); g.lineTo(26, 56); g.lineTo(-16, 56); g.lineTo(-38, 14); g.quadraticCurveTo(-30, 0, -10, 14); });
    });
    platz("lid", () => { // geschlossenes Auge
      const v = g.createLinearGradient(0, -52, 0, 52); v.addColorStop(0, "#d3987a"); v.addColorStop(1, "#dfa685"); g.fillStyle = v;
      g.beginPath(); g.ellipse(0, 0, 56, 53, 0, 0, 7); g.fill();
      g.strokeStyle = "#2c1d18"; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.moveTo(-44, 8); g.quadraticCurveTo(0, 42, 44, 8); g.stroke();
      g.lineWidth = 5; for (const [x, y, a, c] of [[-40, 12, -54, 22], [-22, 23, -30, 38], [0, 26, 0, 43], [22, 23, 30, 38], [40, 12, 54, 22]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(a, c); g.stroke(); }
    });
    platz("strahl", () => { // Lichtstrahl nach oben
      const v = g.createLinearGradient(0, 62, 0, -62);
      v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.09, "rgba(255,255,255,.95)"); v.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = v; g.beginPath(); g.moveTo(-30, 62); g.lineTo(30, 62); g.lineTo(60, -62); g.lineTo(-60, -62); g.fill();
    });
    platz("streif", () => { // weicher Strich (Fahrtwind, Regen)
      const v = g.createLinearGradient(0, -60, 0, 60);
      v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(1, "rgba(255,255,255,1)");
      g.fillStyle = v; g.fillRect(-7, -60, 14, 120);
    });
    platz("wimpel", () => { ["#ef6f6c", "#f6c453", "#6cc0b8"].forEach((f, i) => papier(f, () => { const x = -42 + i * 42; g.moveTo(x - 20, -30); g.lineTo(x + 20, -30); g.lineTo(x, 36); })); });
    return c;
  }

  /* Papierkorn: r fein, g weiche Flecken, b Glitzerpunkte – kachelt ohne Naht */
  function rauschBild() {
    const N = 256;
    const d = new Uint8Array(N * N * 4);
    const z = zufall(4711);
    const gitter = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = z(); return a; };
    const lies = (a, n, x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const q = (i, j) => a[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      return (q(xi, yi) * (1 - fx) + q(xi + 1, yi) * fx) * (1 - fy) + (q(xi, yi + 1) * (1 - fx) + q(xi + 1, yi + 1) * fx) * fy;
    };
    const g4 = gitter(4), g8 = gitter(8), g16 = gitter(16), g32 = gitter(32), g64 = gitter(64), g128 = gitter(128), h8 = gitter(8), h20 = gitter(20);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const u = x / N, v = y / N;
      d[i] = 255 * (0.35 * z() + 0.4 * lies(g128, 128, u * 128, v * 128) + 0.25 * lies(g64, 64, u * 64, v * 64));
      d[i + 1] = 255 * (0.5 * lies(g4, 4, u * 4, v * 4) + 0.3 * lies(g8, 8, u * 8, v * 8) + 0.2 * lies(g16, 16, u * 16, v * 16));
      d[i + 2] = 255 * (0.45 * lies(h20, 20, u * 20, v * 20) + 0.55 * lies(g32, 32, u * 32, v * 32));
      d[i + 3] = 255 * lies(h8, 8, u * 8, v * 8);
    }
    return { N, d };
  }

  function zufall(s) {
    return () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const farbSpeicher = {};
  const farbe = (h) => (Array.isArray(h) ? h : farbSpeicher[h] || (farbSpeicher[h] = rgb(h)));

  /* ---------------------------------------------------------------- *
   *  Bilder laden
   * ---------------------------------------------------------------- */
  const bilder = {};
  function lade(name) {
    if (bilder[name]) return bilder[name];
    bilder[name] = new Promise((gut) => {
      const i = new Image();
      i.decoding = "async";
      i.onload = () => gut(i);
      i.onerror = () => { delete bilder[name]; gut(null); };
      i.src = `${ORDNER}${name}.webp${STAND}`;
    });
    return bilder[name];
  }

  /* ---------------------------------------------------------------- *
   *  Die Bühne
   * ---------------------------------------------------------------- */
  function buehne(leinwand) {
    const wahl = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false };
    let gl = leinwand.getContext("webgl2", wahl);
    const zwei = Boolean(gl);
    if (!gl) gl = leinwand.getContext("webgl", wahl);
    if (!gl) return null;

    const MAX = 2600;
    const WERTE = 9; // Werte je Ecke (4 Byte): x y u v Ton Haar Strähne Blitz Blatt
    const puffer = new ArrayBuffer(MAX * 4 * WERTE * 4);
    const F = new Float32Array(puffer);
    const U = new Uint32Array(puffer);
    let n = 0;
    let P = {}; // Programme
    let T = {}; // Texturen
    let vb, ib, fb;
    const quellen = { atlas: [], malkasten: malkasten(), rausch: rauschBild(), stube: null, film: null };
    const B = { gl, breit: 1, hoch: 1, dichte: 1, guete: 1, zeit: 0, kam: { x: 0, y: 0, z: 1 }, bereit: false, verloren: false };

    function programm(v, f) {
      const p = gl.createProgram();
      for (const [art, q] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(art);
        gl.shaderSource(s, q);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Schattierer");
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const u = {};
      const zahl = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < zahl; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, a.name); }
      return { p, u, a: (x) => gl.getAttribLocation(p, x) };
    }
    function textur(quelle, b, h, { mip = true, wiederholen = false, vormal = true, naechst = false } = {}) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, vormal);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (quelle && quelle.length === undefined) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, b, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
      const hoch2 = (x) => (x & (x - 1)) === 0;
      const br = b || quelle.naturalWidth || quelle.width;
      const ho = h || quelle.naturalHeight || quelle.height;
      const darf = zwei || (hoch2(br) && hoch2(ho));
      if (mip && darf) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip && darf ? gl.LINEAR_MIPMAP_LINEAR : naechst ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const w = wiederholen && darf ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      return t;
    }
    function rahmen(b, h) {
      const t = textur(null, b, h, { mip: false });
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { t, f, b, h };
    }
    function einrichten() {
      P = { figur: programm(FIGUR_V, FIGUR_F), boden: programm(FLAECHE_V, BODEN_F), licht: programm(FLAECHE_V, LICHT_F) };
      vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, puffer.byteLength, gl.DYNAMIC_DRAW);
      ib = gl.createBuffer();
      const ix = new Uint16Array(MAX * 6);
      for (let i = 0; i < MAX; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
      fb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, fb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      T = { atlas: quellen.atlas.map((b) => (b ? textur(b) : null)) };
      T.mal = textur(quellen.malkasten);
      T.rausch = textur(quellen.rausch.d, quellen.rausch.N, quellen.rausch.N, { wiederholen: true, vormal: false });
      T.stube = quellen.stube ? textur(quellen.stube, 0, 0) : textur(new Uint8Array(4), 1, 1, { mip: false });
      T.film = quellen.film ? textur(quellen.film) : null;
      T.haus = quellen.haus ? textur(quellen.haus) : null;
      T.leer = textur(new Uint8Array([0, 0, 0, 0]), 1, 1, { mip: false });
      if (quellen.land) landLaden();
      B.schatten = B.licht = null;
      B.groesse(true);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
    }

    /* ---- Grösse ---- */
    B.groesse = (neu) => {
      const r = leinwand.getBoundingClientRect();
      const b = Math.max(2, r.width || window.innerWidth);
      const h = Math.max(2, r.height || window.innerHeight);
      let d = Math.min(window.devicePixelRatio || 1, 2);
      const viel = b * h * d * d;
      if (viel > 3.4e6) d *= Math.sqrt(3.4e6 / viel);
      d *= B.guete;
      const pb = Math.round(b * d);
      const ph = Math.round(h * d);
      if (!neu && pb === leinwand.width && ph === leinwand.height) { B.breit = b; B.hoch = h; return; }
      leinwand.width = pb;
      leinwand.height = ph;
      B.breit = b; B.hoch = h; B.dichte = pb / b;
      for (const x of ["schatten", "licht"]) if (B[x]) { gl.deleteTexture(B[x].t); gl.deleteFramebuffer(B[x].f); }
      B.schatten = rahmen(Math.max(2, Math.round(b * 0.6)), Math.max(2, Math.round(h * 0.6)));
      B.licht = rahmen(Math.max(2, Math.round(b / 5)), Math.max(2, Math.round(h / 5)));
    };

    /* ---- Zeichenstand: gilt, bis norm() ruft ---- */
    let ton = 0xffffffff, haar = 0, str = 0, blitz = 0;
    let ax = 1, bx = 0, cx = 0, dx = 1, ex = 0, fx = 0; // Grundlage (Kamera): Welt -> Bildpunkte
    let nurRiss = false;
    let deck = 1; // ganze Figuren durchsichtig machen: gilt für alles, bis es wieder auf 1 steht
    const matt = (c) => ((Math.round((c >>> 24) * deck) << 24) | (Math.round(((c >>> 16) & 255) * deck) << 16) | (Math.round(((c >>> 8) & 255) * deck) << 8) | Math.round((c & 255) * deck)) >>> 0;
    B.deck = (a) => { deck = Math.min(1, Math.max(0, a)); };
    const paar = (r, g, b, a) => ((Math.round(Math.min(1, Math.max(0, a)) * 255) << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)) >>> 0;
    B.norm = () => { ton = 0xffffffff; haar = str = blitz = 0; };
    /* Ton: Farbe (Hex), Deckkraft, leuchtend (0 = Papier, 1 = reines Licht) */
    B.ton = (f, a = 1, licht = 0) => {
      const [r, g, b] = f ? farbe(f) : [255, 255, 255];
      ton = paar(Math.round(r * a), Math.round(g * a), Math.round(b * a), a * (1 - licht));
    };
    B.haare = (h, s) => { const a = farbe(h), b = farbe(s || h); haar = paar(a[0], a[1], a[2], 0.5); str = (str & 0xff000000) | (paar(b[0], b[1], b[2], 0) & 0xffffff); str >>>= 0; };
    B.fell = (f) => { const a = farbe(f); haar = paar(a[0], a[1], a[2], 1); };
    B.keineHaare = () => { haar = 0; };
    B.grau = (v) => { str = ((str & 0xffffff) | (Math.round(Math.min(1, Math.max(0, v)) * 255) << 24)) >>> 0; };
    B.blitz = (f, v) => { if (!v) { blitz = 0; return; } const a = farbe(f); blitz = paar(a[0], a[1], a[2], v); };
    B.riss = (an) => { nurRiss = an; };

    /* ---- Matrizen: ein kleiner Stapel, damit Gelenke einfach bleiben ---- */
    const stapel = [];
    B.merk = () => stapel.push(ax, bx, cx, dx, ex, fx);
    B.zurueck = () => { fx = stapel.pop(); ex = stapel.pop(); dx = stapel.pop(); cx = stapel.pop(); bx = stapel.pop(); ax = stapel.pop(); };
    B.setz = (a, b, c, d, e, f) => { ax = a; bx = b; cx = c; dx = d; ex = e; fx = f; };
    B.mal = (a, b, c, d, e, f) => {
      const na = ax * a + cx * b, nb = bx * a + dx * b, nc = ax * c + cx * d, nd = bx * c + dx * d;
      ex += ax * e + cx * f; fx += bx * e + dx * f;
      ax = na; bx = nb; cx = nc; dx = nd;
    };
    B.schieb = (x, y) => { ex += ax * x + cx * y; fx += bx * x + dx * y; };
    B.dreh = (w) => { const c = Math.cos(w), s = Math.sin(w); B.mal(c, s, -s, c, 0, 0); };
    B.gross = (x, y = x) => { ax *= x; bx *= x; cx *= y; dx *= y; };
    B.scher = (k) => { cx += ax * k; dx += bx * k; }; // oben nach rechts, wenn k < 0

    /* ---- Vierecke ---- */
    const S = {}; // Name -> {t,u0,v0,u1,v1,w,h}
    /* Es gibt mehr Bilderbogen, als eine Grafikkarte sicher auf einmal kennt (8).
       Darum bekommt jeder Bogen erst beim Zeichnen ein Fach; sind alle voll,
       geht der Schub hinaus und die Fächer werden frei. */
    const HAUS = 28, FILM = 29, MAL = 30, STUBE = 31;
    const fach = new Int8Array(32).fill(-1), inhalt = [];
    const holFach = (t) => { let f = fach[t]; if (f >= 0) return f; if (inhalt.length >= 8) B.schwung(); f = inhalt.length; fach[t] = f; inhalt.push(t); return f; };
    const leereFaecher = () => { fach.fill(-1); inhalt.length = 0; };
    for (const [name, q] of Object.entries(KARTE.plan)) {
      const [, W, H] = KARTE.blatt[q[0]];
      S[name] = { t: q[0], u0: q[1] / W, v0: q[2] / H, u1: (q[1] + q[3]) / W, v1: (q[2] + q[4]) / H, w: q[3], h: q[4] };
    }
    for (const [name, q] of Object.entries(FORMEN)) S[`~${name}`] = { t: MAL, u0: q[0] / 1024, v0: q[1] / 1024, u1: (q[0] + q[2]) / 1024, v1: (q[1] + q[3]) / 1024, w: q[2], h: q[3] };
    for (const [name, q] of Object.entries(window.ReitplatzAtlas.film)) S[name] = { t: FILM, u0: q[0] / 2048, v0: q[1] / 2048, u1: (q[0] + q[2]) / 2048, v1: (q[1] + q[3]) / 2048, w: q[2], h: q[3] };
    for (const [name, q] of Object.entries(window.ReitplatzAtlas.haus)) { const hoch = window.ReitplatzAtlas.hausHoch; S[name] = { t: HAUS, u0: q[0] / 2048, v0: q[1] / hoch, u1: (q[0] + q[2]) / 2048, v1: (q[1] + q[3]) / hoch, w: q[2], h: q[3] }; }
    S["#stube"] = { t: STUBE, u0: 0, v0: 0, u1: 1, v1: 1, w: 1600, h: 1200 };
    B.mass = (name) => S[name];
    const ecke = (i, x, y, u, v, t) => { const o = i * WERTE; F[o] = x; F[o + 1] = y; F[o + 2] = u; F[o + 3] = v; U[o + 4] = nurRiss ? 0xff000000 : deck < 1 ? matt(ton) : ton; U[o + 5] = haar; U[o + 6] = str; U[o + 7] = blitz; F[o + 8] = t; };
    function vier(q, x0, y0, x1, y1, u0, v0, u1, v1) {
      if (n >= MAX) B.schwung();
      const t = holFach(q.t);
      const i = n * 4;
      ecke(i, ax * x0 + cx * y0 + ex, bx * x0 + dx * y0 + fx, u0, v0, t);
      ecke(i + 1, ax * x1 + cx * y0 + ex, bx * x1 + dx * y0 + fx, u1, v0, t);
      ecke(i + 2, ax * x1 + cx * y1 + ex, bx * x1 + dx * y1 + fx, u1, v1, t);
      ecke(i + 3, ax * x0 + cx * y1 + ex, bx * x0 + dx * y1 + fx, u0, v1, t);
      n += 1;
    }
    /* Bild mit Ankerpunkt (0..1) bei (x, y); hoch = gewünschte Höhe in Welt-Einheiten */
    B.bild = (name, x, y, hoch, ankerX = 0.5, ankerY = 1, spiegel = 1, dreh = 0, sy = 1, neig = 0) => {
      const q = S[name];
      if (!q) return;
      const f = hoch / q.h;
      const w = q.w * f * spiegel;
      if (!dreh && !neig) {
        const h = hoch * sy;
        vier(q, x - w * ankerX, y - h * ankerY, x + w * (1 - ankerX), y + h * (1 - ankerY), q.u0, q.v0, q.u1, q.v1);
        return;
      }
      B.merk();
      B.schieb(x, y);
      if (dreh) B.dreh(dreh);
      if (neig) B.scher(neig);
      vier(q, -w * ankerX, -hoch * sy * ankerY, w * (1 - ankerX), hoch * sy * (1 - ankerY), q.u0, q.v0, q.u1, q.v1);
      B.zurueck();
    };
    /* Bild in eigenen Bildpunkten, obere linke Ecke im Ursprung */
    B.roh = (name, x = 0, y = 0) => { const q = S[name]; if (q) vier(q, x, y, x + q.w, y + q.h, q.u0, q.v0, q.u1, q.v1); };
    /* Ausschnitt eines Bildes (Anteile 0..1) in ein Rechteck */
    B.teil = (name, x, y, w, h, a0 = 0, a1 = 1, b0 = 0, b1 = 1, um = false) => { const q = S[name]; const u = (a) => q.u0 + (q.u1 - q.u0) * (um ? 1 - a : a); if (q) vier(q, x + w * a0, y + h * b0, x + w * a1, y + h * b1, u(a0), q.v0 + (q.v1 - q.v0) * b0, u(a1), q.v0 + (q.v1 - q.v0) * b1); };
    /* Regenbogen: die Haarfarbe läuft über das Bild, von Ecke zu Ecke weich */
    B.bogen = (name, farben, quer) => {
      const q = S[name];
      const m = farben.length - 1;
      const f = farben.map(([a, b]) => { const x = farbe(a), y = farbe(b); return [paar(x[0], x[1], x[2], 0.5), paar(y[0], y[1], y[2], 0) & 0xffffff]; });
      const alt = str & 0xff000000;
      let t = 0;
      const e = (i, x, y, u, v, c) => { haar = f[c][0]; str = (alt | f[c][1]) >>> 0; ecke(i, ax * x + cx * y + ex, bx * x + dx * y + fx, q.u0 + (q.u1 - q.u0) * u, q.v0 + (q.v1 - q.v0) * v, t); };
      for (let i = 0; i < m; i++) {
        if (n >= MAX) B.schwung();
        t = holFach(q.t);
        const o = n * 4, a = i / m, b = (i + 1) / m;
        if (quer) { e(o, q.w * a, 0, a, 0, i); e(o + 1, q.w * b, 0, b, 0, i + 1); e(o + 2, q.w * b, q.h, b, 1, i + 1); e(o + 3, q.w * a, q.h, a, 1, i); }
        else { e(o, 0, q.h * a, 0, a, i); e(o + 1, q.w, q.h * a, 1, a, i); e(o + 2, q.w, q.h * b, 1, b, i + 1); e(o + 3, 0, q.h * b, 0, b, i + 1); }
        n += 1;
      }
      str = alt >>> 0;
    };
    B.kasten = (x, y, w, h) => { const q = S["~weiss"]; vier(q, x, y, x + w, y + h, q.u0 + 0.01, q.v0 + 0.01, q.u1 - 0.01, q.v1 - 0.01); };
    /* Band aus Punkten [x,y,…] in Weltkoordinaten; Form = quer liegendes Muster */
    B.band = (pt, breite, form = "~weiss", proStueck = 0, zuspitzen = 0) => {
      const q = S[form];
      const m = pt.length / 2;
      let weg = 0;
      let lx = 0, ly = 0;
      for (let i = 0; i < m; i++) {
        const x = pt[i * 2], y = pt[i * 2 + 1];
        const vx = pt[Math.min(m - 1, i + 1) * 2] - pt[Math.max(0, i - 1) * 2];
        const vy = pt[Math.min(m - 1, i + 1) * 2 + 1] - pt[Math.max(0, i - 1) * 2 + 1];
        const l = Math.hypot(vx, vy) || 1;
        const br = (breite / 2) * (zuspitzen ? Math.min(1, (i / (m - 1)) * zuspitzen, (1 - i / (m - 1)) * zuspitzen + 0.02) : 1);
        const nx = (-vy / l) * br, ny = (vx / l) * br;
        if (i) {
          if (n >= MAX) B.schwung();
          const t = holFach(q.t);
          const px = pt[i * 2 - 2], py = pt[i * 2 - 1];
          const st = Math.hypot(x - px, y - py);
          const a0 = proStueck ? (weg / proStueck) % 1 : 0.5;
          weg += st;
          const a1 = proStueck ? Math.min(1, a0 + st / proStueck) : 0.5;
          const uu0 = q.u0 + (q.u1 - q.u0) * (0.02 + 0.96 * a0), uu1 = q.u0 + (q.u1 - q.u0) * (0.02 + 0.96 * a1);
          const v0 = q.v0 + (q.v1 - q.v0) * 0.02, v1 = q.v1 - (q.v1 - q.v0) * 0.02;
          const o = n * 4;
          const e = (k, X, Y, u, v) => ecke(o + k, ax * X + cx * Y + ex, bx * X + dx * Y + fx, u, v, t);
          e(0, px - lx, py - ly, uu0, v0); e(1, x - nx, y - ny, uu1, v0); e(2, x + nx, y + ny, uu1, v1); e(3, px + lx, py + ly, uu0, v1);
          n += 1;
        }
        lx = nx; ly = ny;
      }
    };

    let zielB = 1, zielH = 1;
    let mal = false;
    /* Alles dunkler tönen (Nacht): mal nehmen statt übermalen, damit die Farben bleiben */
    B.toenen = (f) => { B.schwung(); mal = true; B.norm(); B.ton(f); B.kasten(-9999, -9999, 19998, 19998); B.schwung(); mal = false; B.norm(); };
    B.schwung = () => {
      if (!n) return;
      const p = P.figur;
      gl.useProgram(p.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(puffer, 0, n * 4 * WERTE * 4));
      const st = WERTE * 4;
      const at = (name, zahl, art, norm, ort) => { const a = p.a(name); if (a < 0) return; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, zahl, art, norm, st, ort); };
      at("aOrt", 2, gl.FLOAT, false, 0); at("aUv", 2, gl.FLOAT, false, 8); at("aTon", 4, gl.UNSIGNED_BYTE, true, 16); at("aHaar", 4, gl.UNSIGNED_BYTE, true, 20);
      at("aStr", 4, gl.UNSIGNED_BYTE, true, 24); at("aBlitz", 4, gl.UNSIGNED_BYTE, true, 28); at("aBlatt", 1, gl.FLOAT, false, 32);
      gl.uniform2f(p.u.uGr, zielB, zielH);
      for (let i = 0; i < 8; i++) { const b = inhalt[i]; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, (b === MAL ? T.mal : b === STUBE ? T.stube : b === FILM ? T.film : b === HAUS ? T.haus : T.atlas[b]) || T.leer); gl.uniform1i(p.u[`uT${i}`], i); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      if (mal) gl.blendFunc(gl.DST_COLOR, gl.ZERO); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
      B.schuebe += 1;
      B.stueck += n;
      n = 0;
      leereFaecher();
    };
    B.schuebe = 0;
    B.stueck = 0;
    const aufRahmen = (r, br, ho) => {
      B.schwung();
      gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null);
      if (r) gl.viewport(0, 0, r.b, r.h); else gl.viewport(0, 0, leinwand.width, leinwand.height);
      zielB = br; zielH = ho;
    };
    const flaeche = (p) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, fb);
      const a = p.a("aOrt");
      for (let i = 0; i < 8; i++) if (i !== a) gl.disableVertexAttribArray(i);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    /* ---- Kamera ---- */
    B.kamera = () => { const k = B.kam; B.setz(k.z, 0, 0, k.z, B.breit / 2 - k.x * k.z, B.hoch / 2 - k.y * k.z); };
    B.schirm = () => B.setz(1, 0, 0, 1, 0, 0);
    B.zuWelt = (x, y) => ({ x: (x - B.breit / 2) / B.kam.z + B.kam.x, y: (y - B.hoch / 2) / B.kam.z + B.kam.y });
    B.zuSchirm = (x, y) => ({ x: (x - B.kam.x) * B.kam.z + B.breit / 2, y: (y - B.kam.y) * B.kam.z + B.hoch / 2 });
    B.sicht = (x, y, r) => { const k = B.kam; return Math.abs(x - k.x) * k.z < B.breit / 2 + r * k.z && Math.abs(y - k.y) * k.z < B.hoch / 2 + r * k.z; };

    /* ---- Land ---- */
    function landLaden() {
      const l = quellen.land;
      for (const x of ["s1", "s2", "maske"]) if (T[x]) gl.deleteTexture(T[x]);
      T.s1 = textur(l.s1, l.tb, l.th, { mip: false, vormal: false });
      T.s2 = textur(l.s2, l.tb, l.th, { mip: false, vormal: false });
      T.maske = l.maske ? textur(l.maske.d, l.maske.b, l.maske.h, { mip: false, vormal: false }) : null;
    }
    B.land = (l) => { quellen.land = l; if (!B.verloren) landLaden(); };
    B.maskeNeu = () => {
      const m = quellen.land && quellen.land.maske;
      if (!m || !T.maske || B.verloren) return;
      gl.bindTexture(gl.TEXTURE_2D, T.maske);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.b, m.h, gl.RGBA, gl.UNSIGNED_BYTE, m.d);
    };
    B.stube = (bild) => {
      quellen.stube = bild;
      if (B.verloren) return;
      if (T.stube) gl.deleteTexture(T.stube);
      T.stube = bild ? textur(bild, 0, 0) : textur(new Uint8Array(4), 1, 1, { mip: false });
      if (bild) { S["#stube"].w = bild.naturalWidth || bild.width; S["#stube"].h = bild.naturalHeight || bild.height; }
    };
    /* Das Filmblatt (Kulissen, Ritter, Drache) liegt nur im Speicher, solange Kino, Show oder Bus offen sind */
    B.filmblatt = (bild) => {
      quellen.film = bild;
      if (B.verloren) return;
      if (T.film) gl.deleteTexture(T.film);
      T.film = bild ? textur(bild) : null;
    };
    /* Ebenso das Hausblatt: Leute, Tiere und Sachen in den Dorfhäusern, Treppenhaus, Keller, Dachstock */
    B.hausblatt = (bild) => {
      if (quellen.haus === bild) return;
      quellen.haus = bild;
      if (B.verloren) return;
      if (T.haus) gl.deleteTexture(T.haus);
      T.haus = bild ? textur(bild) : null;
    };
    /* art: { maske: 0|1|2|3, leuchten, schatten, tuch }; farben: zwei Reihen zu 12 */
    B.boden = (farbenA, farbenB, welle, art) => {
      aufRahmen(null, B.breit, B.hoch);
      const p = P.boden, u = p.u, k = B.kam, l = quellen.land;
      if (!l || !T.s1) return;
      gl.useProgram(p.p);
      gl.disable(gl.BLEND);
      const tx = [T.s1, T.s2, T.rausch, T.maske || T.leer, B.schatten.t];
      ["uS1", "uS2", "uRausch", "uMaske", "uSchatten"].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[i]); gl.uniform1i(u[x], i); });
      gl.uniform2f(u.uGr, B.breit, B.hoch);
      gl.uniform4f(u.uKam, k.x, k.y, k.z, 0);
      gl.uniform2f(u.uWelt, l.breit, l.hoch);
      gl.uniform1f(u.uZeit, B.zeit % 6000);
      gl.uniform3fv(u.uA, farbenA);
      gl.uniform3fv(u.uB, farbenB);
      gl.uniform3f(u.uWelle, welle.x, welle.y, welle.r);
      gl.uniform4f(u.uArt, art.maske || 0, art.leuchten || 0, art.schatten === undefined ? 0.36 : art.schatten, art.tuch || 0);
      flaeche(p);
      gl.enable(gl.BLEND);
    };
    B.leer = (f) => { aufRahmen(null, B.breit, B.hoch); const [r, g, b] = farbe(f); gl.clearColor(r / 255, g / 255, b / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    /* Schattenbild: malen() zeichnet Risse; alles deckt voll, erst der Boden macht es durchsichtig */
    B.schattenBild = (malen) => {
      aufRahmen(B.schatten, B.breit, B.hoch);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (malen) { B.kamera(); B.norm(); malen(); }
      B.schwung();
      aufRahmen(null, B.breit, B.hoch);
    };
    /* Lichtbild: grund = Umgebungslicht, malen() fügt Lichtkreise hinzu; wird mit lichtAuflegen() über alles gelegt */
    B.lichtBild = (grund, malen) => {
      aufRahmen(B.licht, B.breit, B.hoch);
      gl.clearColor(grund[0], grund[1], grund[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      B.kamera(); B.norm(); malen();
      B.schwung();
      aufRahmen(null, B.breit, B.hoch);
    };
    B.lichtAuflegen = () => {
      B.schwung();
      const p = P.licht;
      gl.useProgram(p.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.licht.t); gl.uniform1i(p.u.uL, 0);
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      flaeche(p);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    B.schein = (x, y, r, f, staerke = 1) => { B.ton(f, staerke, 1); B.bild("~schein", x, y, r * 2, 0.5, 0.5); };
    B.hauptbild = () => aufRahmen(null, B.breit, B.hoch);

    /* ---- Start, Verlust der Grafikkarte ---- */
    leinwand.addEventListener("webglcontextlost", (e) => { e.preventDefault(); B.verloren = true; });
    leinwand.addEventListener("webglcontextrestored", () => { n = 0; leereFaecher(); try { einrichten(); B.verloren = false; } catch { /* bleibt dunkel, bis die Seite neu lädt */ } });
    B.laden = async (fortschritt) => {
      let da = 0;
      const namen = KARTE.blatt.map((b) => b[0]);
      quellen.atlas = await Promise.all(namen.map((x) => lade(x).then((b) => { da += 1; if (fortschritt) fortschritt(da / namen.length); return b; })));
      einrichten();
      B.bereit = true;
      return quellen.atlas.every(Boolean);
    };
    return B;
  }

  /* ---------------------------------------------------------------- *
   *  Papierschnipsel, Funken, Tropfen
   * ---------------------------------------------------------------- */
  function schnipsel() {
    const L = [];
    const MAX = 700;
    const wurf = (o) => {
      if (L.length >= MAX) L.shift();
      L.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, luft: 0, form: "~funke", f: "#ffffff", s: 14, sEnd: null, dreh: 0, vd: 0, t: 0, dauer: 1, licht: 1, a: 1, flatter: 0, ...o });
    };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const wahl = (a) => a[Math.floor(Math.random() * a.length)];
    return {
      L, wurf,
      zahl: () => L.length,
      leer: () => { L.length = 0; },
      /* Glitzerstoss: Farben, Anzahl, Wucht */
      stoss(x, y, z, farben, zahl = 18, wucht = 220, form = "~funke", gr = 18) {
        for (let i = 0; i < zahl; i++) {
          const w = rnd(0, 6.28), k = rnd(0.25, 1) * wucht;
          wurf({ x, y, z, vx: Math.cos(w) * k, vy: Math.sin(w) * k * 0.55, vz: rnd(0.2, 1.1) * wucht, g: 420, luft: 1.6, form: Array.isArray(form) ? wahl(form) : form, f: wahl(farben), s: rnd(0.5, 1.1) * gr, vd: rnd(-7, 7), dreh: rnd(0, 6), dauer: rnd(0.5, 1.25), licht: form === "~funke" ? 1 : 0 });
        }
      },
      konfetti(x, y, z, farben, zahl = 30) {
        for (let i = 0; i < zahl; i++) wurf({ x: x + rnd(-60, 60), y: y + rnd(-20, 20), z: z + rnd(-20, 60), vx: rnd(-190, 190), vy: rnd(-60, 60), vz: rnd(140, 420), g: 340, luft: 1.4, form: "~schnitz", f: wahl(farben), s: rnd(9, 17), vd: rnd(-9, 9), dauer: rnd(1.3, 2.4), licht: 0, flatter: 1 });
      },
      tick(dt) {
        for (let i = L.length - 1; i >= 0; i--) {
          const p = L[i];
          p.t += dt;
          if (p.t >= p.dauer) { L.splice(i, 1); continue; }
          const l = Math.exp(-p.luft * dt);
          p.vx *= l; p.vy *= l; p.vz = p.vz * l - p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.z < 0 && p.g) { p.z = 0; p.vz *= -0.25; p.vx *= 0.5; p.vy *= 0.5; }
          p.dreh += p.vd * dt;
          if (p.folge) p.folge(p, dt);
        }
      },
      malen(B) {
        for (const p of L) {
          if (p.t < 0 || !B.sicht(p.x, p.y - p.z, 60)) continue;
          const u = p.t / p.dauer;
          const s = p.sEnd === null ? p.s * Math.min(1, u * 9) * (u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1) : p.s + (p.sEnd - p.s) * u;
          B.ton(p.f, p.a * (p.sEnd === null ? 1 : 1 - u), p.licht);
          if (s > 0.4) B.bild(p.form, p.x, p.y - p.z, s, 0.5, 0.5, 1, p.dreh, p.flatter ? Math.cos(p.t * 9 + p.dreh) : 1);
        }
        B.norm();
      },
    };
  }

  Object.assign(R, { ORDNER, STAND, buehne, schnipsel, lade, zufall, farbe });
})();
