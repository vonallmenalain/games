p='.bau/teil4.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]); s=s.replace(a,b)
r('''  float schein = 0.3 + 2.3 * dot(l, vec3(0.6));
  vec3 c = (a.r * f1 + a.g * f3 + a.b * f2) * 1.5 * schein;
  vec3 d = (b.r * f2 + b.g * f4 + b.b * f1) * (0.75 + 0.45 * schein);
  c = mix(c, d, b.a * A.w);
  c += (g.r * f1 + g.g * f3 + g.b * f2) * 0.42 + f0 * 0.05;''','''  float schein = dot(l, vec3(1.35));
  schein = 0.12 + 1.9 * schein * schein;
  // Tief in den Farben, hell in den Kanten: Glas, durch das Licht fällt.
  a.rgb *= 0.25 + 2.1 * a.rgb;
  b.rgb *= 0.3 + 1.5 * b.rgb;
  float glanz = max(a.r, max(a.g, a.b));
  vec3 c = (a.r * f1 + a.g * f3 + a.b * f2) * 1.45 * schein + glanz * glanz * glanz * 0.05 * schein * f4;
  vec3 d = (b.r * f2 + b.g * f4 + b.b * f1) * (0.35 + 0.95 * schein);
  c = mix(c, d, b.a * A.w);
  c += (g.r * f1 + g.g * f3 + g.b * f2) * 0.13 * schein + f0 * 0.018;''')
r('''  float aussen = uLicht.y * (1.22 - 0.36 * r);
  float hell = mix(max(aussen, 0.12 * uLicht.y), innen, rund);''','''  float aussen = uLicht.y * 1.9 * exp(-0.95 * (r - 0.8));
  float hell = mix(aussen, innen, rund);''')
r('''  c = c * (1.0 + 0.12 * c) / (1.0 + 0.62 * c);
  gl_FragColor = vec4(sqrt(c), 1.0);''','''  c = 1.0 - exp(-1.5 * c);
  gl_FragColor = vec4(sqrt(c), 1.0);''')
r("const v = c * (1 - m) + z * m + F[0][j] * 0.06;","const v = c * (1 - m) + z * m + F[0][j] * 0.018;")
r("const a0 = d[i] / 255, a1 = d[i + 1] / 255, a2 = d[i + 2] / 255, b0 = e[i] / 255, b1 = e[i + 1] / 255, b2 = e[i + 2] / 255;","const q = (w, u, x) => { const y = w / 255; return y * (u + x * y); };\n        const a0 = q(d[i], 0.25, 2.1), a1 = q(d[i + 1], 0.25, 2.1), a2 = q(d[i + 2], 0.25, 2.1), b0 = q(e[i], 0.3, 1.5), b1 = q(e[i + 1], 0.3, 1.5), b2 = q(e[i + 2], 0.3, 1.5);")
r("Math.sqrt((v * (1 + 0.12 * v)) / (1 + 0.62 * v)) * 255","Math.sqrt(1 - Math.exp(-1.5 * v)) * 255")
open(p,'w').write(s)
