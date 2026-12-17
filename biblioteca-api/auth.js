// Autenticazione semplice con API key nell'header "x-api-key" (estensione 3).
const crypto = require('crypto');

function confrontoSicuro(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function richiediApiKey(apiKey) {
  return (req, res, next) => {
    const ricevuta = req.get('x-api-key');
    if (!ricevuta || !confrontoSicuro(ricevuta, apiKey)) {
      res.set('WWW-Authenticate', 'ApiKey header="x-api-key"');
      return res.status(401).json({
        errore: ricevuta ? 'API key non valida' : "API key mancante: inviare l'header x-api-key"
      });
    }
    next();
  };
}

module.exports = { richiediApiKey };
