# Progettazione – API RESTful "Biblioteca"

## Risorsa `libro`

```json
{
  "id": 1,
  "titolo": "Il nome della rosa",
  "autore": "Umberto Eco",
  "anno": 1980,
  "disponibile": true
}
```

| Campo         | Tipo     | Regole di validazione                                        |
|---------------|----------|--------------------------------------------------------------|
| `id`          | intero   | Assegnato dal server (`nextId++`), non modificabile           |
| `titolo`      | stringa  | Obbligatorio, non vuoto (dopo `trim`)                         |
| `autore`      | stringa  | Obbligatorio, non vuoto (dopo `trim`)                         |
| `anno`        | intero   | Obbligatorio, intero tra 1000 e l'anno corrente               |
| `disponibile` | booleano | Facoltativo in POST (default `true`), se presente deve essere booleano |

## Tabella degli endpoint

| Metodo | Endpoint     | Descrizione                         | Codici di stato previsti |
|--------|--------------|-------------------------------------|--------------------------|
| GET    | `/libri`     | Elenco di tutti i libri (filtro opzionale `?autore=`) | 200 |
| GET    | `/libri/:id` | Dettaglio di un libro               | 200, 404                 |
| POST   | `/libri`     | Crea un nuovo libro                 | 201, 400                 |
| PUT    | `/libri/:id` | Sostituisce un libro esistente      | 200, 400, 404            |
| PATCH  | `/libri/:id` | Aggiorna parzialmente un libro      | 200, 400, 404            |
| DELETE | `/libri/:id` | Elimina un libro                    | 204, 404                 |

### Endpoint delle estensioni

| Metodo | Endpoint                          | Descrizione                                 | Codici di stato previsti |
|--------|-----------------------------------|---------------------------------------------|--------------------------|
| GET    | `/libri/:id/prestiti`             | Elenco dei prestiti di un libro             | 200, 404                 |
| POST   | `/libri/:id/prestiti`             | Registra un prestito (libro diventa non disponibile) | 201, 400, 404, 409 |
| PATCH  | `/libri/:id/prestiti/:idPrestito` | Registra la restituzione del prestito       | 200, 400, 404, 409       |
| GET    | `/api-docs`                       | Documentazione Swagger UI (OpenAPI 3)       | 200                      |

Con l'autenticazione attiva (variabile `API_KEY`), le richieste senza header `x-api-key` corretto ricevono **401 Unauthorized**.

Tutti gli errori hanno la forma `{ "errore": "messaggio" }`, con l'eventuale elenco `dettagli` per gli errori di validazione.

## Domande guida

**Perché gli endpoint usano sostantivi al plurale e non verbi?**
In REST l'URL identifica una *risorsa* (una "cosa"), mentre l'*azione* è espressa dal metodo HTTP. `/libri` è la collezione, `/libri/5` un elemento della collezione: con GET, POST, PUT, PATCH e DELETE sugli stessi due URL si coprono tutte le operazioni CRUD. Usare verbi (`/creaLibro`, `/eliminaLibro`) duplicherebbe l'informazione già contenuta nel metodo e renderebbe l'API incoerente. Il plurale indica che si tratta di una collezione e rende uniformi gli URL di lista e di dettaglio.

**Perché la richiesta è stateless? Cosa implica?**
Il server non conserva lo stato della sessione del client fra una richiesta e l'altra: ogni richiesta contiene tutto il necessario per essere elaborata (URL, metodo, header, body, eventuale chiave di autenticazione). Questo implica che: il client deve reinviare le credenziali a ogni richiesta (es. header `x-api-key`); il server è più semplice e scalabile (qualunque istanza può rispondere a qualunque richiesta); le risposte sono più facilmente memorizzabili in cache. Lo stato delle *risorse* (i libri) è invece conservato dal server: stateless riguarda la conversazione, non i dati.

**Qual è la differenza tra PUT e PATCH?**
`PUT` *sostituisce integralmente* la risorsa: il body deve contenere la rappresentazione completa (titolo, autore, anno, disponibile) e i campi non inviati non sopravvivono. È idempotente: ripetere la stessa PUT produce lo stesso risultato. `PATCH` *modifica parzialmente* la risorsa: il body contiene solo i campi da cambiare (es. `{"disponibile": true}`) e gli altri restano invariati.
