import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirArchivo } from '../src/db/archivo.js';

test('guarda, lista y borra proformas en SQLite', async () => {
  const ruta = join(mkdtempSync(join(tmpdir(), 'proformas-')), 'prueba.db');
  const db = await abrirArchivo(ruta);
  const proforma = {
    cliente: 'Cliente',
    fecha: '2026-12-05',
    zona: '',
    items: [
      { descripcion: 'Techo', precio: '150', cantidad: '1' },
      { descripcion: 'Puertas "A"', precio: '50,5', cantidad: '4' },
    ],
    emisor: { moneda: 'S/' },
  };

  const primera = await db.agregarProforma(proforma);
  const segunda = await db.agregarProforma({ ...proforma, items: [proforma.items[0]] });
  assert.notEqual(primera, segunda);

  // Se vuelve a abrir el archivo para comprobar que los datos persisten.
  const otra = await abrirArchivo(ruta);
  const lista = await otra.listarProformas();
  assert.deepEqual(lista.map((p) => p.items.length), [2, 1]);
  assert.deepEqual(lista[0].items[1], { descripcion: 'Puertas "A"', precio: '50.5', cantidad: '4' });
  assert.deepEqual(lista[0].emisor, { moneda: 'S/' });

  await otra.borrarProforma(primera);
  assert.deepEqual((await otra.listarProformas()).map((p) => p.id), [segunda]);
});

test('guarda y reemplaza mis datos', async () => {
  const ruta = join(mkdtempSync(join(tmpdir(), 'proformas-')), 'prueba.db');
  const db = await abrirArchivo(ruta);
  assert.equal(await db.leerConfig(), null);
  await db.guardarConfig({ moneda: 'S/' });
  await db.guardarConfig({ moneda: 'US$' });
  assert.deepEqual(await db.leerConfig(), { moneda: 'US$' });
});
