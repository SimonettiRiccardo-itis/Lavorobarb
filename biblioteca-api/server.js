const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { validaLibro } = require('./validazione');
const { creaArchivio } = require('./archivio');
const { richiediApiKey } = require('./auth');
const { routerPrestiti } = require('./prestiti');
const openapi = require('./openapi.json');

/**
 * Crea l'applicazione Express.
 * @param {object} opzioni
 * @param {string|null} opzioni.file   file JSON per la persistenza (null = in memoria)
 * @param {string|null} opzioni.apiKey se valorizzata, tutte le rotte /libri la richiedono
 */
function creaApp({ file = null, apiKey = null } = {}) {
  const app = express();
  const archivio = creaArchivio(file);
  const d = archivio.dati; // d.libri, d.prestiti, d.nextId, d.nextIdPrestito

  app.use(express.json());

  // Documentazione Swagger/OpenAPI (pubblica, estensione 4)
  app.get('/openapi.json', (req, res) => res.json(openapi));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // Autenticazione con API key (estensione 3), attiva solo se configurata
  if (apiKey) app.use('/libri', richiediApiKey(apiKey));

  // -------------------------------------------------------------
  // Funzioni di supporto
  // -------------------------------------------------------------
  function trovaLibro(idParam) {
    const id = Number(idParam);
    if (!Number.isInteger(id)) return undefined;
    return d.libri.find((l) => l.id === id);
  }

  function erroreValidazione(res, errori) {
    return res.status(400).json({ errore: 'Dati non validi', dettagli: errori });
  }

  function libroNonTrovato(res) {
    return res.status(404).json({ errore: 'Libro non trovato' });
  }

  // Toglie gli spazi iniziali/finali da titolo e autore
  function pulisci(body) {
    const dati = { ...body };
    if (typeof dati.titolo === 'string') dati.titolo = dati.titolo.trim();
    if (typeof dati.autore === 'string') dati.autore = dati.autore.trim();
    return dati;
  }

  // -------------------------------------------------------------
  // 3.1 GET /libri  (bonus: filtro ?autore=...)
  // -------------------------------------------------------------
  app.get('/libri', (req, res) => {
    const { autore } = req.query;
    if (typeof autore === 'string' && autore.trim() !== '') {
      const cerca = autore.trim().toLowerCase();
      return res.status(200).json(
        d.libri.filter((l) => l.autore.toLowerCase().includes(cerca))
      );
    }
    res.status(200).json(d.libri);
  });

  // -------------------------------------------------------------
  // 3.2 GET /libri/:id
  // -------------------------------------------------------------
  app.get('/libri/:id', (req, res) => {
    const libro = trovaLibro(req.params.id);
    if (!libro) return libroNonTrovato(res);
    res.status(200).json(libro);
  });

  // -------------------------------------------------------------
  // 3.3 POST /libri  (bonus: header Location)
  // -------------------------------------------------------------
  app.post('/libri', (req, res) => {
    const errori = validaLibro(req.body);
    if (errori.length > 0) return erroreValidazione(res, errori);

    const dati = pulisci(req.body);
    const nuovo = {
      id: d.nextId++,
      titolo: dati.titolo,
      autore: dati.autore,
      anno: dati.anno,
      disponibile: dati.disponibile ?? true
    };
    d.libri.push(nuovo);
    archivio.salva();

    res.status(201).location(`/libri/${nuovo.id}`).json(nuovo);
  });

  // -------------------------------------------------------------
  // 3.4 PUT /libri/:id  - sostituzione integrale
  // (corregge il "bug didattico" dell'esempio: qui l'oggetto
  //  nell'array viene davvero sostituito)
  // -------------------------------------------------------------
  app.put('/libri/:id', (req, res) => {
    const libro = trovaLibro(req.params.id);
    if (!libro) return libroNonTrovato(res);

    const errori = validaLibro(req.body, false, { richiediDisponibile: true });
    if (errori.length > 0) return erroreValidazione(res, errori);

    const dati = pulisci(req.body);
    const sostituito = {
      id: libro.id,
      titolo: dati.titolo,
      autore: dati.autore,
      anno: dati.anno,
      disponibile: dati.disponibile
    };
    const indice = d.libri.findIndex((l) => l.id === libro.id);
    d.libri[indice] = sostituito;
    archivio.salva();

    res.status(200).json(sostituito);
  });

  // -------------------------------------------------------------
  // 3.5 PATCH /libri/:id  - aggiornamento parziale
  // -------------------------------------------------------------
  app.patch('/libri/:id', (req, res) => {
    const libro = trovaLibro(req.params.id);
    if (!libro) return libroNonTrovato(res);

    const errori = validaLibro(req.body, true);
    if (errori.length > 0) return erroreValidazione(res, errori);

    Object.assign(libro, pulisci(req.body));
    archivio.salva();
    res.status(200).json(libro);
  });

  // -------------------------------------------------------------
  // 3.6 DELETE /libri/:id  (elimina anche i prestiti collegati)
  // -------------------------------------------------------------
  app.delete('/libri/:id', (req, res) => {
    const libro = trovaLibro(req.params.id);
    if (!libro) return libroNonTrovato(res);

    d.libri = d.libri.filter((l) => l.id !== libro.id);
    d.prestiti = d.prestiti.filter((p) => p.libroId !== libro.id);
    archivio.salva();
    res.status(204).end();
  });

  // -------------------------------------------------------------
  // Estensione 1: prestiti annidati /libri/:id/prestiti
  // -------------------------------------------------------------
  app.use('/libri/:id/prestiti', routerPrestiti(archivio));

  // -------------------------------------------------------------
  // Rotte inesistenti e JSON malformato
  // -------------------------------------------------------------
  app.use((req, res) => {
    res.status(404).json({ errore: `Risorsa non trovata: ${req.method} ${req.originalUrl}` });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ errore: 'JSON non valido nel body della richiesta' });
    }
    console.error(err);
    res.status(500).json({ errore: 'Errore interno del server' });
  });

  return app;
}

// ---------------------------------------------------------------
// Avvio da riga di comando
//   node server.js                       dati in memoria
//   node server.js --file                dati salvati in data/biblioteca.json
//   node server.js --file=percorso.json  dati salvati nel file indicato
//   node server.js --api-key=segreta     richiede l'header x-api-key
// Le stesse opzioni si possono dare con le variabili d'ambiente
// PORT, DATA_FILE e API_KEY.
// ---------------------------------------------------------------
if (require.main === module) {
  const arg = (nome) => {
    const trovato = process.argv.find((a) => a === `--${nome}` || a.startsWith(`--${nome}=`));
    if (!trovato) return undefined;
    return trovato.includes('=') ? trovato.split('=').slice(1).join('=') : true;
  };

  const PORT = process.env.PORT || 3000;
  const fileArg = arg('file');
  const file = fileArg === true ? 'data/biblioteca.json' : (fileArg || process.env.DATA_FILE || null);
  const apiKey = arg('api-key') || process.env.API_KEY || null;

  creaApp({ file, apiKey }).listen(PORT, () => {
    console.log(`Server in ascolto su http://localhost:${PORT}`);
    console.log(`Documentazione:    http://localhost:${PORT}/api-docs`);
    console.log(`Persistenza:       ${file ? `file ${file}` : 'in memoria'}`);
    console.log(`API key:           ${apiKey ? 'richiesta (header x-api-key)' : 'disattivata'}`);
  });
}

module.exports = { creaApp };
