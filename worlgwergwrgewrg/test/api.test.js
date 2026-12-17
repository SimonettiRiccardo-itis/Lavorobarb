// Test automatici dell'API (node --test, nessuna dipendenza aggiuntiva).
// Ogni gruppo avvia un server nuovo su una porta libera, con i 2 libri iniziali.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { creaApp } = require('../server');

function avvia(opzioni) {
  return new Promise((resolve) => {
    const server = creaApp(opzioni).listen(0, () => {
      resolve({ server, base: `http://localhost:${server.address().port}` });
    });
  });
}

async function richiesta(base, metodo, url, body, header = {}) {
  const opzioni = { method: metodo, headers: { ...header } };
  if (body !== undefined) {
    opzioni.headers['Content-Type'] = 'application/json';
    opzioni.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(base + url, opzioni);
  const testo = await res.text();
  return { status: res.status, headers: res.headers, testo, json: testo ? JSON.parse(testo) : null };
}

const annoCorrente = new Date().getFullYear();

describe('CRUD /libri (sequenza della consegna)', () => {
  let ctx;
  before(async () => { ctx = await avvia(); });
  after(() => ctx.server.close());
  const r = (...a) => richiesta(ctx.base, ...a);

  it('1. GET /libri -> 200, array di 2 libri', async () => {
    const res = await r('GET', '/libri');
    assert.equal(res.status, 200);
    assert.equal(res.json.length, 2);
  });

  it('2. GET /libri/1 -> 200, "Il nome della rosa"', async () => {
    const res = await r('GET', '/libri/1');
    assert.equal(res.status, 200);
    assert.equal(res.json.titolo, 'Il nome della rosa');
  });

  it('3. POST /libri -> 201, id 3 e header Location', async () => {
    const res = await r('POST', '/libri', { titolo: 'I promessi sposi', autore: 'A. Manzoni', anno: 1827, disponibile: true });
    assert.equal(res.status, 201);
    assert.equal(res.json.id, 3);
    assert.equal(res.headers.get('location'), '/libri/3');
  });

  it('4. GET /libri dopo la POST -> 3 libri', async () => {
    const res = await r('GET', '/libri');
    assert.equal(res.json.length, 3);
  });

  it('5. PUT /libri/1 -> 200, libro sostituito davvero', async () => {
    const res = await r('PUT', '/libri/1', { titolo: 'Il nome della rosa', autore: 'U. Eco', anno: 1980, disponibile: false });
    assert.equal(res.status, 200);
    const verifica = await r('GET', '/libri/1');
    assert.deepEqual(verifica.json, { id: 1, titolo: 'Il nome della rosa', autore: 'U. Eco', anno: 1980, disponibile: false });
  });

  it('6. PATCH /libri/1 {"disponibile":true} -> 200, altri campi invariati', async () => {
    const res = await r('PATCH', '/libri/1', { disponibile: true });
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { id: 1, titolo: 'Il nome della rosa', autore: 'U. Eco', anno: 1980, disponibile: true });
  });

  it('7. DELETE /libri/2 -> 204 senza body', async () => {
    const res = await r('DELETE', '/libri/2');
    assert.equal(res.status, 204);
    assert.equal(res.testo, '');
  });

  it('8. GET /libri/2 dopo la DELETE -> 404', async () => {
    const res = await r('GET', '/libri/2');
    assert.equal(res.status, 404);
  });
});

describe('Casi di errore', () => {
  let ctx;
  before(async () => { ctx = await avvia(); });
  after(() => ctx.server.close());
  const r = (...a) => richiesta(ctx.base, ...a);

  it('9. GET /libri/999 -> 404 {"errore":"Libro non trovato"}', async () => {
    const res = await r('GET', '/libri/999');
    assert.equal(res.status, 404);
    assert.deepEqual(res.json, { errore: 'Libro non trovato' });
  });

  it('10. GET /libri/abc -> 404', async () => {
    assert.equal((await r('GET', '/libri/abc')).status, 404);
  });

  it('11. POST /libri {"titolo":""} -> 400 con dettagli', async () => {
    const res = await r('POST', '/libri', { titolo: '' });
    assert.equal(res.status, 400);
    assert.equal(res.json.errore, 'Dati non validi');
    assert.equal(res.json.dettagli.length, 3);
  });

  it('12. POST /libri con anno futuro -> 400', async () => {
    const res = await r('POST', '/libri', { titolo: 'X', autore: 'Y', anno: annoCorrente + 1 });
    assert.equal(res.status, 400);
  });

  it('13. POST /libri con anno 999 -> 400', async () => {
    assert.equal((await r('POST', '/libri', { titolo: 'X', autore: 'Y', anno: 999 })).status, 400);
  });

  it('14. POST /libri con anno decimale 1980.5 -> 400', async () => {
    assert.equal((await r('POST', '/libri', { titolo: 'X', autore: 'Y', anno: 1980.5 })).status, 400);
  });

  it('15. POST /libri con titolo di soli spazi -> 400', async () => {
    assert.equal((await r('POST', '/libri', { titolo: '   ', autore: 'Y', anno: 2000 })).status, 400);
  });

  it('16. POST /libri con disponibile "si" -> 400', async () => {
    assert.equal((await r('POST', '/libri', { titolo: 'X', autore: 'Y', anno: 2000, disponibile: 'si' })).status, 400);
  });

  it('17. POST /libri con campo id nel body -> 400', async () => {
    assert.equal((await r('POST', '/libri', { id: 50, titolo: 'X', autore: 'Y', anno: 2000 })).status, 400);
  });

  it('18. POST /libri senza "disponibile" -> 201 con disponibile true', async () => {
    const res = await r('POST', '/libri', { titolo: 'Il barone rampante', autore: 'Italo Calvino', anno: 1957 });
    assert.equal(res.status, 201);
    assert.equal(res.json.disponibile, true);
  });

  it('19. POST /libri con JSON malformato -> 400', async () => {
    const res = await r('POST', '/libri', '{"titolo": ');
    assert.equal(res.status, 400);
    assert.equal(res.json.errore, 'JSON non valido nel body della richiesta');
  });

  it('20. PUT /libri/1 con anno non numerico -> 400', async () => {
    const res = await r('PUT', '/libri/1', { titolo: 'Il nome della rosa', autore: 'U. Eco', anno: 'abc', disponibile: true });
    assert.equal(res.status, 400);
  });

  it('21. PUT /libri/1 senza "disponibile" -> 400 (sostituzione incompleta)', async () => {
    assert.equal((await r('PUT', '/libri/1', { titolo: 'A', autore: 'B', anno: 2000 })).status, 400);
  });

  it('22. PUT /libri/999 -> 404', async () => {
    assert.equal((await r('PUT', '/libri/999', { titolo: 'A', autore: 'B', anno: 2000, disponibile: true })).status, 404);
  });

  it('23. PATCH /libri/1 {"anno":"1980"} -> 400', async () => {
    assert.equal((await r('PATCH', '/libri/1', { anno: '1980' })).status, 400);
  });

  it('24. PATCH /libri/1 con body vuoto {} -> 400', async () => {
    assert.equal((await r('PATCH', '/libri/1', {})).status, 400);
  });

  it('25. PATCH /libri/1 con campo sconosciuto -> 400', async () => {
    assert.equal((await r('PATCH', '/libri/1', { editore: 'Bompiani' })).status, 400);
  });

  it('26. PATCH /libri/999 -> 404', async () => {
    assert.equal((await r('PATCH', '/libri/999', { disponibile: true })).status, 404);
  });

  it('27. DELETE /libri/999 -> 404', async () => {
    assert.equal((await r('DELETE', '/libri/999')).status, 404);
  });

  it('28. GET /autori (rotta inesistente) -> 404 JSON', async () => {
    const res = await r('GET', '/autori');
    assert.equal(res.status, 404);
    assert.ok(res.json.errore);
  });
});

describe('Bonus: filtro ?autore=', () => {
  let ctx;
  before(async () => { ctx = await avvia(); });
  after(() => ctx.server.close());

  it('29. GET /libri?autore=eco -> 200, solo "Il nome della rosa"', async () => {
    const res = await richiesta(ctx.base, 'GET', '/libri?autore=eco');
    assert.equal(res.status, 200);
    assert.equal(res.json.length, 1);
    assert.equal(res.json[0].autore, 'Umberto Eco');
  });

  it('30. GET /libri?autore=tolkien -> 200, array vuoto', async () => {
    const res = await richiesta(ctx.base, 'GET', '/libri?autore=tolkien');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, []);
  });
});

describe('Estensione 1: prestiti /libri/:id/prestiti', () => {
  let ctx;
  before(async () => { ctx = await avvia(); });
  after(() => ctx.server.close());
  const r = (...a) => richiesta(ctx.base, ...a);

  it('31. GET /libri/1/prestiti -> 200, array vuoto', async () => {
    const res = await r('GET', '/libri/1/prestiti');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, []);
  });

  it('32. POST /libri/1/prestiti -> 201, libro non più disponibile', async () => {
    const res = await r('POST', '/libri/1/prestiti', { utente: 'Mario Rossi' });
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('location'), '/libri/1/prestiti/1');
    assert.equal(res.json.dataRestituzione, null);
    assert.equal((await r('GET', '/libri/1')).json.disponibile, false);
  });

  it('33. POST /libri/1/prestiti su libro già in prestito -> 409', async () => {
    assert.equal((await r('POST', '/libri/1/prestiti', { utente: 'Anna Bianchi' })).status, 409);
  });

  it('34. POST /libri/1/prestiti senza utente -> 400', async () => {
    assert.equal((await r('POST', '/libri/1/prestiti', {})).status, 400);
  });

  it('35. PATCH /libri/1/prestiti/1 {"restituito":true} -> 200, libro di nuovo disponibile', async () => {
    const res = await r('PATCH', '/libri/1/prestiti/1', { restituito: true });
    assert.equal(res.status, 200);
    assert.ok(res.json.dataRestituzione);
    assert.equal((await r('GET', '/libri/1')).json.disponibile, true);
  });

  it('36. PATCH di un prestito già restituito -> 409', async () => {
    assert.equal((await r('PATCH', '/libri/1/prestiti/1', { restituito: true })).status, 409);
  });

  it('37. GET /libri/999/prestiti -> 404', async () => {
    assert.equal((await r('GET', '/libri/999/prestiti')).status, 404);
  });

  it('38. GET /libri/2/prestiti/1 (prestito di un altro libro) -> 404', async () => {
    assert.equal((await r('GET', '/libri/2/prestiti/1')).status, 404);
  });

  it('39. DELETE /libri/1 elimina anche i suoi prestiti', async () => {
    assert.equal((await r('DELETE', '/libri/1')).status, 204);
    assert.equal((await r('GET', '/libri/1/prestiti')).status, 404);
  });
});

describe('Estensione 2: persistenza su file JSON', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'biblioteca-')), 'dati.json');

  it('40. I dati sopravvivono al riavvio del server', async () => {
    let ctx = await avvia({ file });
    const creato = await richiesta(ctx.base, 'POST', '/libri', { titolo: 'Il fu Mattia Pascal', autore: 'Luigi Pirandello', anno: 1904 });
    assert.equal(creato.status, 201);
    ctx.server.close();

    ctx = await avvia({ file }); // nuovo server, stesso file
    const res = await richiesta(ctx.base, 'GET', '/libri');
    assert.equal(res.json.length, 3);
    const nuovo = await richiesta(ctx.base, 'POST', '/libri', { titolo: 'Uno, nessuno e centomila', autore: 'Luigi Pirandello', anno: 1926 });
    assert.equal(nuovo.json.id, 4); // anche nextId è stato salvato
    ctx.server.close();
  });
});

describe('Estensione 3: autenticazione con API key', () => {
  let ctx;
  before(async () => { ctx = await avvia({ apiKey: 'chiave-segreta' }); });
  after(() => ctx.server.close());

  it('41. GET /libri senza header x-api-key -> 401', async () => {
    const res = await richiesta(ctx.base, 'GET', '/libri');
    assert.equal(res.status, 401);
    assert.match(res.json.errore, /mancante/);
  });

  it('42. GET /libri con API key errata -> 401', async () => {
    const res = await richiesta(ctx.base, 'GET', '/libri', undefined, { 'x-api-key': 'sbagliata' });
    assert.equal(res.status, 401);
  });

  it('43. GET /libri con API key corretta -> 200', async () => {
    const res = await richiesta(ctx.base, 'GET', '/libri', undefined, { 'x-api-key': 'chiave-segreta' });
    assert.equal(res.status, 200);
  });
});

describe('Estensione 4: documentazione OpenAPI', () => {
  let ctx;
  before(async () => { ctx = await avvia({ apiKey: 'chiave-segreta' }); });
  after(() => ctx.server.close());

  it('44. GET /api-docs/ -> 200 (pubblica anche con API key attiva)', async () => {
    const res = await fetch(`${ctx.base}/api-docs/`);
    assert.equal(res.status, 200);
  });

  it('45. GET /openapi.json -> 200, OpenAPI 3 con i path /libri', async () => {
    const res = await richiesta(ctx.base, 'GET', '/openapi.json');
    assert.equal(res.status, 200);
    assert.ok(res.json.openapi.startsWith('3.'));
    assert.ok(res.json.paths['/libri/{id}/prestiti']);
  });
});
