p='.bau/teil4.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]); s=s.replace(a,b)
r('''  c = 1.0 - exp(-1.5 * c);
  gl_FragColor''','''  // Schultern auf der hellsten Farbe: So bleibt tiefes Rot tiefes Rot.
  float m = max(c.r, max(c.g, c.b)) + 0.0001;
  c *= mix((1.0 - exp(-1.5 * m)) / m, 1.0 / (0.7 + 0.8 * m), 0.35);
  c += 0.06 * max(0.0, m - 1.2);
  gl_FragColor''')
r("let ziel = 0.3 * (0.35 + 0.65 * sanft(L * 2.4));","let ziel = 0.24 * (0.3 + 0.7 * sanft(L * 2.4));")
r("ziel = 0.3 + 0.75 * sanft(u * 9) * sanft((1 - u) * 3);","ziel = 0.24 + 0.8 * sanft(u * 9) * sanft((1 - u) * 3);")
r("1.05 : 0.62 * (0.4 + 0.6 * sanft(L * 2.4));","1 : 0.34 * (0.3 + 0.7 * sanft(L * 2.4));")
open(p,'w').write(s)
