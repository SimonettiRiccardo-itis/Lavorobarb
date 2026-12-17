#!/usr/bin/env bash
# Test manuali con curl (Parte 4.1 della consegna).
# Avviare prima il server in un altro terminale:  node server.js
B=http://localhost:3000
J="Content-Type: application/json"

echo "--- GET /libri";               curl -s $B/libri; echo
echo "--- GET /libri/1";             curl -s $B/libri/1; echo
echo "--- POST /libri";              curl -s -i -X POST $B/libri -H "$J" \
  -d '{"titolo":"I promessi sposi","autore":"A. Manzoni","anno":1827,"disponibile":true}'; echo
echo "--- PUT /libri/1";             curl -s -X PUT $B/libri/1 -H "$J" \
  -d '{"titolo":"Il nome della rosa","autore":"U. Eco","anno":1980,"disponibile":false}'; echo
echo "--- PATCH /libri/1";           curl -s -X PATCH $B/libri/1 -H "$J" -d '{"disponibile":true}'; echo
echo "--- DELETE /libri/2";          curl -s -i -X DELETE $B/libri/2; echo

echo "=== Casi di errore"
echo "--- GET /libri/999";           curl -s -i $B/libri/999; echo
echo "--- POST titolo vuoto";        curl -s -i -X POST $B/libri -H "$J" -d '{"titolo":""}'; echo
echo "--- PUT anno non numerico";    curl -s -i -X PUT $B/libri/1 -H "$J" \
  -d '{"titolo":"Il nome della rosa","autore":"U. Eco","anno":"abc","disponibile":true}'; echo
