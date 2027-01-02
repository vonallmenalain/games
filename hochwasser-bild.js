"use strict";
// Das Bild von «Hochwasser» auf der Grafikkarte: Gelände, Wasser, Erde, Häuser und Wetter.
// Was gerechnet wird, steht in hochwasser.js; hier wird nur gemalt. Fehlt WebGL 2 oder eine richtige Grafikkarte, malt
// hochwasser.js selbst.
window.HochwasserBild = (api) => {
  const { kern, view, state, bildwert, front, TEILE, zuDing, zuKuh, zuBild, ruhig } = api, { K, clamp, lerp, weich } = kern, { B, L, RI } = K, RM = RI - 1, TAU = Math.PI * 2, P = B + 2, FH = 4, FS = 5;
  // Der Atlas: je Stück [links, oben, Breite, Höhe (Bildpunkte), Breite, Höhe (Zellen), Anker quer, Anker hoch], bei Häusern dazu die Ecke vorn
  // unten und wie steil es von dort nach links und rechts hinaufgeht.
  const AT = {"b":4096,"h":3392,"t":{"bruecke-q":[6,6,344,716,8.6,17.907,0.5,0.62],"schule":[356,6,360,370,9,9.244,0.5,1.046,0.545,1.0465,0.3479,0.6721],"feuerwehr":[722,6,376,349,9.4,8.715,0.5,0.996,0.6465,0.9963,0.1735,0.6434],"hotel":[1104,6,384,342,9.6,8.541,0.5,1.05,0.5542,1.0501,0.3364,0.6822],"krone":[1494,6,368,336,9.2,8.393,0.5,1.051,0.5468,1.0506,0.3463,0.6721],"tanne4":[1868,6,212,334,5.307,8.347,0.5,0.985],"tanne8":[2086,6,227,321,5.675,8.018,0.5,0.985],"schnee4":[2319,6,220,318,5.497,7.942,0.5,0.985],"schnee5":[2545,6,230,315,5.738,7.879,0.5,0.985],"baeckerei":[2781,6,360,311,9,7.783,0.5,1.001,0.6284,1.0008,0.1959,0.6428],"schnee3":[3147,6,217,310,5.434,7.752,0.5,0.985],"schnee0":[3370,6,197,309,4.927,7.727,0.5,0.985],"tanne1":[3573,6,235,307,5.865,7.663,0.5,0.985],"schnee6":[3814,6,213,306,5.32,7.638,0.5,0.985],"schnee7":[6,728,203,305,5.079,7.625,0.5,0.985],"schnee2":[215,728,221,304,5.535,7.6,0.5,0.985],"tanne3":[442,728,201,304,5.029,7.6,0.5,0.985],"schnee1":[649,728,169,303,4.231,7.575,0.5,0.985],"tanne6":[824,728,216,303,5.409,7.575,0.5,0.985],"schnee8":[1046,728,215,302,5.383,7.562,0.5,0.985],"herbst0":[1267,728,185,296,4.634,7.4,0.5,0.985],"herbst1":[1458,728,194,296,4.861,7.4,0.5,0.985],"herbst2":[1658,728,176,296,4.396,7.4,0.5,0.985],"forsthaus":[1840,728,360,294,9,7.359,0.5,1.044,0.626,1.0435,0.2762,0.6564],"tanne5":[2206,728,194,292,4.839,7.296,0.5,0.985],"kaeserei":[2406,728,360,291,9,7.275,0.5,1.003,0.6212,1.003,0.2168,0.678],"tanne0":[2772,728,175,282,4.37,7.043,0.5,0.985],"laub3":[2953,728,175,280,4.366,7,0.5,0.985],"jagd":[3134,728,352,279,8.8,6.972,0.5,1.014,0.5964,1.014,0.2707,0.6547],"skihuette":[3492,728,360,278,9,6.955,0.5,1.016,0.6066,1.0161,0.242,0.6611],"muehle-schnee":[6,1039,328,277,8.2,6.929,0.5,1.049,0.6609,1.0488,0.2524,1.0293],"muehle":[340,1039,328,274,8.2,6.859,0.5,1.022,0.658,1.0223,0.2073,0.8998],"tanne2":[674,1039,177,274,4.421,6.84,0.5,0.985],"kraftwerk":[857,1039,336,271,8.4,6.785,0.5,1.008,0.5731,1.0075,0.2353,0.6861],"post":[1199,1039,352,268,8.8,6.697,0.5,1.046,0.5793,1.0455,0.2959,0.6446],"holzr0":[1557,1039,224,266,5.603,6.651,0.5,0.5],"holzr1":[1787,1039,224,266,5.603,6.651,0.5,0.5],"holzr2":[2017,1039,224,266,5.603,6.651,0.5,0.5],"holzr3":[2247,1039,224,266,5.603,6.651,0.5,0.5],"holzr4":[2477,1039,224,266,5.603,6.651,0.5,0.5],"holzr5":[2707,1039,224,266,5.603,6.651,0.5,0.5],"holzr6":[2937,1039,224,266,5.603,6.651,0.5,0.5],"holzr7":[3167,1039,224,266,5.603,6.651,0.5,0.5],"holzr8":[3397,1039,224,266,5.603,6.651,0.5,0.5],"holzr9":[3627,1039,224,266,5.603,6.651,0.5,0.5],"holzr10":[3857,1039,224,266,5.603,6.651,0.5,0.5],"holzr11":[6,1322,224,266,5.603,6.651,0.5,0.5],"holzr12":[236,1322,224,266,5.603,6.651,0.5,0.5],"holzr13":[466,1322,224,266,5.603,6.651,0.5,0.5],"holzr14":[696,1322,224,266,5.603,6.651,0.5,0.5],"holzl0":[926,1322,224,266,5.603,6.651,0.5,0.5],"holzl1":[1156,1322,224,266,5.603,6.651,0.5,0.5],"holzl2":[1386,1322,224,266,5.603,6.651,0.5,0.5],"holzl3":[1616,1322,224,266,5.603,6.651,0.5,0.5],"holzl4":[1846,1322,224,266,5.603,6.651,0.5,0.5],"holzl5":[2076,1322,224,266,5.603,6.651,0.5,0.5],"holzl6":[2306,1322,224,266,5.603,6.651,0.5,0.5],"holzl7":[2536,1322,224,266,5.603,6.651,0.5,0.5],"holzl8":[2766,1322,224,266,5.603,6.651,0.5,0.5],"holzl9":[2996,1322,224,266,5.603,6.651,0.5,0.5],"holzl10":[3226,1322,224,266,5.603,6.651,0.5,0.5],"holzl11":[3456,1322,224,266,5.603,6.651,0.5,0.5],"holzl12":[3686,1322,224,266,5.603,6.651,0.5,0.5],"holzl13":[6,1594,224,266,5.603,6.651,0.5,0.5],"holzl14":[236,1594,224,266,5.603,6.651,0.5,0.5],"stahlr0":[466,1594,224,266,5.603,6.651,0.5,0.5],"stahlr1":[696,1594,224,266,5.603,6.651,0.5,0.5],"stahlr2":[926,1594,224,266,5.603,6.651,0.5,0.5],"stahlr3":[1156,1594,224,266,5.603,6.651,0.5,0.5],"stahlr4":[1386,1594,224,266,5.603,6.651,0.5,0.5],"stahlr5":[1616,1594,224,266,5.603,6.651,0.5,0.5],"stahlr6":[1846,1594,224,266,5.603,6.651,0.5,0.5],"stahlr7":[2076,1594,224,266,5.603,6.651,0.5,0.5],"stahlr8":[2306,1594,224,266,5.603,6.651,0.5,0.5],"stahlr9":[2536,1594,224,266,5.603,6.651,0.5,0.5],"stahlr10":[2766,1594,224,266,5.603,6.651,0.5,0.5],"stahlr11":[2996,1594,224,266,5.603,6.651,0.5,0.5],"stahlr12":[3226,1594,224,266,5.603,6.651,0.5,0.5],"stahlr13":[3456,1594,224,266,5.603,6.651,0.5,0.5],"stahlr14":[3686,1594,224,266,5.603,6.651,0.5,0.5],"stahll0":[6,1866,224,266,5.603,6.651,0.5,0.5],"stahll1":[236,1866,224,266,5.603,6.651,0.5,0.5],"stahll2":[466,1866,224,266,5.603,6.651,0.5,0.5],"stahll3":[696,1866,224,266,5.603,6.651,0.5,0.5],"stahll4":[926,1866,224,266,5.603,6.651,0.5,0.5],"stahll5":[1156,1866,224,266,5.603,6.651,0.5,0.5],"stahll6":[1386,1866,224,266,5.603,6.651,0.5,0.5],"stahll7":[1616,1866,224,266,5.603,6.651,0.5,0.5],"stahll8":[1846,1866,224,266,5.603,6.651,0.5,0.5],"stahll9":[2076,1866,224,266,5.603,6.651,0.5,0.5],"stahll10":[2306,1866,224,266,5.603,6.651,0.5,0.5],"stahll11":[2536,1866,224,266,5.603,6.651,0.5,0.5],"stahll12":[2766,1866,224,266,5.603,6.651,0.5,0.5],"stahll13":[2996,1866,224,266,5.603,6.651,0.5,0.5],"stahll14":[3226,1866,224,266,5.603,6.651,0.5,0.5],"bruecke-h":[6,2138,680,265,17,6.624,0.5,0.8],"tanne7":[692,2138,172,262,4.294,6.561,0.5,0.985],"holzv0":[870,2138,271,262,6.765,6.56,0.498,0.479],"holzv1":[1147,2138,271,262,6.765,6.56,0.498,0.479],"holzv2":[1424,2138,271,262,6.765,6.56,0.498,0.479],"holzv3":[1701,2138,271,262,6.765,6.56,0.498,0.479],"holzv4":[1978,2138,271,262,6.765,6.56,0.498,0.479],"holzv5":[2255,2138,271,262,6.765,6.56,0.498,0.479],"holzv6":[2532,2138,271,262,6.765,6.56,0.498,0.479],"holzv7":[2809,2138,271,262,6.765,6.56,0.498,0.479],"holzv8":[3086,2138,271,262,6.765,6.56,0.498,0.479],"holzv9":[3363,2138,271,262,6.765,6.56,0.498,0.479],"holzv10":[3640,2138,271,262,6.765,6.56,0.498,0.479],"holzv11":[6,2409,271,262,6.765,6.56,0.498,0.479],"holzv12":[283,2409,271,262,6.765,6.56,0.498,0.479],"holzv13":[560,2409,271,262,6.765,6.56,0.498,0.479],"holzv14":[837,2409,271,262,6.765,6.56,0.498,0.479],"stahlv0":[1114,2409,270,262,6.742,6.56,0.5,0.479],"stahlv1":[1390,2409,270,262,6.742,6.56,0.5,0.479],"stahlv2":[1666,2409,270,262,6.742,6.56,0.5,0.479],"stahlv3":[1942,2409,270,262,6.742,6.56,0.5,0.479],"stahlv4":[2218,2409,270,262,6.742,6.56,0.5,0.479],"stahlv5":[2494,2409,270,262,6.742,6.56,0.5,0.479],"stahlv6":[2770,2409,270,262,6.742,6.56,0.5,0.479],"stahlv7":[3046,2409,270,262,6.742,6.56,0.5,0.479],"stahlv8":[3322,2409,270,262,6.742,6.56,0.5,0.479],"stahlv9":[3598,2409,270,262,6.742,6.56,0.5,0.479],"stahlv10":[6,2677,270,262,6.742,6.56,0.5,0.479],"stahlv11":[282,2677,270,262,6.742,6.56,0.5,0.479],"stahlv12":[558,2677,270,262,6.742,6.56,0.5,0.479],"stahlv13":[834,2677,270,262,6.742,6.56,0.5,0.479],"stahlv14":[1110,2677,270,262,6.742,6.56,0.5,0.479],"laub0":[1386,2677,240,248,6.001,6.2,0.5,0.985],"laub1":[1632,2677,255,248,6.364,6.2,0.5,0.985],"laub2":[1893,2677,218,248,5.455,6.2,0.5,0.985],"herbst3":[2117,2677,229,248,5.726,6.2,0.5,0.985],"laub4":[2352,2677,219,248,5.464,6.2,0.5,0.985],"herbst4":[2577,2677,246,248,6.159,6.2,0.5,0.985],"herbst5":[2829,2677,182,248,4.551,6.2,0.5,0.985],"herbst6":[3017,2677,255,248,6.38,6.2,0.5,0.985],"herbst7":[3278,2677,280,248,6.997,6.2,0.5,0.985],"saege":[3564,2677,352,237,8.8,5.932,0.5,1.034,0.6531,1.0339,0.2211,0.6974],"alphuette":[6,2945,352,227,8.8,5.682,0.5,0.982,0.6684,0.9816,0.154,0.6526],"bagger2":[364,2945,313,224,7.819,5.61,0.258,0.97],"bagger0":[683,2945,328,221,8.2,5.524,0.245,0.97],"hallenbad":[1017,2945,416,215,10.4,5.379,0.5,0.97,0.5834,0.97,0.1689,0.2541],"laub5":[1439,2945,261,200,6.527,5,0.5,0.985],"haufen":[1706,2945,296,177,7.4,4.417,0.5,0.82],"bagger1":[2008,2945,322,157,8.057,3.924,0.25,0.97],"herbst8":[2336,2945,150,136,3.761,3.4,0.5,0.985],"kuh01":[2492,2945,172,131,4.3,3.269,0.45,0.93],"kuh11":[2670,2945,172,131,4.3,3.273,0.45,0.93],"kuh00":[2848,2945,172,129,4.3,3.231,0.45,0.93],"kuh10":[3026,2945,172,128,4.3,3.195,0.45,0.93],"kuh21":[3204,2945,172,125,4.3,3.129,0.45,0.93],"kuh20":[3382,2945,172,123,4.3,3.063,0.45,0.93],"kuh02":[3560,2945,172,120,4.3,3.002,0.45,0.93],"kuh12":[3738,2945,172,120,4.3,2.993,0.45,0.93],"kuh22":[3916,2945,172,117,4.3,2.933,0.45,0.93],"dunst":[6,3178,96,96,1,1,0.5,0.5],"schein":[108,3178,96,96,1,1,0.5,0.5],"leut32":[210,3178,51,91,1.267,2.266,0.5,0.985],"leut22":[267,3178,51,90,1.27,2.24,0.5,0.985],"leut02":[324,3178,51,89,1.267,2.222,0.5,0.985],"leut12":[381,3178,50,88,1.259,2.196,0.5,0.985],"leut01":[437,3178,52,87,1.289,2.182,0.5,0.985],"leut21":[495,3178,54,86,1.358,2.149,0.5,0.985],"leut11":[555,3178,53,85,1.322,2.123,0.5,0.985],"stuecke":[614,3178,320,85,8,2.116,0.5,0.5],"busch0":[940,3178,92,84,2.299,2.1,0.5,0.985],"busch1":[1038,3178,100,84,2.504,2.1,0.5,0.985],"busch2":[1144,3178,95,84,2.37,2.1,0.5,0.985],"leut20":[1245,3178,33,84,0.827,2.101,0.5,0.985],"leut30":[1284,3178,33,84,0.827,2.098,0.5,0.985],"ast":[1323,3178,104,84,2.6,2.091,0.5,0.6],"leut00":[1433,3178,33,83,0.835,2.079,0.5,0.985],"leut31":[1472,3178,55,83,1.376,2.087,0.5,0.985],"tisch":[1533,3178,84,82,2.1,2.039,0.5,0.6],"leut10":[1623,3178,31,80,0.765,2.006,0.5,0.985],"stein4":[1660,3178,80,73,2.0,1.824,0.5,0.86],"stein3":[1746,3178,80,72,2.0,1.801,0.5,0.86],"stein12":[1832,3178,80,72,2.0,1.808,0.5,0.86],"stein9":[1918,3178,80,71,2.0,1.779,0.5,0.86],"stein13":[2004,3178,80,71,2.0,1.773,0.5,0.86],"stein1":[2090,3178,80,70,2.0,1.754,0.5,0.86],"stein6":[2176,3178,80,70,2.0,1.738,0.5,0.86],"stein15":[2262,3178,80,70,2.0,1.739,0.5,0.86],"stein5":[2348,3178,80,69,2.0,1.733,0.5,0.86],"stein10":[2434,3178,80,69,2.0,1.72,0.5,0.86],"stein11":[2520,3178,80,69,2.0,1.713,0.5,0.86],"stein0":[2606,3178,80,68,2.0,1.709,0.5,0.86],"stein8":[2692,3178,80,68,2.0,1.695,0.5,0.86],"stein7":[2778,3178,80,67,2.0,1.683,0.5,0.86],"stein14":[2864,3178,80,66,2.0,1.659,0.5,0.86],"stein2":[2950,3178,80,65,2.0,1.618,0.5,0.86],"strich":[3036,3178,8,64,0.125,1,0.5,0.5],"stamm1":[3050,3178,320,59,8,1.479,0.5,0.5],"kiste":[3376,3178,60,57,1.5,1.436,0.5,0.6],"gras":[3442,3178,60,54,1.5,1.346,0.5,0.93],"sack12":[3508,3178,102,53,2.55,1.331,0.5,0.5],"sack14":[3616,3178,102,53,2.55,1.315,0.5,0.5],"sack4":[3724,3178,102,52,2.55,1.309,0.5,0.5],"stamm0":[6,3280,320,52,8,1.296,0.5,0.5],"sack3":[332,3280,102,51,2.55,1.269,0.5,0.5],"sack5":[440,3280,102,51,2.55,1.263,0.5,0.5],"sack10":[548,3280,102,50,2.55,1.256,0.5,0.5],"sack0":[656,3280,102,49,2.55,1.219,0.5,0.5],"sack1":[764,3280,102,49,2.55,1.219,0.5,0.5],"sack8":[872,3280,102,49,2.55,1.231,0.5,0.5],"sack11":[980,3280,102,49,2.55,1.226,0.5,0.5],"fass":[1088,3280,56,48,1.4,1.194,0.5,0.6],"farn":[1150,3280,68,48,1.7,1.203,0.5,0.8],"sack7":[1224,3280,102,47,2.55,1.17,0.5,0.5],"sack15":[1332,3280,102,47,2.55,1.18,0.5,0.5],"sack2":[1440,3280,102,46,2.55,1.155,0.5,0.5],"sack6":[1548,3280,102,46,2.55,1.141,0.5,0.5],"sack9":[1656,3280,102,46,2.55,1.141,0.5,0.5],"sack13":[1764,3280,102,46,2.55,1.139,0.5,0.5],"pfosten":[1872,3280,12,46,0.291,1.15,0.5,0.96],"stuhl":[1890,3280,60,42,1.5,1.046,0.5,0.6],"bluete1":[1956,3280,60,40,1.5,1.011,0.5,0.9],"brocken0":[2022,3280,40,40,1,1,0.5,0.5],"brocken1":[2068,3280,40,40,1,1,0.5,0.5],"brocken2":[2114,3280,40,40,1,1,0.5,0.5],"brocken3":[2160,3280,40,40,1,1,0.5,0.5],"bluete0":[2206,3280,60,39,1.5,0.975,0.5,0.9],"tropfen":[2272,3280,32,32,1,1,0.5,0.5],"blatt":[2310,3280,32,32,1,1,0.5,0.5],"latte":[2348,3280,128,19,3.2,0.472,0.5,0.5],"voll":[2482,3280,12,12,1,1,0.5,0.5]}};
  const canvas = document.createElement("canvas"); canvas.className = "hws-canvas"; let gl = null;
  try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !api.immer }); } catch { gl = null; }
  if (!gl) return null;
  // Rechnet der Hauptprozessor die Grafik, käme das Bild nicht nach.
  const karte = String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)); if (!api.immer && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(karte)) return null;
  const halb = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

  // ---------------------------------------------------------------------------
  // Programme
  // ---------------------------------------------------------------------------
  const KOPF = "#version 300 es\nprecision highp float;precision highp sampler2D;\n", VOLL = KOPF + "const vec2 E[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));void main(){gl_Position=vec4(E[gl_VertexID],0.,1.);}";
  function programm(vs, fs) {
    const p = gl.createProgram(); for (const [a, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(a); gl.shaderSource(s, q); gl.compileShader(s); gl.attachShader(p, s); p.s = (p.s || []).concat(s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(p.s.map((s) => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i += 1) { const q = gl.getActiveUniform(p, i), name = q.name.replace("[0]", ""); u[name] = gl.getUniformLocation(p, q.name); } return { p, u };
  }
  // Glattes Nachsehen zwischen den Rasterpunkten (kubisch, aus vier linearen Proben)
  const KUBISCH = `vec4 kub(sampler2D t,vec2 uv){vec2 g=vec2(textureSize(t,0)),p=uv*g-.5,f=fract(p),i=p-f,f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,c=(i+w1/a-.5)/g,d=(i+w3/b+1.5)/g;return a.y*(a.x*texture(t,c)+b.x*texture(t,vec2(d.x,c.y)))+b.y*(a.x*texture(t,vec2(c.x,d.y))+b.x*texture(t,d));}`;
  // Vom Bildpunkt (CSS, y nach unten) in die Welt: quer zum Tal, das Tal hinunter ab der Kamera
  const ORT = `uniform vec4 uOrt;uniform vec2 uCss;uniform float uQuer;uniform vec3 uZoom;uniform vec2 uPix;vec2 css(){return(vec2(gl_FragCoord.x,uPix.y-gl_FragCoord.y)*uCss/uPix-uZoom.yz)/uZoom.x;}vec2 welt(vec2 p){return uQuer>.5?vec2((p.y-uOrt.x)/uOrt.z,(p.x-uOrt.y)/uOrt.z):vec2((p.x-uOrt.x)/uOrt.z,(p.y-uOrt.y)/uOrt.z);}vec2 schirm(vec2 g){return uQuer>.5?g.yx:g;}`;
  const RAUSCH = `float hz(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;
  // Wellen und Rauschen, kachelbar: rg die Neigung, b die Höhe, a weiches Rauschen
  const FS_WELLE = KOPF + RAUSCH + `out vec4 o;const mat2 M=mat2(2.,1.,-1.,2.);vec2 gr(vec2 p,float k,float s){float a=hz(mod(p,k)+s*17.)*6.2832;return vec2(cos(a),sin(a));}
float n(vec2 p,float k,float s){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return .5+.72*mix(mix(dot(gr(i,k,s),f),dot(gr(i+vec2(1.,0.),k,s),f-vec2(1.,0.)),u.x),mix(dot(gr(i+vec2(0.,1.),k,s),f-vec2(0.,1.)),dot(gr(i+1.,k,s),f-1.),u.x),u.y);}
float fbm(vec2 u,float k,float s){float a=.52,r=0.;vec2 p=u*k;for(int i=0;i<5;i++){r+=a*n(p,k,s+float(i));p=M*p;a*=.48;}return r;}
float w(vec2 u){vec2 p=u*5.;p+=.55*vec2(n(p*2.,10.,71.)-.5,n(p*2.,10.,72.)-.5);float r=0.,a=.56;for(int i=0;i<4;i++){float q=abs(2.*n(p,5.,20.+float(i))-1.);r+=a*(1.-sqrt(q*q+.05));p=M*p;a*=.36;}return r;}
void main(){vec2 u=gl_FragCoord.xy/512.;float e=1./512.,h=w(u);vec2 g=vec2(w(u+vec2(e,0.))-w(u-vec2(e,0.)),w(u+vec2(0.,e))-w(u-vec2(0.,e)))/(2.*e)/20.;o=vec4(clamp(g*.5+.5,0.,1.),clamp(h,0.,1.),clamp((fbm(u,4.,40.)-.5)*1.25+.5,0.,1.));}`;
  // Der Boden eines Tals, einmal gemalt: Wiese, Hang, Erde, Kies, Schnee. a: wie hoch das Korn steht (daran bricht das Ufer)
  const LICHT = "const vec3 LI=vec3(-.545,-.42,.726);";
  const FS_BODEN = KOPF + ORT + KUBISCH + LICHT + `uniform sampler2D uH,uW,uWiese,uHerbst,uFrueh,uErde,uKies;uniform vec3 uGr;uniform vec2 uGrenze;uniform vec4 uArt[3];uniform vec3 uTon[3];out vec4 o;
vec3 kachel(sampler2D t,vec2 u){float k=texture(uW,u*.11).a*9.+texture(uW,u*.37+.3).a*2.,i=floor(k),f=k-i;vec2 x=dFdx(u),y=dFdy(u),a=sin(vec2(3.,7.)*i)*.5,b=sin(vec2(3.,7.)*(i+1.))*.5;vec3 c=textureGrad(t,u+a,x,y).rgb,d=textureGrad(t,u+b,x,y).rgb;c=mix(c,d,smoothstep(.2,.8,f-.1*dot(c-d,vec3(1.))));return c;}
vec4 hoe(vec2 w){return kub(uH,vec2((w.x+uGr.x)/(float(${B})+2.*uGr.x),(w.y+uGr.y)/uGr.z));}
void main(){vec2 p=css(),w=welt(p),c=p/uOrt.z;vec4 H=hoe(w);float v=H.r,e=.22;vec2 g=vec2(hoe(w+vec2(e,0.)).r-hoe(w-vec2(e,0.)).r,hoe(w+vec2(0.,e)).r-hoe(w-vec2(0.,e)).r)/(2.*e);
float q=0.;for(int i=0;i<8;i++){float a=float(i)*.785;q+=hoe(w+vec2(cos(a),sin(a))*1.5).r;}q=q/8.-v;
float n1=texture(uW,c/46.).a,n2=texture(uW,c/17.+.37).a,n3=texture(uW,c/5.3+.71).a,n4=texture(uW,c/2.1+.13).b;
float a0=1.-smoothstep(-5.,5.,w.y-uGrenze.x),a2=smoothstep(-5.,5.,w.y-uGrenze.y),a1=1.-a0-a2;vec4 art=uArt[0]*a0+uArt[1]*a1+uArt[2]*a2;vec3 ton=uTon[0]*a0+uTon[1]*a1+uTon[2]*a2;
vec3 gr=kachel(uWiese,c/21.)*art.x+kachel(uHerbst,c/19.)*art.y+kachel(uFrueh,c/18.)*art.z;gr=mix(vec3(dot(gr,vec3(.3,.5,.2))),gr,.84);gr*=ton*(.80+.42*n1)*mix(vec3(.86,.97,.92),vec3(1.12,1.04,.90),smoothstep(.3,.68,n2));
vec3 er=kachel(uErde,c/12.)*vec3(1.05,1.12,1.18),ki=kachel(uKies,c/9.)*.98;float korn=dot(gr,vec3(.4));
float wald=smoothstep(.55,1.35,v+(n3-.5)*.7);gr=mix(gr,gr*vec3(.50,.50,.46)+er*.16,wald*.85);
float t=-v+(n3-.5)*.34+(n4-.5)*.10,weg=H.g,bett=H.b;
float gart=clamp(-weg,0.,1.);weg=max(weg,0.);float ke=mix(smoothstep(.15,.30,t),smoothstep(.03,.17,t),weg)*(1.-gart);vec3 col=mix(gr,er*mix(1.,1.16,weg),ke);korn=mix(korn,dot(er,vec3(.5)),ke);
float kk=smoothstep(.24,.50,t)*max(bett,H.a*0.);vec3 kz=ki*(.74+.5*n4*.6);float lum=dot(ki,vec3(.33));col=mix(col,kz,kk);korn=mix(korn,lum*1.15,kk);
float wk=smoothstep(.25,.75,H.a+(n4-.5)*.5)*(1.-ke);vec3 sp=mix(er*1.5+.1,ki*1.06,.62);col=mix(col,sp*vec3(1.03,.99,.90),wk*.86);korn=mix(korn,lum,wk);
vec3 N=vec3(-schirm(g)*1.15,1.);
if(art.w>.01){float s=(n2*1.1+n3*.35+min(.5,v*.3)-.62)*4.2;s-=max(0.,-.1-v)*12.;s*=1.-wk*.7;s=clamp(s,0.,1.)*art.w;float z=smoothstep(.10,.55,s);N.xy+=vec2(dFdx(s),-dFdy(s))*-1.1*(1.-z)*2.+(texture(uW,c/3.).rg-.5)*.5*z;col=mix(col,vec3(.90,.93,.97),z);korn=mix(korn,.55,z);}
N=normalize(N);float d=max(0.,dot(N,LI))/LI.z,ao=clamp(1.-max(0.,q)*.62,.5,1.05);
vec3 li=vec3(.40,.45,.54)*ao+vec3(.66,.60,.49)*min(pow(d,1.25),1.22)*mix(ao,1.,.4);o=vec4(col*li*1.06,clamp(korn,0.,1.));}`;
  // Was die Sonne nicht erreicht: das Gelände selbst; Bäume und Häuser kommen als Umrisse dazu.
  const FS_SCHATTEN = KOPF + ORT + `uniform sampler2D uH;uniform vec3 uGr;out vec4 o;float h(vec2 w){return texture(uH,vec2((w.x+uGr.x)/(float(${B})+2.*uGr.x),(w.y+uGr.y)/uGr.z)).r;}
void main(){vec2 w=welt(css()),l=schirm(vec2(-.79,-.61));float a=h(w),s=0.;for(int i=1;i<14;i++){float d=float(i)*.3;s=max(s,(h(w+l*d)-a-d*.95)*2.4);}o=vec4(vec3(1.-clamp(s,0.,1.)*.9),1.);}`;
  const FS_WEICH = KOPF + `uniform sampler2D uT;uniform vec2 uR;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/vec2(textureSize(uT,0));o=texture(uT,u)*.28+(texture(uT,u+uR)+texture(uT,u-uR))*.22+(texture(uT,u+uR*2.1)+texture(uT,u-uR*2.1))*.14;}`;
  // Schaum: entsteht, wo es stürzt und schiesst, treibt mit dem Wasser und vergeht.
  const FS_SCHAUM = KOPF + `uniform sampler2D uS,uA,uC,uW;uniform vec2 uG;uniform float uDt,uT,uTr;out vec4 o;float sp(vec2 u){vec4 a=texture(uA,u);return a.y>.02?a.x/a.y:-9.;}
void main(){vec2 u=gl_FragCoord.xy/vec2(textureSize(uS,0)),e=1./uG;vec4 a=texture(uA,u);vec2 v=a.y>.02?a.zw/a.y:vec2(0.);float f=texture(uS,u-v*uDt/uG).r;if(a.y<.05){o=vec4(f*.6);return;}
float l=a.x/a.y,x0=sp(u-vec2(e.x,0.)),x1=sp(u+vec2(e.x,0.)),y0=sp(u-vec2(0.,e.y)),y1=sp(u+vec2(0.,e.y));vec2 g=vec2((x1>-5.?x1:l)-(x0>-5.?x0:l),(y1>-5.?y1:l)-(y0>-5.?y0:l))*.5;float s=length(v),st=length(g),rand=1.-smoothstep(.5,.98,a.y);
float q=smoothstep(.12,.50,st)*.86*smoothstep(1.5,6.,s)+smoothstep(mix(9.,4.5,uTr),mix(24.,16.,uTr),s)*mix(.5,.5,uTr)+texture(uC,u).r*.9+rand*smoothstep(2.5,8.,s)*.26+texture(uC,u).g;vec2 w=u*uG;
q*=.25+1.5*smoothstep(.32,.68,texture(uW,w/6.-vec2(uT*.11,uT*.23)).b)*(.6+.8*texture(uW,w/15.+vec2(uT*.05,-uT*.07)).a);q=min(q,1.);
f=q>f?mix(f,q,1.-exp(-uDt*7.)):f*exp(-uDt*mix(1.15,.62,uTr));o=vec4(f);}`;
  const FS_BILD = KOPF + ORT + KUBISCH + LICHT + RAUSCH + `uniform sampler2D uH,uA,uE,uS,uG,uSch,uW,uErde,uSchaum;uniform vec3 uGr;uniform vec2 uDa;uniform float uT,uTr,uRegen,uNacht,uDunkel,uHoch;uniform vec3 uTief,uFarbe;out vec4 o;
vec2 dh(vec2 w){return vec2((w.x+uGr.x)/(float(${B})+2.*uGr.x),(w.y+uGr.y)/uGr.z);}vec2 dd(vec2 w){return vec2((w.x+1.)/float(${P}),(w.y+uDa.x)/uDa.y);}
vec3 himmel(vec3 r){vec3 a=mix(vec3(.80,.86,.90),vec3(.36,.55,.78),clamp(r.z*1.15-.1,0.,1.));return mix(a,vec3(.60,.63,.66),uDunkel);}
void main(){vec2 p=css(),w=welt(p),c=p/uOrt.z,su=vec2(p.x/uCss.x,1.-p.y/uCss.y),ud=dd(w),uh=dh(w);float px=uCss.x/uPix.x/uZoom.x/uOrt.z;
vec4 G=texture(uG,su),D=kub(uE,ud),A=kub(uA,ud);float sch=texture(uSch,su).r,wo=texture(uW,c/60.+vec2(uT*.006,uT*.002)).a;sch*=1.-.55*smoothstep(.50,.66,wo)*(1.-uDunkel);
// Schatten der Dämme
vec2 lw=schirm(vec2(-.79,-.61));float es=0.;for(int i=1;i<6;i++)es=max(es,texture(uE,dd(w+lw*float(i)*.5)).r);
float h=kub(uH,uh).r,e=D.r,ges=h+e;if(es>.06){float s=0.;for(int i=1;i<9;i++){float d=float(i)*.34;vec2 q=w+lw*d;s=max(s,(texture(uH,dh(q)).r+texture(uE,dd(q)).r-ges-d*.72)*3.);}sch*=1.-.86*clamp(s,0.,1.);}
vec3 dun=mix(vec3(.47,.53,.66),vec3(.66,.70,.76),uDunkel),hell=mix(vec3(1.),vec3(.93,.95,.98),uDunkel);
vec3 col=G.rgb;float korn=G.a;
// Nasser Boden
float fe=smoothstep(.15,.9,D.a+(texture(uW,c/4.3).a-.5)*.9)*step(.01,D.a);col*=mix(1.,.56,fe);col+=fe*himmel(vec3(0.,0.,1.))*.05*smoothstep(.5,.62,texture(uW,c/3.1).b);
// Die Erde des Damms
float ae=0.;if(e>.015){vec2 t=c/9.;vec3 et=texture(uErde,t).rgb,e2=texture(uErde,t*.41+.37).rgb;et=et*(.55+1.05*dot(e2,vec3(.62)))*uFarbe;float lu=dot(et,vec3(.5));float eh=e+(lu-.36)*.55*smoothstep(0.,.4,e);ae=smoothstep(.05,.16,eh);if(ae>0.){
float k=.24;vec2 x=vec2(k,0.),y=vec2(0.,k);float hx=kub(uE,dd(w+x)).r+texture(uH,dh(w+x)).r-kub(uE,dd(w-x)).r-texture(uH,dh(w-x)).r,hy=kub(uE,dd(w+y)).r+texture(uH,dh(w+y)).r-kub(uE,dd(w-y)).r-texture(uH,dh(w-y)).r;vec2 g=schirm(vec2(hx,hy)/(2.*k));
float b=.06;float l1=dot(texture(uErde,t+vec2(b,0.)/9.).rgb,vec3(.5)),l2=dot(texture(uErde,t+vec2(0.,b)/9.).rgb,vec3(.5));g+=vec2(l1-lu,l2-lu)*1.1*(1.-.6*D.b);
vec3 N=normalize(vec3(-g*.85,1.));float d=max(0.,dot(N,LI))/LI.z;float na=clamp(D.g,0.,1.);vec3 ec=et*(vec3(.40,.44,.52)+vec3(.74,.66,.54)*pow(d,1.3))*1.5;ec*=mix(1.,.5,na);vec3 R=reflect(vec3(0.,-.5,-.866),N);ec+=na*pow(max(0.,dot(R,LI)),12.)*.22;col=mix(col,ec,ae);korn=mix(korn,lu,ae);}}
vec3 trocken=col*mix(dun,hell,sch);o=vec4(trocken,1.);
if(A.y>.015){float le=A.x/A.y,t=le-ges-(korn-.42)*.13*(1.-.5*ae);t*=smoothstep(.02,.22,A.y);if(t>.001){
vec2 z1=vec2(1.5,.5)/vec2(float(${P}),uDa.y),z2=vec2(-.5,1.5)/vec2(float(${P}),uDa.y);vec4 AA=A*1.2+texture(uA,ud+z1)+texture(uA,ud-z1)+texture(uA,ud+z2)+texture(uA,ud-z2);vec2 v=schirm(AA.zw/AA.y);float s=length(v),f1=fract(uT*2.),f2=fract(uT*2.+.5),g1=1.-abs(f1*2.-1.),g2=1.-g1,i1=floor(uT*2.),i2=floor(uT*2.+.5);vec2 s1=v*(f1-.5)*.44,s2=v*(f2-.5)*.44,o1=vec2(i1*.37,i1*.71),o2=vec2(i2*.37+.5,i2*.71+.2);
vec2 q1=c-s1,q2=c-s2;float wz=mix(6.5,12.5,uTr);vec2 wn=(texture(uW,q1/wz+o1).rg-.5)*g1+(texture(uW,q2/wz+o2).rg-.5)*g2;wn+=((texture(uW,q1/2.9+o2).rg-.5)*g1+(texture(uW,q2/2.9+o1).rg-.5)*g2)*mix(.5,.20,uTr);float tn=texture(uW,q1/23.+o1).a*g1+texture(uW,q2/23.+o2).a*g2;
vec2 gl=vec2(dFdx(le),-dFdy(le))/px;float seicht=smoothstep(.02,.45,t),am=(.30+min(1.15,s*.08))*mix(1.,1.15,uTr)*seicht;
if(uRegen>.3){vec2 z=c*1.15,id=floor(z),fr=fract(z)-.5;float r0=hz(id),ph=fract(uT*(1.1+r0*.7)+r0*7.);vec2 of=(vec2(hz(id+3.1),hz(id+7.7))-.5)*.55;vec2 dr=fr-of;float ab=length(dr),ri=exp(-pow((ab-ph*.38)*26.,2.))*(1.-ph)*step(r0,uRegen*.8);wn+=dr/max(ab,.02)*ri*.28;}
vec3 N=normalize(vec3(-wn*am*2.3-clamp(gl,-.9,.9)*.85,1.));
// Was darunter liegt, gebrochen und vom Wasser gefärbt
vec2 br=N.xy*min(t,.9)*.55/uCss*uOrt.z;vec4 U=texture(uG,su+vec2(br.x,-br.y));vec3 un=mix(U.rgb,col,ae)*mix(dun,hell,sch)*mix(.92,.74,min(1.,t*4.));
vec3 sig=mix(vec3(1.55,.56,.54),vec3(3.4,3.7,4.6),uTr)*1.25,tr=exp(-sig*t);float di=max(0.,dot(N,LI))/LI.z;vec3 str=uTief*(1.+(tn-.5)*mix(.25,.62,uTr))*(mix(vec3(.50,.56,.66),vec3(.50,.53,.58),uDunkel)+vec3(.60,.56,.50)*di*mix(.35,1.,sch));
vec3 wa=un*tr+str*(1.-exp(-t*mix(1.05,5.2,uTr)));
// Himmel und Glanz
vec3 V=vec3(0.,.5,.866);float fr=.03+.97*pow(1.-max(0.,dot(N,V)),4.2);vec3 R=reflect(-V,N);wa=mix(wa,himmel(R),clamp(fr*1.15,0.,.62)*seicht);float gz=pow(max(0.,dot(R,normalize(vec3(-.38,-.62,.68)))),60.);wa+=vec3(1.,.96,.86)*gz*mix(.55,.2,uTr)*sch*(1.-.72*uDunkel)*seicht;
// Schaum
float F=kub(uS,ud).r;vec3 P1=texture(uSchaum,q1/11.5+o1).rgb,P2=texture(uSchaum,q2/11.5+o2).rgb;float fp=P1.r*g1+P2.r*g2;float f3=texture(uSchaum,(c-s1*.5)/3.7+o2).r*g1+texture(uSchaum,(c-s2*.5)/3.7+o1).r*g2;fp=clamp((fp*.84+f3*.20-.10)*1.3,0.,1.);
float uf=(1.-smoothstep(.0,.085,t))*(.20+min(.55,s*.07));float fm=max(F*1.02,uf);float fo=smoothstep(.98-fm*1.04,1.62-fm*.98,fp+.34*fm);fo*=mix(.5,.38,uTr)+mix(.5,.62,uTr)*fo;vec3 fc=mix(vec3(.96,.975,.98),vec3(.90,.865,.79),uTr)*(mix(vec3(.60,.66,.74),vec3(.80,.82,.84),uDunkel)+vec3(.50,.46,.40)*di*mix(.3,1.,sch))*(.58+.52*fp);
wa=mix(wa,fc,clamp(fo,0.,.96));float al=smoothstep(0.,mix(.05,.11,uTr),t);o.rgb=mix(trocken*mix(1.,.6,smoothstep(0.,.4,al)),wa,al);}}
}`;
  // Alles, was steht, schwimmt und fliegt: Bilder aus dem Atlas. aW/aL: Was unter der Wasserlinie liegt, wird nass.
  const VS_STUECK = KOPF + `layout(location=0)in vec2 aP;layout(location=1)in vec2 aT;layout(location=2)in vec4 aF;layout(location=3)in vec4 aW;layout(location=4)in float aL;uniform vec3 uZoom;uniform vec2 uCss;out vec2 t;out vec4 f;out vec4 w;flat out float l;void main(){t=aT;f=aF;w=aW;l=aL;vec2 p=(aP*uZoom.x+uZoom.yz)/uCss*2.-1.;gl_Position=vec4(p.x,-p.y,0.,1.);}`;
  const FS_STUECK = KOPF + `uniform sampler2D uAt,uW,uSchaum;uniform vec3 uNass;uniform float uT;in vec2 t;in vec4 f;in vec4 w;flat in float l;out vec4 o;void main(){vec4 c=texture(uAt,t);c*=vec4(f.rgb,1.)*f.a;if(l>0.){float h=w.y-(w.x<0.?-w.x*w.z:w.x*w.w),d=h-l+.05*sin(w.x*4.+uT*3.)+.03*sin(w.x*9.-uT*4.3);float u=smoothstep(.07,-.07,d);vec2 z=vec2(w.x-uT*.9,w.y*1.6);float wl=texture(uW,z/7.).b,sm=smoothstep(.34,.8,texture(uSchaum,z/9.).r);vec3 nc=uNass*(.62+.62*wl)+sm*.22;c.rgb=mix(c.rgb,nc*c.a,u*(.66+.32*smoothstep(0.,-.7,d)));c.rgb+=(vec3(.86,.87,.85)*c.a-c.rgb)*exp(-d*d*130.)*.62;c.rgb*=1.-.28*smoothstep(.5,.0,d)*(1.-u);}if(l<-1.5)c.a=0.;o=c;}`;
  // Schatten: nur der Umriss, schwarz
  const FS_UMRISS = KOPF + `uniform sampler2D uAt;in vec2 t;in vec4 f;out vec4 o;void main(){o=vec4(0.,0.,0.,texture(uAt,t,1.).a*f.a);}`;
  // Nebel zwischen den Tälern und an den Enden breiter Schirme, dazu der Blitz
  const FS_NEBEL = KOPF + ORT + `uniform sampler2D uW;uniform float uN,uT,uBlitz;uniform vec2 uEnde;out vec4 o;void main(){vec2 p=css(),c=p/uCss.y,w=welt(p);float a=texture(uW,c*.55+vec2(uT*.012,uT*.004)).a*.6+texture(uW,c*1.3-vec2(uT*.02,-uT*.01)).a*.4;float r=max(smoothstep(uEnde.x+9.,uEnde.x-9.,w.y+(a-.5)*26.),smoothstep(uEnde.y-9.,uEnde.y+9.,w.y+(a-.5)*26.));
float n=clamp(smoothstep(0.,1.,(uN*1.9-.95)+a*1.1*step(.001,uN))*step(.001,uN)+r*.94,0.,1.);n=max(n,smoothstep(.72,1.,uN));vec2 z=vec2(-.028,-.04);float b=texture(uW,(c+z)*.55+vec2(uT*.012,uT*.004)).a*.6+texture(uW,(c+z)*1.3-vec2(uT*.02,-uT*.01)).a*.4,li=clamp(.52+(a-b)*2.3+(a-.5)*.55,0.,1.);vec3 f=mix(vec3(.56,.61,.67),vec3(.93,.93,.92),li);o=vec4(f*n+uBlitz*vec3(.86,.9,1.),n);}`;
  const FS_TON = KOPF + `uniform vec3 uF;uniform vec2 uPix;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/uPix-.5;o=vec4(uF*(1.-dot(u,u)*.34),1.);}`;

  // ---------------------------------------------------------------------------
  // Texturen und Zielbilder
  // ---------------------------------------------------------------------------
  const tex = (o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const w = o.kachel ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; };
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  function bildTex(bild, kachel) { const t = tex({ kachel, mip: true }); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !kachel); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bild); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); if (aniso && kachel) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  const weg = (...l) => { for (const z of l) if (z) { if (z.t) gl.deleteTexture(z.t); if (z.f) gl.deleteFramebuffer(z.f); } };
  function ziel(w, h, fein = false, kachel = false) {
    const t = tex({ kachel, mip: kachel }); if (fein && halb) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h };
  }
  const PR = {}; let leer = null, puffer = null, bilder = null, welle = null, bereit = false;
  const V = new Float32Array(9000 * 4 * 13); let q = 0;
  function anlegen() {
    Object.assign(PR, { welle: programm(VOLL, FS_WELLE), boden: programm(VOLL, FS_BODEN), schatten: programm(VOLL, FS_SCHATTEN), weich: programm(VOLL, FS_WEICH), schaum: programm(VOLL, FS_SCHAUM), bild: programm(VOLL, FS_BILD), stueck: programm(VS_STUECK, FS_STUECK), umriss: programm(VS_STUECK, FS_UMRISS), nebel: programm(VOLL, FS_NEBEL), ton: programm(VOLL, FS_TON) });
    leer = gl.createVertexArray(); const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); let o = 0; [2, 2, 4, 4, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); o += n * 4; });
    const I = new Uint16Array(9000 * 6); for (let i = 0; i < 9000; i += 1) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); puffer = { vao, vb };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); welle = ziel(512, 512, false, true); gl.bindFramebuffer(gl.FRAMEBUFFER, welle.f); voll(PR.welle, 512, 512); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, welle.t); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setz(p, o) { const { u } = p; for (const n in o) { const l = u[n], v = o[n]; if (!l) continue; if (typeof v === "number") gl.uniform1f(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 4) gl.uniform4fv(l, v); else if (v.length === 9) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } }
  function texturen(p, o) { let i = 0; for (const n in o) { if (!p.u[n]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, o[n]); gl.uniform1i(p.u[n], i); i += 1; } gl.activeTexture(gl.TEXTURE0); }
  function voll(p, w, h, uni, tx) { gl.useProgram(p.p); gl.viewport(0, 0, w, h); if (uni) setz(p, uni); if (tx) texturen(p, tx); gl.bindVertexArray(leer); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---------------------------------------------------------------------------
  // Der Stapel der Bildstücke
  // ---------------------------------------------------------------------------
  const WEISS = [1, 1, 1];
  // n: Name im Atlas; x, y: CSS-Punkte, wo sein Fuss steht. o: dreh, ton, deck, nass (Wasserlinie in Zellen), glut, neig (Wind), breit, hoch, um (gespiegelt)
  function st(n, x, y, gr = 1, o = LEER) {
    const T = AT.t[n]; if (!T || q >= 8990) return; const s = view.s * gr, w = T[4] * s * (o.breit || 1), h = T[5] * s * (o.hoch || 1), l = -T[6] * w, t = -T[7] * h, a = o.ton || WEISS, d = o.deck ?? 1, u0 = T[0] / AT.b, v0 = T[1] / AT.h, u1 = (T[0] + T[2]) / AT.b, v1 = (T[1] + T[3]) / AT.h, nass = o.glut ? -2 : o.nass || 0, ax = T.length > 8 ? T[8] * w + l : 0, sl = T[10] || 0, sr = T[11] || 0, z = view.s;
    const co = o.dreh ? Math.cos(o.dreh) : 1, si = o.dreh ? Math.sin(o.dreh) : 0, ne = (o.neig || 0) * h; let i = q * 52; q += 1;
    for (let k = 0; k < 4; k += 1) { const X = l + (k & 1 ? w : 0), Y = t + (k > 1 ? h : 0), m = o.um ? -X : X, N = k < 2 ? ne : 0; V[i] = x + m * co - Y * si + N; V[i + 1] = y + m * si + Y * co; V[i + 2] = k & 1 ? u1 : u0; V[i + 3] = k > 1 ? v1 : v0; V[i + 4] = a[0]; V[i + 5] = a[1]; V[i + 6] = a[2]; V[i + 7] = d; V[i + 8] = (X - ax) / z; V[i + 9] = -Y / z + (o.sockel || 0); V[i + 10] = sl; V[i + 11] = sr; V[i + 12] = nass; i += 13; }
  }
  const LEER = {};
  // Ein Umriss, auf den Boden gelegt: (ux, uy) zeigt, wohin die Spitze fällt, (bx, by), wohin die Breite läuft
  function umriss(n, x, y, gr, ux, uy, bx, by, deck) {
    const T = AT.t[n]; if (!T || q >= 8990) return; const s = view.s * gr, w = T[4] * s, h = T[5] * s, u0 = T[0] / AT.b, v0 = T[1] / AT.h, u1 = (T[0] + T[2]) / AT.b, v1 = (T[1] + T[3]) / AT.h; let i = q * 52; q += 1;
    for (let k = 0; k < 4; k += 1) { const a = ((k & 1 ? 1 : 0) - T[6]) * w, b = (T[7] - (k > 1 ? 1 : 0)) * h; V[i] = x + a * bx + b * ux; V[i + 1] = y + a * by + b * uy; V[i + 2] = k & 1 ? u1 : u0; V[i + 3] = k > 1 ? v1 : v0; V[i + 4] = V[i + 5] = V[i + 6] = 1; V[i + 7] = deck; for (let j = 8; j < 13; j += 1) V[i + j] = 0; i += 13; }
  }
  let NASS = [0.4, 0.4, 0.4];
  function raus(p = PR.stueck, zoom = [1, 0, 0]) { if (!q) return; gl.useProgram(p.p); gl.bindVertexArray(puffer.vao); gl.bindBuffer(gl.ARRAY_BUFFER, puffer.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, q * 52); setz(p, { uZoom: zoom, uCss: [view.cssW, view.cssH], uNass: NASS, uT: state.zeit % 600 }); texturen(p, { uAt: bilder.atlas, uW: welle.t, uSchaum: bilder.schaum }); gl.drawElements(gl.TRIANGLES, q * 6, gl.UNSIGNED_SHORT, 0); q = 0; }
  const MISCHEN = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };

  // ---------------------------------------------------------------------------
  // Das Tal: einmal gemalt, sobald es ins Bild kommt
  // ---------------------------------------------------------------------------
  // Je Gegend: wie viel von welcher Wiese (Sommer, Herbst, Vorfrühling), Schnee, Ton; Farbe des tiefen Wassers und der Erde
  const ART = [
    { art: [1, 0, 0, 0], ton: [1.0, 1.10, 0.98], tief: [0.23, 0.34, 0.31], erde: [0.98, 0.97, 0.92] },
    { art: [1, 0, 0, 0], ton: [0.98, 1.05, 1.02], tief: [0.23, 0.33, 0.30], erde: [1.1, 1.04, 0.98] },
    { art: [0.14, 0.86, 0, 0], ton: [1.0, 0.92, 0.86], tief: [0.21, 0.32, 0.31], erde: [1.06, 0.94, 0.84] },
    { art: [0.24, 0, 0.76, 1], ton: [1.08, 1.08, 1.04], tief: [0.24, 0.40, 0.41], erde: [0.98, 0.94, 0.92] },
    { art: [1, 0, 0, 0], ton: [0.94, 1.04, 1.0], tief: [0.19, 0.30, 0.31], erde: [1, 0.95, 0.9] },
  ], art5 = (k) => ((k % 5) + 5) % 5, artVon = (k) => ART[art5(k)];
  const BAUM = [(w, z) => (w < 0.8 ? `tanne${z % 9}` : `laub${z % 6}`), (w, z) => (w < 0.5 ? `laub${z % 6}` : `tanne${z % 9}`), (w, z) => (w < 0.8 ? `herbst${z % 8}` : `tanne${z % 9}`), (w, z) => `schnee${z % 9}`, (w, z) => `tanne${z % 9}`];
  const hausBild = (D) => (D.name === "muehle" && art5(D.k) === 3 ? "muehle-schnee" : D.name);
  let tal = null, voraus = null; // das gemalte Tal; die Höhen des nächsten, in Scheiben gerechnet
  const talSchluessel = (S, k) => `${S.W.saat}/${k}/${view.cssW}/${view.cssH}/${view.dpr}/${view.oben}`;
  const zeilenVon = (k) => { const ya = Math.floor(k * L - view.vor) - 2, yb = Math.ceil(k * L + view.nach) + 3; return [ya, yb]; };
  function hoehen(W, k, auftrag, bis = 1e9) {
    const [ya, yb] = zeilenVon(k), rand = view.rand + 1, w = (B + 2 * rand) * FH, h = (yb - ya) * FH; if (!auftrag) auftrag = { ya, yb, rand, w, h, y: ya, F: new Float32Array(w * h * 4) };
    for (let n = 0; auftrag.y < yb && n < bis; n += 1) { const a = auftrag.y, t = Math.floor(a / L), e = Math.min(yb, (t + 1) * L, a + 12), stoff = new Uint8Array((e - a) * FH * w), b = kern.boden(W, t, FH, rand, a - t * L, e - t * L, stoff), o = (a - ya) * FH * w * 4; for (let i = 0; i < b.length; i += 1) { const m = stoff[i]; auftrag.F[o + i * 4] = b[i]; auftrag.F[o + i * 4 + 1] = m === 1 ? 1 : 0; auftrag.F[o + i * 4 + 2] = m > 1 ? 1 : 0; } auftrag.y = e; }
    auftrag.fertig = auftrag.y >= yb; if (auftrag.fertig) for (let t = Math.floor(ya / L); t <= Math.floor(yb / L); t += 1) for (const D of kern.abschnitt(W, t).dinge) if (D.art === "haus") { const [hx, hy] = kern.hausOrt(D), a = D.insel ? 5.2 : K.GARTEN_X, b = K.GARTEN_Y, { F } = auftrag; for (let j = Math.max(0, Math.floor((hy - b - ya) * FH)); j < Math.min(h, (hy + b + 2 - ya) * FH); j += 1) for (let i = Math.max(0, Math.floor((hx - a + rand) * FH)); i < Math.min(w, (hx + a + 2 + rand) * FH); i += 1) { const x = ((i + 0.5) / FH - rand - hx - 0.5) / a, y = ((j + 0.5) / FH + ya - hy - 0.5) / b, r = Math.sqrt(x * x + y * y), o = (j * w + i) * 4 + 1; if (r < 1) F[o] = Math.min(F[o], -Math.min(1, (1 - r) * 5)); } } return auftrag;
  }
  function talMalen(S) {
    const k = S.k, W = S.W, schl = talSchluessel(S, k); if (tal?.schl === schl) return; const H = voraus?.schl === schl ? hoehen(W, k, voraus.H) : hoehen(W, k, null); voraus = null; weg(tal?.hoehe, tal?.boden, tal?.schatten, tal?.s0, tal?.s1); const { ya, yb, rand, w, h, F } = H, n = yb - ya, bw = canvas.width, bh = canvas.height;
    // Was auf dem Boden liegt und steht, vom Spiel gewürfelt
    const zier = []; for (let t = Math.floor(ya / L); t <= Math.floor(yb / L); t += 1) for (const d of api.zierWuerfeln(W, t)) if (d.y > ya - 2 && d.y < yb + 10) zier.push(d);
    for (const d of zier) if (d.art === "kies") { const cx = (d.x + rand) * FH, cy = (d.y - ya) * FH, r = 0.95 * FH; for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(h - 1, cy + r); j += 1) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(w - 1, cx + r); i += 1) { const e = 1 - Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / r; if (e > 0) { const o = (j * w + i) * 4 + 3; F[o] = Math.min(1, F[o] + e * 0.7); } } }
    const hoehe = { t: tex() }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, F); const ort = { uOrt: [view.qx, view.lx, view.s, 0], uCss: [view.cssW, view.cssH], uQuer: view.quer ? 1 : 0, uZoom: [1, 0, 0], uGr: [rand, k * L - ya, n] }, S3 = [k - 1, k, k + 1].map(artVon);
    const boden = ziel(bw, bh); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, boden.f); voll(PR.boden, bw, bh, { ...ort, uPix: [bw, bh], uGrenze: [0, L], uArt: new Float32Array(S3.flatMap((a) => a.art)), uTon: new Float32Array(S3.flatMap((a) => a.ton)) }, { uH: hoehe.t, uW: welle.t, uWiese: bilder.wiese, uHerbst: bilder.herbst, uFrueh: bilder.frueh, uErde: bilder.erde, uKies: bilder.kies });
    // Schatten in halber Grösse
    const sw = Math.ceil(bw / 2), sh = Math.ceil(bh / 2), s0 = ziel(sw, sh), s1 = ziel(sw, sh), steht = [], liegt = [], z = kern.wuerfel((W.saat ^ Math.imul(k + 3, 0x2545f491)) >>> 0), cam = view.cam; view.cam = k * L;
    const bauten = []; for (let t = k - 1; t <= k + 1; t += 1) for (const D of kern.abschnitt(W, t).dinge) { const [hx, hy] = kern.hausOrt(D), [x, y] = zuBild(hx + 0.5, hy + 0.5); bauten.push([x, y + 2.8 * view.s]); if (D.art === "rad") { const [a, b] = zuBild(D.x, D.y); bauten.push([a, b + 3 * view.s]); } }
    for (const d of zier) {
      const [x, y] = zuBild(d.x, d.y), tt = Math.floor(d.y / L), nr = Math.floor(z() * 997), w2 = z(); if (x < -6 * view.s || x > view.cssW + 6 * view.s) continue;
      if (d.art === "baum" && bauten.some(([a, b]) => Math.abs(a - x) < 6 * view.s && y > b - view.s && y < b + 7.2 * view.s)) continue; if (d.art === "baum" && d.x < 14.5 && ((d.y % L) + L) % L > 62) continue; if (d.art === "baum") steht.push({ n: BAUM[d.t](w2, nr), x, y: y + 0.4 * view.s, gr: d.gr * 1.02, k: y, art: 0, ph: z() * TAU, um: nr % 2 === 1 });
      else if (d.art === "stein") { if (d.moos) liegt.push({ n: `stein${nr % 16}`, x, y, gr: 0.34 + 0.5 * d.gr * d.w * 0.9, ton: [1, 1, 0.98] }); else if (nr % 4 === 0) steht.push({ n: `stein${nr % 16}`, x, y, gr: 0.6 + 0.5 * w2, k: y, art: 1, wx: d.x, wy: d.y }); else liegt.push({ n: `stein${nr % 16}`, x, y, gr: 0.22 + 0.34 * w2, ton: [0.9, 0.9, 0.9] }); }
      else if (d.art === "mauer") { liegt.push({ n: `stein${nr % 16}`, x, y: y + 0.2 * view.s, gr: 0.62 + 0.2 * w2, ton: [1.02, 1, 0.96] }); }
      else if (d.art === "gras") { if (w2 < 0.5 && art5(tt) !== 3) liegt.push({ n: "gras", x, y, gr: 0.36 + 0.36 * z(), deck: 0.85, ton: [[1.05, 1.12, 0.9], [1, 1.05, 0.92], [1.5, 1.05, 0.6], [1, 1, 1], [0.9, 1, 0.9]][art5(tt)] }); }
      else if (d.art === "blume") { const a = art5(tt); if (a === 3 || (a === 2 && w2 < 0.7)) continue; liegt.push(w2 < 0.14 ? { n: "farn", x, y, gr: 0.6 + 0.3 * z() } : w2 < 0.22 && a < 2 ? { n: `busch${nr % 3}`, x, y, gr: 0.5 + 0.35 * z(), hoch: 1 } : { n: a === 2 ? "gras" : `bluete${nr % 2}`, x, y, gr: 0.34 + 0.3 * z(), deck: 0.95 }); }
      else if (d.art === "zaun") { const [x2, y2] = zuBild(d.x2, d.y2); steht.push({ n: "zaun", x, y, x2, y2, k: Math.max(y, y2), art: 2, wx: d.x, wy: d.y }); }
    }
    liegt.sort((a, b) => a.y - b.y); steht.sort((a, b) => a.k - b.k);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s0.f); voll(PR.schatten, sw, sh, { ...ort, uPix: [sw, sh] }, { uH: hoehe.t }); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, sw, sh);
    const s = view.s, fuss = (x, y, br, ho, deck) => { st("schein", x, y, 1, { breit: br, hoch: ho, deck }); };
    for (const d of liegt) { umriss(d.n, d.x, d.y, d.gr, 0.62, 0.16, 0.9, 0.12, 0.62); if (q > 8800) raus(PR.umriss); } for (const d of steht) { if (d.art === 0) { umriss(d.n, d.x, d.y, d.gr, 0.72, 0.30, 0.55, -0.45, 0.74); fuss(d.x, d.y, 2.6 * d.gr, 1.3 * d.gr, 0.5); } else if (d.art === 1) umriss(d.n, d.x, d.y, d.gr, 0.7, 0.2, 0.9, 0.1, 0.6); else { umriss("latte", (d.x + d.x2) / 2 + 0.3 * s, (d.y + d.y2) / 2 + 0.1 * s, 0.4, 0, 0.5, (d.x2 - d.x) / s / 1.28, (d.y2 - d.y) / s / 1.28, 0.5); } if (q > 8800) raus(PR.umriss); }
    for (let t = k - 1; t <= k + 1; t += 1) for (const D of kern.abschnitt(W, t).dinge) { const [hx, hy] = kern.hausOrt(D), [x, y0] = zuBild(hx + 0.5, hy + 0.5), y = y0 + (D.art === "haus" ? 2.6 : view.quer && D.s > 0 ? 3.4 : 2.4) * s, n2 = hausBild(D); umriss(n2, x - 0.4 * s, y - 0.5 * s, 1, 0.66, 0.0, 0.92, 0, 0.8); umriss(n2, x - 0.2 * s, y - 1.2 * s, 1, 0.52, -0.12, 0.92, 0, 0.8); fuss(x, y - 1.5 * s, 11, 6.4, 0.75); if (D.art === "rad") fuss(D.strom ? zuBild(D.x, D.y)[0] + s : zuBild(D.x, D.y)[0] + 0.7 * s, zuBild(D.x, D.y)[1] + 2.6 * s, 7, 3.4, 0.6); }
    raus(PR.umriss); gl.disable(gl.BLEND); for (let i = 0; i < 2; i += 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, s1.f); const r = Math.max(1, view.s * view.dpr * 0.045) * (i ? 1 : 0.6); voll(PR.weich, sw, sh, { uR: [r / sw, 0] }, { uT: s0.t }); gl.bindFramebuffer(gl.FRAMEBUFFER, s0.f); voll(PR.weich, sw, sh, { uR: [0, r / sh] }, { uT: s1.t }); } weg(s1);
    // Liegendes gehört zum Boden
    gl.bindFramebuffer(gl.FRAMEBUFFER, boden.f); gl.viewport(0, 0, bw, bh); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const d of liegt) { st(d.n, d.x, d.y, d.gr, d); if (q > 8800) raus(); } raus(); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); view.cam = cam;
    const fw = P * FS, fh = n * FS; tal = { schl, k, ya, yb, n, rand, hoehe, boden, schatten: s0, steht, s0: ziel(fw, fh, true), s1: ziel(fw, fh, true), zeit: state.zeit - 0.8, neu: true }; datenAnlegen(n); feucht.fill(0);
  }

  // ---------------------------------------------------------------------------
  // Was sich je Bild ändert: Spiegel, Strömung, Erde, Nässe
  // ---------------------------------------------------------------------------
  let DA = null, DE = null, DC = null, tA = null, tE = null, tC = null, dn = 0; const feucht = new Float32Array(B * RI); let feuchtT = 0;
  function datenAnlegen(n) { if (n === dn) return; dn = n; weg(tA && { t: tA }, tE && { t: tE }, tC && { t: tC }); DA = new Float32Array(P * n * 4); DE = new Float32Array(P * n * 4); DC = new Uint8Array(P * n * 4); tA = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, P, n, 0, gl.RGBA, gl.FLOAT, null); tE = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, P, n, 0, gl.RGBA, gl.FLOAT, null); tC = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, P, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
  function daten(S) {
    const { ya, n } = tal, { g, d, e, n: nass, u, v, dicht } = S, f = K.TEILE * kern.HZ, dt = state.zeit - feuchtT, trocken = clamp(dt, 0, 0.1) * 0.12; feuchtT = state.zeit;
    // Jenseits des gerechneten Ausschnitts (nur auf breiten Schirmen zu sehen) geht es weiter, wie es am Rand aufhört.
    const spiegel = (y) => { const k = Math.floor(y / L), o = (y & RM) * B, i = o + clamp(Math.round(kern.bachX(kern.abschnitt(S.W, k), y)), 0, B - 1), voll0 = Math.min(-0.12, g[i] + d[i]); return Float64Array.from({ length: B }, (_, x) => (d[o + x] > 0.03 ? g[o + x] + d[o + x] : voll0)); }, sp0 = ya < S.y0 ? spiegel(S.y0 + 1) : null, sp1 = ya + n > S.y1 ? spiegel(S.y1 - 3) : null;
    for (let j = 0; j < n; j += 1) {
      const y = ya + j; let i4 = j * P * 4;
      if (y < S.y0 || y >= S.y1) { const k = Math.floor(y / L), bo = kern.bodenVon(S.W, k), a = (y - k * L) * B, l = y < S.y0 ? sp0 : sp1; for (let x = -1; x <= B; x += 1, i4 += 4) { const cx = clamp(x, 0, B - 1), w = l[cx] - bo[a + cx], da = w > 0.02 ? 1 : 0; DA[i4] = da ? l[cx] : 0; DA[i4 + 1] = da; DA[i4 + 2] = 0; DA[i4 + 3] = da ? Math.min(0.1, w * 0.12) * f : 0; DE[i4] = DE[i4 + 1] = DE[i4 + 2] = DE[i4 + 3] = 0; DC[i4] = DC[i4 + 1] = 0; } continue; }
      const o = (y & RM) * B, oo = (Math.max(S.y0, y - 1) & RM) * B;
      for (let x = -1; x <= B; x += 1, i4 += 4) {
        const cx = x < 0 ? 0 : x >= B ? B - 1 : x, i = o + cx, w = d[i], da = w > 0.006 ? 1 : 0; DA[i4] = da ? g[i] + w : 0; DA[i4 + 1] = da; DA[i4 + 2] = da ? (u[i] + (cx > 0 ? u[i - 1] : 0)) * 0.5 * f : 0; DA[i4 + 3] = da ? (v[i] + v[oo + cx]) * 0.5 * f : 0;
        if (x >= 0 && x < B) { const a = feucht[i]; feucht[i] = w > 0.03 ? 1 : a > trocken ? a - trocken : 0; } DE[i4] = e[i]; DE[i4 + 1] = nass[i]; DE[i4 + 2] = Math.min(1, dicht[i]); DE[i4 + 3] = feucht[i]; DC[i4] = front.da ? clamp((w - front.vor[i]) * 3.4 - 0.12, 0, 0.9) * 255 : 0; DC[i4 + 1] = 0;
      }
    }
    // Unter einem laufenden Rad schäumt es.
    for (const D of S.dinge) if (D.art === "rad" && D.lauf > 0.08) for (let a = -1; a <= 3; a += 1) for (let c = -1; c <= 1; c += 1) { const j = Math.floor(D.y) + a - ya, x = Math.floor(D.x) + c + 1; if (j >= 0 && j < n && x >= 0 && x < P) DC[(j * P + x) * 4 + 1] = Math.min(255, (0.25 + D.lauf * 0.9) * 200); }
    gl.bindTexture(gl.TEXTURE_2D, tA); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, P, n, gl.RGBA, gl.FLOAT, DA); gl.bindTexture(gl.TEXTURE_2D, tE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, P, n, gl.RGBA, gl.FLOAT, DE); gl.bindTexture(gl.TEXTURE_2D, tC); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, P, n, gl.RGBA, gl.UNSIGNED_BYTE, DC);
  }
  function schaumTakt() {
    let dt = state.zeit - tal.zeit; if (dt < 0) dt = 0.02; if (dt < 0.004) return; tal.zeit = state.zeit; dt = Math.min(dt, 1.2); const n = Math.min(30, Math.max(1, Math.ceil(dt / 0.04)));
    gl.disable(gl.BLEND); for (let i = 0; i < n; i += 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, tal.s1.f); voll(PR.schaum, tal.s0.w, tal.s0.h, { uG: [P, tal.n], uDt: dt / n, uT: (state.zeit - dt * (1 - i / n)) % 600, uTr: bildwert.truebe }, { uS: tal.s0.t, uA: tA, uC: tC, uW: welle.t }); [tal.s0, tal.s1] = [tal.s1, tal.s0]; } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---------------------------------------------------------------------------
  // Was steht und schwimmt
  // ---------------------------------------------------------------------------
  const tiefe = (S, x, y) => { const j = Math.floor(y), i = (j & RM) * B + clamp(Math.floor(x), 0, B - 1); return j >= S.y0 && j < S.y1 ? S.d[i] : 0; };
  const schwarz = (x, y, br, ho, deck) => st("schein", x, y, 1, { breit: br, hoch: ho, deck, ton: [0, 0, 0] });
  function saecke(S) {
    const ya = Math.max(S.y0, Math.floor(view.cam - view.vor)), yb = Math.min(S.y1, Math.ceil(view.cam + view.nach)), s = view.s, quer = view.quer, n1 = quer ? B : yb - ya, n2 = quer ? yb - ya : B, l1 = quer ? 1 : B, l2 = quer ? B : 1;
    for (let a = 0; a < n1; a += 1) for (let b = 0; b < n2; b += 1) {
      const x = quer ? a : b, y = quer ? ya + b : ya + a, i = (y & RM) * B + x, e = S.e[i]; if (e < 0.4 || S.d[i] > 0.18) continue;
      const r = kern.ortZufall(x, y, 21), fest = (S.dicht[i] - 0.18 - r * 0.5) * 7, [X, Y] = zuBild(x + 0.5, y + 0.5);
      if (fest > 0) {
        if ((a + (quer ? y : x)) & 1) continue; const g0 = S.g[(i - l2 + B * RI) % (B * RI)], g1 = S.g[(i + l2) % (B * RI)], h0 = S.g[(i - l1 + B * RI) % (B * RI)], h1 = S.g[(i + l1) % (B * RI)], li = clamp(0.96 + (g1 - g0) * 0.16 + (h1 - h0) * 0.12, 0.66, 1.16) * (0.94 + r * 0.12), na = clamp(S.n[i] * 1.1 - 0.1, 0, 1), t = lerp(1, 0.66, na) * li, kl = Math.min(1, 0.5 + fest * 0.5), hoch = Math.min(0.5, (S.b[i] + e) * 0.25) * s, nr = Math.floor(r * 15.99), X1 = X + (r - 0.5) * 0.3 * s, Y1 = Y - hoch;
        schwarz(X1 + 0.12 * s, Y1 + 0.34 * s, 3.2 * kl, 1.75 * kl, 0.8); st(`sack${nr}`, X1, Y1, kl * (0.96 + r * 0.1), { breit: 0.95, hoch: 1.12, ton: [t * 1.02, t, t * lerp(0.98, 0.9, na)], dreh: (r - 0.5) * 0.16 }); continue;
      }
      if (r > 0.5) continue; const gr = Math.min(1, e * 0.8) * (0.7 + r * 0.7), X1 = X + (r * 7 % 1 - 0.5) * 0.7 * s, Y1 = Y + (r * 13 % 1 - 0.5) * 0.7 * s, na = lerp(1, 0.55, clamp(S.n[i], 0, 1)); if (r < 0.05) st("ast", X1, Y1, 0.6 * gr, { dreh: r * 60, ton: [na, na, na] }); else { schwarz(X1 + 0.1 * s, Y1 + 0.12 * s, 0.9 * gr, 0.6 * gr, 0.5); if (r < 0.2) st(`stein${Math.floor(r * 79)}`, X1, Y1, 0.34 * gr, { ton: [na, na * 0.95, na * 0.9] }); else st(`brocken${Math.floor(r * 40) % 4}`, X1, Y1, 0.62 * gr, { dreh: r * 40, ton: [na * 1.2, na * 1.12, na * 1.02] }); }
    }
  }
  const leut = (i, pose, x, y, gr = 1, o) => { st(`leut${i % 4}${pose}`, x, y, gr, o); };
  function person(i, pose, x, y, o) { schwarz(x + 0.25 * view.s, y, 1.5, 0.7, 0.55); leut(i, pose, x, y, 1, o); }
  function maleHaus(S, D, x, y0) {
    const s = view.s, m = zuDing(D), aus = S.opfer === D, e = aus && state.endet ? state.zeit - state.endet : 0, steigt = clamp(D.tief * 1.6 + D.voll * 1.1, 0, 2) + weich(e / 1.1) * 1.5, y = y0 + 2.6 * s + weich(e / 1.3) * 0.5 * s, n = hausBild(D), T = AT.t[n], hoch = T[5]; m.y = y; m.x = x;
    st(n, x, y, 1, { nass: D.voll > 0 || D.tief > 0.05 || aus ? Math.max(0.05, steigt) : 0, dreh: aus ? weich(e / 1.2) * 0.03 * D.s : 0 });
    const w = Math.sin(state.zeit * 6 + D.x);
    if ((D.voll > 0.45 || aus)) leut(m.leut, aus || w > -0.2 ? 1 : 0, x + 0.5 * s, y - hoch * (T[7] > 1 ? 0.95 : 0.9) * s + 0.35 * s + Math.abs(w) * -0.1 * s, 0.94); else if (D.tief > 0.03 || D.voll > 0) person(m.leut, 1, x + 4 * s, y - 0.5 * s + Math.abs(w) * -0.08 * s); else person(m.leut, bildwert.regen > 0.35 ? 2 : 0, x + 3.9 * s, y + 0.2 * s);
    // Das Haus läuft voll: Was drin stand, treibt davon.
    if (aus && e > 0.35) ["tisch", "fass", "stuhl", "kiste"].forEach((was, i) => { const v = e - 0.35 - i * 0.28; if (v <= 0) return; const p = D.pfad, a = clamp(Math.floor(p.length * 0.52 + v * 9), 0, p.length - 1), [c, d] = zuBild(p[a][0] + (i % 2 - 0.5) * 1.4, p[a][1] + Math.max(0, v * 9 - p.length * 0.48) * 0.5), t = weich(v * 1.8); st(was, lerp(x, c, t), lerp(y - s, d, t) + Math.sin(state.zeit * 5 + i) * 0.12 * s, 1.15, { dreh: Math.sin(state.zeit * 2.2 + i * 2) * 0.35, nass: 0.25 }); });
  }
  function maleRadhaus(S, D, x, y0) {
    const s = view.s, m = zuDing(D), y = y0 + (view.quer && D.s > 0 ? 3.4 : 2.4) * s, t = tiefe(S, D.hx + 0.5, D.hy + 2.6), h = m.hopp > 0 ? Math.sin(m.hopp * Math.PI) * 0.35 : 0, px = x + (view.quer ? 4.1 : D.s > 0 ? 3.7 : 3.9) * s; st(hausBild(D), x, y, 1, { nass: t > 0.06 ? Math.min(1.2, t) : 0 }); person(m.leut, m.hopp > 0 ? 1 : bildwert.regen > 0.35 ? 2 : 0, px, y + 0.1 * s - h * s);
  }
  function maleRad(S, D, x, y) {
    const s = view.s, m = zuDing(D), stahl = D.name === "kraftwerk", seite = view.quer ? "v" : D.s > 0 ? "r" : "l", dreh = (view.quer ? -1 : -D.s) * m.w, a = ((dreh % (TAU / 8)) + TAU / 8) % (TAU / 8), nr = 14 - Math.floor(a / (TAU / 8) * 15) % 15, t = tiefe(S, D.x, D.y), nass = clamp(0.35 + t * 0.9, 0.35, 2.2), T = AT.t[`${stahl ? "stahl" : "holz"}${seite}0`];
    schwarz(x + 0.5 * s, y + 2.6 * s, 7, 2.4, 0.45); const unten = -(1 - T[7]) * T[5]; st(`${stahl ? "stahl" : "holz"}${seite}${nr}`, x, y, 1, { nass, sockel: -unten, ton: [1.34, 1.3, 1.24] });
    if (D.lauf > 0.05) { const v = state.zeit * 1.3, k = Math.min(1, D.lauf); for (let i = 0; i < 6; i += 1) { const u = (v + i * 0.171) % 1, r = kern.ortZufall(Math.floor(v + i * 0.171), i, 5); st("dunst", x + (r - 0.5) * 4.2 * s, y + (2.3 + (view.quer ? 0 : u * 1.2)) * s, (1 + u * 1.7) * (0.7 + k * 0.7), { deck: 0.5 * k * Math.sin(u * Math.PI), ton: [1, 1, 1], dreh: r * 6 }); } }
  }
  function maleKuh(S, C, da) {
    const m = zuKuh(C), hier = C.k === S.k, ab = hier && S.phase === K.FLUT ? S.t : hier && S.phase === K.EBBE ? 9 : 0; if (ab > 3.2) return; const geht = weich(ab / 1.1) * ab * 11, x = C.x + C.s * geht, y = C.y + 1.1 - Math.min(1, ab) * 1.6, rasse = art5(C.k) === 3 ? 2 : C.art % 2;
    da(x, y, 1.1, (a, b) => { const s = view.s, t = state.zeit + m.w, rechts = view.quer ? true : C.s > 0, lauf = ab > 0, pose = lauf ? (Math.sin(ab * 15) > 0 ? 2 : 1) : m.kopf > 0.5 ? 0 : 1, tt = tiefe(S, x, y); schwarz(a + 0.3 * s, b, 5, 1.7, 0.5); st(`kuh${rasse}${pose}`, a, b - (lauf ? Math.abs(Math.sin(ab * 15)) * 0.18 * s : 0), 1, { um: !rechts, nass: tt > 0.08 ? Math.min(0.8, tt * 0.7) : 0, neig: lauf ? 0 : Math.sin(t * 1.1) * 0.006 }); });
  }
  const stamm = (S, T, x, y, f) => { const w = lerp(T.pw, T.w, f), a = (view.quer ? 0 : Math.PI / 2) - w + Math.sin(state.zeit * 3 + T.y) * 0.05, s = view.s; st("schein", x + 0.1 * s, y + 0.3 * s, 1, { breit: 9.5, hoch: 2.6, deck: 0.45, ton: [0, 0, 0], dreh: a }); st("dunst", x, y, 1, { breit: 8.5, hoch: 2.3, deck: 0.5, dreh: a }); st(T.ganz ? (T.y * 7 & 1 ? "stamm0" : "stamm0") : "stuecke", x, y, 1, { dreh: a, ton: [0.82, 0.8, 0.8] }); };
  function bagger(S, k, x, y) {
    if (kern.abschnitt(S.W, k).dinge.some((D) => { const [hx, hy] = kern.hausOrt(D); return hx < 17 && hy - k * L > 58; })) return; // dort steht schon ein Haus
    const s = view.s, an = k === S.k && S.phase === K.BAU && !S.aus, z = an ? (state.zeit * 0.42) % 1 : 0.1, hx = x + 1.9 * s; schwarz(hx + 0.6 * s, y + 0.1 * s, 9.5, 4, 0.5); st("haufen", hx + 1.2 * s, y + 0.5 * s, 1); const bx = x - 3.4 * s, by = y + 0.9 * s; schwarz(bx + 0.5 * s, by - 0.3 * s, 7, 2, 0.6);
    // Arm heben, senken, laden: drei Bilder, weich überblendet
    const ab = [0, 1, 2], i = Math.floor(z * 3), f = weich((z * 3 - i - 0.72) / 0.28); st(`bagger${ab[i]}`, bx, by, 1); if (f > 0) st(`bagger${ab[(i + 1) % 3]}`, bx, by, 1, { deck: f });
  }
  function stapel(S, da) { const n = kern.plan(S.k).stamm - S.naechster; if (n <= 0 || S.phase === K.EBBE) return; const y = S.k * L + 1.5, x = kern.bachX(kern.abschnitt(S.W, S.k), y) + 9; da(x, y, 1, (a, b) => { const s = view.s; schwarz(a + 0.4 * s, b + 1 * s, 9.5, 4, 0.55); for (let i = n - 1; i >= 0; i -= 1) { const r = i < 2 ? 0 : 1, u = i < 2 ? i : 0.5; st("stamm0", a + (view.quer ? (u - 0.5) * 0.4 : 0) * s, b + (u * 1.3 - r * 0.9) * s, 0.96, { dreh: 0.05 * (i % 2 ? 1 : -1) }); } }); }
  function welt(S, f) {
    const s = view.s, l = [], da = (x, y, tiefer, mal) => { const [a, b] = zuBild(x, y); l.push([b + tiefer * s, a, b, mal]); };
    for (const D of [...api.alte(), ...S.dinge]) { if (D.y < view.cam - view.vor - 8 || D.y > view.cam + view.nach + 8) continue; if (D.art === "haus") da(D.hx + 0.5, D.hy + 0.5, 2.6, (x, y) => maleHaus(S, D, x, y)); else { da(D.hx + 0.5, D.hy + 0.5, view.quer && D.s > 0 ? 3.3 : 2.4, (x, y) => maleRadhaus(S, D, x, y)); da(D.x, D.y, 3.2, (x, y) => maleRad(S, D, x, y)); } }
    for (const T of S.staemme) da(lerp(T.px, T.x, f), lerp(T.py, T.y, f), 0.5, (x, y) => stamm(S, T, x, y, f));
    for (let k = S.k - 1; k <= S.k + 1; k += 1) { const y = k * L - 6.5; if (y > view.cam - view.vor - 9 && y < view.cam + view.nach + 9) da(kern.bachX(kern.abschnitt(S.W, k - 1), y), y, view.quer ? 7 : 1.6, (x, b) => st(view.quer ? "bruecke-q" : "bruecke-h", x, b + (view.quer ? 0 : 0.6) * s)); if (k >= 0) da(7.8, k * L + 69.5, 1.5, (x, b) => bagger(S, k, x, b)); }
    stapel(S, da); for (const C of S.kuehe) maleKuh(S, C, da);
    l.sort((a, b) => a[0] - b[0]); const W = tal.steht, wind = ruhig() ? 0 : 0.004 + 0.012 * bildwert.regen, t = state.zeit; let i = 0;
    for (let j = 0; j <= l.length; j += 1) {
      const bis = j < l.length ? l[j][0] : 1e9;
      for (; i < W.length && W[i].k <= bis; i += 1) { const d = W[i];
        if (d.art === 0) st(d.n, d.x, d.y, d.gr, { um: d.um, neig: (Math.sin(t * 1.3 + d.ph) + 0.5 * Math.sin(t * 2.9 + d.ph * 2)) * wind });
        else if (d.art === 1) { const w = tiefe(S, d.wx, d.wy), ue = S.e[(Math.floor(d.wy) & RM) * B + clamp(Math.floor(d.wx), 0, B - 1)] || 0; if (w < 0.85 && ue < 0.2) st(d.n, d.x, d.y, d.gr, { nass: w > 0.05 ? w * 0.8 : 0, deck: clamp((0.85 - w) * 4, 0, 1), ton: w > 0.05 ? [0.8, 0.8, 0.8] : WEISS }); }
        else zaun(S, d); }
      if (j < l.length) { const [, x, y, mal] = l[j]; mal(x, y); } if (q > 7600) raus(PR.stueck, zoomJetzt);
    }
  }
  function zaun(S, d) { const s = view.s, dx = d.x2 - d.x, dy = d.y2 - d.y, n = Math.hypot(dx, dy), w = Math.atan2(dy, dx), w2 = tiefe(S, d.wx, d.wy); if (w2 > 1) return; for (const h of [0.34, 0.74]) st("latte", (d.x + d.x2) / 2, (d.y + d.y2) / 2 - h * s, 1, { dreh: w, breit: n * 1.12 / (3.2 * s), hoch: 0.55 }); st("pfosten", d.x, d.y + 0.08 * s, 1, { nass: w2 > 0.05 ? w2 : 0 }); }

  // ---------------------------------------------------------------------------
  // Teilchen, Wetter, Licht
  // ---------------------------------------------------------------------------
  const farben = new Map();
  function farbe(c) { let f = farben.get(c); if (f) return f; if (c[0] === "#") { const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, "$&$&") : c.slice(1), 16); f = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]; } else { const m = c.match(/[\d.]+/g).map(Number); f = [m[0] / 255, m[1] / 255, m[2] / 255, m[3] ?? 1]; } farben.set(c, f); return f; }
  function teile() {
    const s = view.s; for (let i = 0; i < TEILE.length; i += 1) { const p = TEILE[i]; if (p.leben <= 0) continue; const k = p.leben / p.max, [r, g, b, a] = farbe(p.f), x = p.x * s, y = p.y * s, de = Math.min(1, k * 2) * a;
      if (p.eckig) st(`brocken${i & 3}`, x, y, p.r * 2.2 * Math.min(1, k * 1.8), { dreh: p.w, deck: Math.min(1, k * 2.4), ton: [1.15, 1.06, 0.96] });
      else if (p.fall > 0 && b > 0.5) st("tropfen", x, y, p.r * 1.25 * Math.min(1, k * 1.6), { deck: de * 0.8, hoch: 1 + Math.min(1.2, Math.abs(p.vy) * 0.06) });
      else if (p.fall > 0) st(`brocken${i & 3}`, x, y, p.r * 2 * Math.min(1, k * 1.8), { dreh: p.w + i, deck: de, ton: [1.1, 1, 0.9] });
      else st("dunst", x, y, p.r * 4.6 * (1.5 - k * 0.6), { deck: de * 0.55 * k, ton: [r * 0.9, g * 0.88, b * 0.86], dreh: i }); }
  }
  function wetter(S) {
    const w = view.cssW, h = view.cssH, art = art5(S.k), s = view.s, t = state.zeit, dichte = Math.min(1.6, w * h / 260000), n = Math.round(bildwert.regen * (ruhig() ? 40 : 130) * dichte);
    if (bildwert.nacht > 0.05) { for (const D of S.dinge) { const [x, y] = zuBild(D.hx + 0.5, D.hy + 0.5), an = D.art === "haus" ? 0.55 : 0.25 + 0.4 * D.lauf; st("schein", x, y + s, 1, { breit: 17, hoch: 13, deck: bildwert.nacht * an * 0.8, glut: 1, ton: [1, 0.66, 0.3] }); } const [x, y] = zuBild(7.8, S.k * L + 68); st("schein", x, y, 1, { breit: 15, hoch: 11, deck: bildwert.nacht * 0.4, glut: 1, ton: [1, 0.8, 0.5] }); }
    const e = 1 / s; if (art === 3) for (let i = 0; i < n * 2; i += 1) { const a = (i * 0.6180339) % 1, v = 0.35 + (i * 0.37 % 1) * 0.9, x = (a * w * 1.2 + Math.sin(t * 0.7 + i) * 14 + t * 12 * v) % (w + 20) - 10, y = ((i * 0.7548776) % 1 * h + t * 58 * v) % (h + 20) - 10; st("tropfen", x, y, 5.2 * v * e, { deck: 0.85 - 0.45 * (v > 1 ? 1 : 0) }); }
    else for (let i = 0; i < n; i += 1) { const a = (i * 0.6180339) % 1, v = 0.7 + (i * 0.37 % 1) * 0.7, y = ((i * 0.7548776) % 1 * (h + 80) + t * 900 * v) % (h + 80) - 40, x = ((a * (w + 120) - t * 150 * v) % (w + 120) + w + 120) % (w + 120) - 20; st("strich", x, y, 30 * v * e, { breit: 0.34, deck: 0.10 + 0.16 * (v - 0.7), dreh: 0.165, ton: [0.9, 0.95, 1] }); }
    if (art === 2) for (let i = 0; i < 16; i += 1) { const x = ((i * 0.618 % 1) * w + t * 34 + Math.sin(t * 1.4 + i * 2) * 26) % (w + 40) - 20, y = ((i * 0.37 % 1) * h + t * (38 + i * 3)) % (h + 40) - 20, c = [[0.86, 0.42, 0.14], [0.92, 0.66, 0.2], [0.7, 0.26, 0.13]][i % 3]; st("blatt", x, y, (7 + i % 3 * 2) * e, { dreh: t * 1.6 + i, hoch: 0.45 + 0.5 * Math.abs(Math.sin(t * 2.3 + i)), ton: c }); }
  }

  let zoomJetzt = [1, 0, 0];
  function zeichnen(S, f, zoom) {
    if (!bereit || gl.isContextLost()) return false; zoomJetzt = zoom; talMalen(S); daten(S); schaumTakt(); const bw = canvas.width, bh = canvas.height, k = S.k, A = artVon(k), { ya, n, rand } = tal, tr = bildwert.truebe, dunkel = clamp((bildwert.regen - 0.3) * 2.2, 0, 1), braun = [0.60, 0.525, 0.415], tief = A.tief.map((v, i) => lerp(v, braun[i], clamp(tr * 1.35, 0, 1)));
    NASS = tief.map((v) => v * 0.98); const cam = view.cam - ya, ort = { uOrt: [view.qx, view.lx, view.s, 0], uCss: [view.cssW, view.cssH], uQuer: view.quer ? 1 : 0, uZoom: zoom, uPix: [bw, bh] };
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); voll(PR.bild, bw, bh, { ...ort, uGr: [rand, cam, n], uDa: [cam, n], uT: state.zeit % 600, uTr: clamp(tr * 1.35, 0, 1), uRegen: k % 5 === 3 ? 0 : bildwert.regen, uDunkel: dunkel, uTief: tief, uFarbe: A.erde }, { uH: tal.hoehe.t, uA: tA, uE: tE, uS: tal.s0.t, uG: tal.boden.t, uSch: tal.schatten.t, uW: welle.t, uErde: bilder.erde, uSchaum: bilder.schaum });
    MISCHEN(); gl.viewport(0, 0, bw, bh); saecke(S); raus(PR.stueck, zoom); welt(S, f); teile(); raus(PR.stueck, zoom);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO); voll(PR.ton, bw, bh, { uF: bildwert.licht.map((v) => lerp(v / 255, 1, bildwert.nacht > 0.5 ? 0.12 : 0.3) * 1.03), uPix: [bw, bh] }); MISCHEN(); wetter(S); raus(PR.stueck, zoom);
    const nb = api.nebel(S), e0 = view.vor > 27 ? 20 - view.vor + 7 : -999, e1 = view.nach > L + 27 ? view.nach - 27 + 7 : 9999; if (nb > 0.005 || state.blitz > 0 || e0 > -900 || e1 < 9000) voll(PR.nebel, bw, bh, { ...ort, uZoom: [1, 0, 0], uN: nb, uT: state.zeit % 600, uBlitz: Math.min(0.34, state.blitz * 0.34), uEnde: [e0, e1] }, { uW: welle.t });
    // Das nächste Tal entsteht, während die Flut läuft, Scheibe um Scheibe.
    if (S.phase === K.FLUT && S.t > 1) { const sch = talSchluessel(S, k + 1); if (voraus?.schl !== sch) voraus = { schl: sch, H: null }; if (!voraus.H?.fertig) voraus.H = hoehen(S.W, k + 1, voraus.H, 1); }
    return true;
  }
  // Auf einem Gerät, das nicht nachkommt, wird das Bild gröber, höchstens zweimal. Hilft es nichts, lag es nicht daran
  // (im Stromsparmodus zeigt ein iPhone nur 30 Bilder je Sekunde), und es wird wieder scharf. Reicht auch das nicht für 14 Bilder je
  // Sekunde, malt hochwasser.js das leichtere Bild.
  const STUFEN = [1, 0.75, 0.56]; let stufe = 0, mess = [], vorher = 0, fest = false;
  function tempo(dt) {
    if (fest || !bereit || dt > 1) return; mess.push(dt); if (mess.length < 70) return; const m = mess.slice(20).sort((a, b) => a - b)[25]; mess = [];
    const half = !vorher || m < vorher * 0.88; vorher = 0; if (m > 0.024 && half && stufe < 2) { vorher = m; stufe += 1; messen(); } else if (m > 0.07) { fest = true; api.zuLangsam(); } else if (!half) { fest = true; stufe -= 1; messen(); }
  }
  function messen() { canvas.width = Math.round(view.cssW * view.dpr * STUFEN[stufe]); canvas.height = Math.round(view.cssH * view.dpr * STUFEN[stufe]); if (bereit && !fein && braucht()) nachholen(); }
  // ---------------------------------------------------------------------------
  // Laden: der Atlas und sechs Texturen. Handys genügt die halbe Grösse; die ganze heisst -g, und ohne Netz tut es auch die halbe.
  // ---------------------------------------------------------------------------
  const TEILE_B = [["atlas", 6], ["wiese", 1], ["herbst", 1], ["frueh", 0.5], ["erde", 1], ["kies", 0.5], ["schaum", 1]], braucht = () => view.s * view.dpr > 21; let fein = false, holt = false, roh = null;
  const ladeBild = (url) => new Promise((ja, nein) => {
    const b = new Image(); let mal = 0; b.decoding = "async"; b.onload = () => ja(b);
    b.onerror = () => { mal += 1; if (mal < 4 && navigator.onLine !== false) window.setTimeout(() => { b.src = url; }, 500 * mal * mal); else nein(new Error(`${url} fehlt`)); }; b.src = url;
  });
  async function holen(gross, melde) { let da = 0; return Promise.all(TEILE_B.map(([n, w]) => ladeBild(`${api.ordner}/${n}${gross ? "-g" : ""}.webp${api.stand}`).then((b) => { da += w / 11; melde?.(da); return b; }))); }
  function aufbereiten() { bilder = {}; TEILE_B.forEach(([n], i) => { bilder[n] = bildTex(roh[i], i > 0); }); tal = null; }
  async function laden(melde) {
    fein = braucht(); roh = await holen(fein, melde).catch(() => { if (!fein) throw new Error("Die Bilder fehlen"); fein = false; return holen(false, melde); }); anlegen(); aufbereiten(); bereit = true;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); bereit = false; }); canvas.addEventListener("webglcontextrestored", () => { ["EXT_color_buffer_float", "EXT_color_buffer_half_float", "EXT_texture_filter_anisotropic"].forEach((n) => gl.getExtension(n)); dn = 0; tA = tE = tC = null; anlegen(); aufbereiten(); bereit = true; });
  }
  // Das Fenster ist grösser geworden: die ganze Grösse nachholen, bis dahin bleibt die halbe.
  function nachholen() { if (holt) return; holt = true; holen(true).then((l) => { roh = l; fein = true; if (!bereit) return; for (const n in bilder) gl.deleteTexture(bilder[n]); aufbereiten(); }, () => {}).finally(() => { holt = false; }); }
  return { canvas, zeichnen, messen, laden, tempo, get bereit() { return bereit; }, get fein() { return fein; }, get stufe() { return stufe; }, set fest(w) { fest = w; if (w && stufe) { stufe = 0; messen(); } } };
};
