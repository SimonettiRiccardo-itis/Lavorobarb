// Validazione dei dati di un libro, riutilizzata da POST, PUT e PATCH.

const CAMPI_AMMESSI = ['titolo', 'autore', 'anno', 'disponibile'];

function isStringaNonVuota(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * Valida il body di una richiesta.
 * @param {object} body     body JSON ricevuto
 * @param {boolean} parziale true per PATCH: i campi sono tutti facoltativi
 *                           (ma almeno uno deve essere presente)
 * @param {object} opzioni   { richiediDisponibile: true } per la PUT
 * @returns {string[]} elenco degli errori (vuoto se il body è valido)
 */
function validaLibro(body, parziale = false, opzioni = {}) {
  const errori = [];
  const annoCorrente = new Date().getFullYear();

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return ['Il body deve essere un oggetto JSON'];
  }

  // Campi non previsti (compreso id, che è assegnato dal server)
  for (const chiave of Object.keys(body)) {
    if (chiave === 'id') {
      errori.push("Il campo 'id' è assegnato dal server e non può essere inviato");
    } else if (!CAMPI_AMMESSI.includes(chiave)) {
      errori.push(`Campo non previsto: '${chiave}'`);
    }
  }

  if (parziale && !CAMPI_AMMESSI.some((c) => c in body)) {
    errori.push(`Specificare almeno uno dei campi: ${CAMPI_AMMESSI.join(', ')}`);
  }

  // titolo
  if (!parziale || 'titolo' in body) {
    if (!isStringaNonVuota(body.titolo)) {
      errori.push("'titolo' è obbligatorio e deve essere una stringa non vuota");
    }
  }

  // autore
  if (!parziale || 'autore' in body) {
    if (!isStringaNonVuota(body.autore)) {
      errori.push("'autore' è obbligatorio e deve essere una stringa non vuota");
    }
  }

  // anno
  if (!parziale || 'anno' in body) {
    if (!Number.isInteger(body.anno) || body.anno < 1000 || body.anno > annoCorrente) {
      errori.push(`'anno' è obbligatorio e deve essere un numero intero tra 1000 e ${annoCorrente}`);
    }
  }

  // disponibile: facoltativo in POST e PATCH, obbligatorio nella PUT
  if ('disponibile' in body) {
    if (typeof body.disponibile !== 'boolean') {
      errori.push("'disponibile' deve essere un valore booleano (true/false)");
    }
  } else if (opzioni.richiediDisponibile) {
    errori.push("'disponibile' è obbligatorio nella sostituzione completa (PUT)");
  }

  return errori;
}

module.exports = { validaLibro, CAMPI_AMMESSI };
