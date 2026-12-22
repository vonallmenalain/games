#!/bin/bash
# mehrere Filme nacheinander auf einem Platz
while read -r saat rest; do SAAT=$saat node .bau/film.mjs $rest; done
