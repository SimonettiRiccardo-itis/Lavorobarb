// Risorsa "prestiti" collegata ai libri (relazione 1-N), estensione 1.
// Endpoint annidati: /libri/:id/prestiti
const express = require('express');

function routerPrestiti(archivio) {
  // mergeParams: permette di leggere :id definito nel router padre
  const router = express.Router({ mergeParams: true });
  const d = archivio.dati;

  // Carica il libro dell'URL; risponde 404 se non esiste
  router.use((req, res, next) => {
    const id = Number(req.params.id);
    req.libro = Number.isInteger(id) ? d.libri.find((l) => l.id === id) : undefined;
    if (!req.libro) return res.status(404).json({ errore: 'Libro non trovato' });
    next();
  });

  function trovaPrestito(req) {
    const id = Number(req.params.idPrestito);
    return d.prestiti.find((p) => p.id === id && p.libroId === req.libro.id);
  }

  // GET /libri/:id/prestiti  - storico prestiti del libro
  router.get('/', (req, res) => {
    res.status(200).json(d.prestiti.filter((p) => p.libroId === req.libro.id));
  });

  // GET /libri/:id/prestiti/:idPrestito
  router.get('/:idPrestito', (req, res) => {
    const prestito = trovaPrestito(req);
    if (!prestito) return res.status(404).json({ errore: 'Prestito non trovato' });
    res.status(200).json(prestito);
  });

  // POST /libri/:id/prestiti  - body { "utente": "Mario Rossi" }
  router.post('/', (req, res) => {
    const body = req.body;
    if (!body || typeof body.utente !== 'string' || body.utente.trim() === '') {
      return res.status(400).json({
        errore: 'Dati non validi',
        dettagli: ["'utente' è obbligatorio e deve essere una stringa non vuota"]
      });
    }
    if (!req.libro.disponibile) {
      return res.status(409).json({ errore: 'Il libro non è disponibile per il prestito' });
    }

    const prestito = {
      id: d.nextIdPrestito++,
      libroId: req.libro.id,
      utente: body.utente.trim(),
      dataPrestito: new Date().toISOString(),
      dataRestituzione: null
    };
    d.prestiti.push(prestito);
    req.libro.disponibile = false;
    archivio.salva();

    res.status(201)
      .location(`/libri/${req.libro.id}/prestiti/${prestito.id}`)
      .json(prestito);
  });

  // PATCH /libri/:id/prestiti/:idPrestito  - body { "restituito": true }
  router.patch('/:idPrestito', (req, res) => {
    const prestito = trovaPrestito(req);
    if (!prestito) return res.status(404).json({ errore: 'Prestito non trovato' });

    if (!req.body || req.body.restituito !== true) {
      return res.status(400).json({
        errore: 'Dati non validi',
        dettagli: ["Inviare { \"restituito\": true } per registrare la restituzione"]
      });
    }
    if (prestito.dataRestituzione) {
      return res.status(409).json({ errore: 'Il prestito risulta già restituito' });
    }

    prestito.dataRestituzione = new Date().toISOString();
    req.libro.disponibile = true;
    archivio.salva();
    res.status(200).json(prestito);
  });

  return router;
}

module.exports = { routerPrestiti };
