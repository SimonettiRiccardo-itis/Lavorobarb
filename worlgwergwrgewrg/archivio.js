// Archivio dei dati: in memoria (default) oppure salvato su file JSON (estensione 2).
const fs = require('fs');
const path = require('path');

function datiIniziali() {
  return {
    libri: [
      { id: 1, titolo: "Il nome della rosa", autore: "Umberto Eco",
        anno: 1980, disponibile: true },
      { id: 2, titolo: "Se questo è un uomo", autore: "Primo Levi",
        anno: 1947, disponibile: false }
    ],
    prestiti: [],
    nextId: 3,
    nextIdPrestito: 1
  };
}

/**
 * Crea l'archivio.
 * @param {string|null} file percorso del file JSON; null = solo memoria
 */
function creaArchivio(file = null) {
  let dati = datiIniziali();

  if (file) {
    if (fs.existsSync(file)) {
      dati = { ...datiIniziali(), ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(dati, null, 2));
    }
  }

  return {
    dati,
    // Da chiamare dopo ogni modifica: scrive su file se la persistenza è attiva
    salva() {
      if (!file) return;
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(dati, null, 2));
      fs.renameSync(tmp, file); // scrittura atomica
    }
  };
}

module.exports = { creaArchivio };
