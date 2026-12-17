# Test dell'API

I test sono stati eseguiti in due modi:

- **manualmente** con `curl` (comandi in [`test/manuale.sh`](test/manuale.sh)), con il server avviato tramite `node server.js`;
- **automaticamente** con `npm test` ([`test/api.test.js`](test/api.test.js), runner integrato `node:test`, nessuna dipendenza aggiuntiva). Ogni gruppo di test avvia un server nuovo con i 2 libri iniziali.

Esito dell'ultima esecuzione di `npm test` (Node.js 22):

```
# tests 45
# pass 45
# fail 0
```

## 1. Sequenza CRUD della consegna

I test 1–8 vanno eseguiti in quest'ordine, sullo stesso server appena avviato.

| # | Richiesta | Atteso | Ottenuto | Esito |
|---|-----------|--------|----------|-------|
| 1 | `GET /libri` | 200, array di 2 libri | 200, `[{"id":1,...},{"id":2,...}]` | OK |
| 2 | `GET /libri/1` | 200, "Il nome della rosa" | 200, `{"id":1,"titolo":"Il nome della rosa","autore":"Umberto Eco","anno":1980,"disponibile":true}` | OK |
| 3 | `POST /libri` "I promessi sposi" | 201, id 3, header `Location` | 201, `{"id":3,...}`, `Location: /libri/3` | OK |
| 4 | `GET /libri` | 200, 3 libri | 200, 3 libri | OK |
| 5 | `PUT /libri/1` autore "U. Eco", disponibile false | 200, libro sostituito | 200, `{"id":1,"titolo":"Il nome della rosa","autore":"U. Eco","anno":1980,"disponibile":false}` (verificato anche con una GET successiva) | OK |
| 6 | `PATCH /libri/1` `{"disponibile":true}` | 200, solo `disponibile` cambia | 200, `{"id":1,...,"autore":"U. Eco",...,"disponibile":true}` | OK |
| 7 | `DELETE /libri/2` | 204, nessun body | 204 No Content, body vuoto | OK |
| 8 | `GET /libri/2` | 404 | 404, `{"errore":"Libro non trovato"}` | OK |

## 2. Casi di errore

| # | Richiesta | Atteso | Ottenuto | Esito |
|---|-----------|--------|----------|-------|
| 9 | `GET /libri/999` | 404 | 404, `{"errore":"Libro non trovato"}` | OK |
| 10 | `GET /libri/abc` | 404 | 404, `{"errore":"Libro non trovato"}` | OK |
| 11 | `POST /libri` `{"titolo":""}` | 400 | 400, `dettagli` con 3 errori (titolo, autore, anno) | OK |
| 12 | `POST /libri` anno = anno corrente + 1 | 400 | 400, "'anno' … tra 1000 e 2026" | OK |
| 13 | `POST /libri` anno 999 | 400 | 400 | OK |
| 14 | `POST /libri` anno 1980.5 | 400 | 400 | OK |
| 15 | `POST /libri` titolo `"   "` | 400 | 400 | OK |
| 16 | `POST /libri` `"disponibile":"si"` | 400 | 400, "'disponibile' deve essere un valore booleano" | OK |
| 17 | `POST /libri` con `"id":50` | 400 | 400, "Il campo 'id' è assegnato dal server…" | OK |
| 18 | `POST /libri` senza `disponibile` | 201, `disponibile: true` | 201, `disponibile: true` | OK |
| 19 | `POST /libri` con JSON malformato | 400 | 400, `{"errore":"JSON non valido nel body della richiesta"}` | OK |
| 20 | `PUT /libri/1` con `"anno":"abc"` | 400 | 400, "'anno' è obbligatorio e deve essere un numero intero…" | OK |
| 21 | `PUT /libri/1` senza `disponibile` | 400 | 400, "'disponibile' è obbligatorio nella sostituzione completa (PUT)" | OK |
| 22 | `PUT /libri/999` (body valido) | 404 | 404 | OK |
| 23 | `PATCH /libri/1` `{"anno":"1980"}` | 400 | 400 | OK |
| 24 | `PATCH /libri/1` `{}` | 400 | 400, "Specificare almeno uno dei campi…" | OK |
| 25 | `PATCH /libri/1` `{"editore":"Bompiani"}` | 400 | 400, "Campo non previsto: 'editore'" | OK |
| 26 | `PATCH /libri/999` | 404 | 404 | OK |
| 27 | `DELETE /libri/999` | 404 | 404 | OK |
| 28 | `GET /autori` (rotta inesistente) | 404 JSON | 404, `{"errore":"Risorsa non trovata: GET /autori"}` | OK |

## 3. Bonus: filtro per autore

| # | Richiesta | Atteso | Ottenuto | Esito |
|---|-----------|--------|----------|-------|
| 29 | `GET /libri?autore=eco` | 200, 1 libro (Umberto Eco) | 200, `[{"id":1,...,"autore":"Umberto Eco",...}]` | OK |
| 30 | `GET /libri?autore=tolkien` | 200, `[]` | 200, `[]` | OK |

## 4. Estensioni

| # | Richiesta | Atteso | Ottenuto | Esito |
|---|-----------|--------|----------|-------|
| 31 | `GET /libri/1/prestiti` | 200, `[]` | 200, `[]` | OK |
| 32 | `POST /libri/1/prestiti` `{"utente":"Mario Rossi"}` | 201, libro 1 non disponibile | 201, `Location: /libri/1/prestiti/1`, `disponibile` del libro = false | OK |
| 33 | `POST /libri/1/prestiti` (libro già in prestito) | 409 | 409, "Il libro non è disponibile per il prestito" | OK |
| 34 | `POST /libri/1/prestiti` `{}` | 400 | 400 | OK |
| 35 | `PATCH /libri/1/prestiti/1` `{"restituito":true}` | 200, libro di nuovo disponibile | 200, `dataRestituzione` valorizzata, `disponibile` = true | OK |
| 36 | `PATCH /libri/1/prestiti/1` di nuovo | 409 | 409, "Il prestito risulta già restituito" | OK |
| 37 | `GET /libri/999/prestiti` | 404 | 404 | OK |
| 38 | `GET /libri/2/prestiti/1` (prestito di un altro libro) | 404 | 404, "Prestito non trovato" | OK |
| 39 | `DELETE /libri/1` poi `GET /libri/1/prestiti` | 204, poi 404 | 204, poi 404 | OK |
| 40 | POST con persistenza su file, riavvio, GET e nuova POST | dopo il riavvio 3 libri, nuovo id = 4 | 3 libri, id 4 | OK |
| 41 | `GET /libri` senza `x-api-key` (API key attiva) | 401 | 401, "API key mancante: inviare l'header x-api-key" | OK |
| 42 | `GET /libri` con API key errata | 401 | 401, "API key non valida" | OK |
| 43 | `GET /libri` con API key corretta | 200 | 200 | OK |
| 44 | `GET /api-docs/` | 200, Swagger UI | 200 | OK |
| 45 | `GET /openapi.json` | 200, documento OpenAPI 3 | 200, `openapi: 3.0.3` | OK |

## Bug didattico dell'esempio (PUT)

Secondo le note dell'esercitazione, nell'esempio del materiale didattico la PUT risponde ma non aggiorna davvero la risorsa nell'array. In questa versione la PUT trova l'indice del libro e sostituisce l'elemento (`d.libri[indice] = sostituito`). Il test 5 lo verifica con una `GET /libri/1` dopo la PUT.
