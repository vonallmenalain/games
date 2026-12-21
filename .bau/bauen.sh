#!/bin/bash
# Setzt musketier.js aus den Teilen zusammen (nur beim Bauen gebraucht).
cd "$(dirname "$0")" && cat teil1.js <(echo) kern.js teil2.js teil3.js teil4.js teil5.js teil6.js teil7.js > ../musketier.js && node --check ../musketier.js && wc -c ../musketier.js
