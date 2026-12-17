# 📚 Biblioteca API

API RESTful in **Node.js + Express** per gestire il catalogo dei libri della biblioteca d'istituto: creare, leggere, aggiornare ed eliminare i libri, e registrarne i prestiti.

Progetto realizzato per l'esercitazione di TPS *"RESTful API con Node.js/Express"*.

Ogni libro è una risorsa con questa struttura:

```json
{
  "id": 1,
  "titolo": "Il nome della rosa",
  "autore": "Umberto Eco",
  "anno": 1980,
  "disponibile": true
}
```

## Tecnologie usate

- **Node.js** (testato con la versione 22; serve almeno la 18 per `fetch` nei test)
- **Express 5** – server HTTP e routing
- **Swagger UI** (da CDN) – pagina di documentazione interattiva
- **Vercel** – pubblicazione online del servizio
- **node:test** – test automatici, già incluso in Node.js
- **fs** – salvataggio facoltativo dei dati su file JSON

## Installazione e avvio

```bash
git clone https://github.com/<utente>/biblioteca-api.git
cd biblioteca-api
npm install
node server.js          # oppure: npm start
```

Il server risponde su <http://localhost:3000>; la documentazione interattiva è su <http://localhost:3000/api-docs>.

Per default i dati sono tenuti **in memoria** (array JavaScript) e si azzerano a ogni riavvio. Opzioni di avvio:

| Comando | Effetto |
|---------|---------|
| `node server.js` | dati in memoria, nessuna autenticazione |
| `node server.js --file` (o `npm run start:file`) | dati salvati in `data/biblioteca.json` |
| `node server.js --file=percorso/dati.json` | dati salvati nel file indicato |
| `node server.js --api-key=segreta` | ogni richiesta a `/libri` richiede l'header `x-api-key: segreta` |

Le stesse impostazioni si possono dare con le variabili d'ambiente `PORT`, `DATA_FILE` e `API_KEY`.

Per eseguire i test automatici (45 casi):

```bash
npm test
```

## Versione online (Vercel)

Il progetto è pronto per [Vercel](https://vercel.com): `server.js` esporta l'app Express e Vercel la riconosce senza configurazione.

1. Su vercel.com: **Add New → Project**, poi importare questa repository GitHub.
2. Lasciare le impostazioni proposte e premere **Deploy**.
3. Ogni `git push` sul ramo `main` aggiorna automaticamente il sito.

Su Vercel i dati restano in memoria: si azzerano quando il servizio viene riavviato, che può succedere anche dopo pochi minuti senza richieste. L'opzione `--file` non è disponibile online. Per attivare l'API key basta aggiungere la variabile d'ambiente `API_KEY` nelle impostazioni del progetto Vercel.

## Endpoint

| Metodo | Endpoint     | Descrizione                         | Codici di stato |
|--------|--------------|-------------------------------------|-----------------|
| GET    | `/libri`     | Elenco di tutti i libri (filtro opzionale `?autore=`) | 200 |
| GET    | `/libri/:id` | Dettaglio di un libro               | 200, 404        |
| POST   | `/libri`     | Crea un nuovo libro                 | 201, 400        |
| PUT    | `/libri/:id` | Sostituisce un libro esistente      | 200, 400, 404   |
| PATCH  | `/libri/:id` | Aggiorna parzialmente un libro      | 200, 400, 404   |
| DELETE | `/libri/:id` | Elimina un libro                    | 204, 404        |
| GET    | `/libri/:id/prestiti`             | Prestiti di un libro               | 200, 404 |
| POST   | `/libri/:id/prestiti`             | Registra un prestito               | 201, 400, 404, 409 |
| GET    | `/libri/:id/prestiti/:idPrestito` | Dettaglio di un prestito           | 200, 404 |
| PATCH  | `/libri/:id/prestiti/:idPrestito` | Registra la restituzione           | 200, 400, 404, 409 |
| GET    | `/api-docs`                       | Documentazione Swagger UI          | 200 |
| GET    | `/openapi.json`                   | Specifica OpenAPI 3 in JSON        | 200 |

Con l'API key attiva, ogni rotta `/libri…` senza la chiave corretta risponde **401 Unauthorized**.

La progettazione completa e le risposte alle domande guida sono in [PROGETTAZIONE.md](PROGETTAZIONE.md); i risultati dei test sono in [TEST.md](TEST.md).

### Regole di validazione

- `titolo` e `autore`: stringhe non vuote (gli spazi iniziali e finali vengono rimossi)
- `anno`: numero intero tra 1000 e l'anno corrente
- `disponibile`: booleano; facoltativo nella POST (default `true`), obbligatorio nella PUT
- `id` è assegnato dal server e non può essere inviato nel body; campi non previsti vengono rifiutati
- la PATCH accetta qualunque sottoinsieme dei campi, ma almeno uno

Gli errori hanno sempre la forma `{ "errore": "...", "dettagli": [...] }` (`dettagli` solo per gli errori di validazione).

## Esempi di richiesta e risposta

### Creare un libro – `POST /libri`

```bash
curl -i -X POST http://localhost:3000/libri \
  -H "Content-Type: application/json" \
  -d '{"titolo":"I promessi sposi","autore":"A. Manzoni","anno":1827,"disponibile":true}'
```

```http
HTTP/1.1 201 Created
Location: /libri/3
Content-Type: application/json; charset=utf-8

{"id":3,"titolo":"I promessi sposi","autore":"A. Manzoni","anno":1827,"disponibile":true}
```

Con dati non validi (`{"titolo":""}`):

```http
HTTP/1.1 400 Bad Request

{
  "errore": "Dati non validi",
  "dettagli": [
    "'titolo' è obbligatorio e deve essere una stringa non vuota",
    "'autore' è obbligatorio e deve essere una stringa non vuota",
    "'anno' è obbligatorio e deve essere un numero intero tra 1000 e 2026"
  ]
}
```

### Leggere un libro – `GET /libri/:id`

```bash
curl -i http://localhost:3000/libri/1
```

```http
HTTP/1.1 200 OK

{"id":1,"titolo":"Il nome della rosa","autore":"Umberto Eco","anno":1980,"disponibile":true}
```

```bash
curl -i http://localhost:3000/libri/999
```

```http
HTTP/1.1 404 Not Found

{"errore":"Libro non trovato"}
```

### Aggiornare parzialmente – `PATCH /libri/:id`

```bash
curl -X PATCH http://localhost:3000/libri/1 \
  -H "Content-Type: application/json" \
  -d '{"disponibile":false}'
```

```json
{"id":1,"titolo":"Il nome della rosa","autore":"Umberto Eco","anno":1980,"disponibile":false}
```

### Eliminare – `DELETE /libri/:id`

```bash
curl -i -X DELETE http://localhost:3000/libri/2
```

```http
HTTP/1.1 204 No Content
```

### Registrare un prestito – `POST /libri/:id/prestiti`

```bash
curl -X POST http://localhost:3000/libri/1/prestiti \
  -H "Content-Type: application/json" \
  -d '{"utente":"Mario Rossi"}'
```

```json
{"id":1,"libroId":1,"utente":"Mario Rossi","dataPrestito":"2026-12-15T16:40:00.000Z","dataRestituzione":null}
```

Il libro diventa `"disponibile": false`; un secondo prestito dello stesso libro riceve **409 Conflict**. La restituzione si registra con `PATCH /libri/1/prestiti/1` e body `{"restituito": true}`.

## Bonus ed estensioni realizzati

- ✅ **Filtro per autore**: `GET /libri?autore=eco` (ricerca parziale, senza distinzione tra maiuscole e minuscole)
- ✅ **Header `Location`** nella risposta 201 della POST
- ✅ **Correzione del bug didattico della PUT**: il libro nell'array viene davvero sostituito
- ✅ **Estensione 1 – Prestiti**: risorsa collegata ai libri (relazione 1-N) con endpoint annidati `/libri/:id/prestiti`; eliminando un libro si eliminano anche i suoi prestiti
- ✅ **Estensione 2 – Persistenza su file JSON** con `fs` (opzione `--file`), con scrittura atomica tramite file temporaneo
- ✅ **Estensione 3 – Autenticazione con API key** nell'header `x-api-key` (opzione `--api-key`), risposta 401 se mancante o errata
- ✅ **Estensione 4 – Documentazione Swagger/OpenAPI 3** su `/api-docs` (file `openapi.json`)
- ✅ Gestione del JSON malformato (400) e delle rotte inesistenti (404 in JSON)
- ✅ 45 test automatici (`npm test`) e script di test manuali con curl (`test/manuale.sh`)

## Struttura del progetto

```
biblioteca-api/
├── server.js          # applicazione Express e endpoint /libri
├── validazione.js     # funzione validaLibro(body, parziale)
├── prestiti.js        # router annidato /libri/:id/prestiti
├── archivio.js        # dati in memoria o su file JSON
├── auth.js            # middleware API key
├── openapi.json       # specifica OpenAPI 3
├── data/              # file JSON dei dati (ignorato da git)
├── test/
│   ├── api.test.js    # test automatici
│   └── manuale.sh     # test manuali con curl
├── PROGETTAZIONE.md
├── TEST.md
└── README.md
```
