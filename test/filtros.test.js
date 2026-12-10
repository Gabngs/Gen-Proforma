import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientes, filtrar } from '../src/filtros.js';

const datos = [
  { id: 1, cliente: 'Colegio Central', fecha: '2026-10-29', zona: 'Primaria', items: [{ descripcion: 'Portón' }] },
  { id: 2, cliente: 'Señora Pérez', fecha: '2026-12-05', zona: '', items: [{ descripcion: 'Techo (Psicología)' }] },
  { id: 3, cliente: 'colegio central ', fecha: '2025-11-30', zona: 'Tercer piso', items: [{ descripcion: 'Paredes' }] },
];
const ids = (filtros) => filtrar(datos, filtros).map((p) => p.id);

test('sin filtros ordena de la más reciente a la más antigua', () => {
  assert.deepEqual(ids({}), [2, 1, 3]);
});

test('busca sin importar tildes ni mayúsculas', () => {
  assert.deepEqual(ids({ texto: 'psicologia' }), [2]);
  assert.deepEqual(ids({ texto: 'PORTON' }), [1]);
});

test('filtra por cliente y por rango de fechas', () => {
  assert.deepEqual(ids({ cliente: 'Colegio Central' }), [1, 3]);
  assert.deepEqual(ids({ desde: '2026-10-29', hasta: '2026-10-29' }), [1]);
});

test('no repite clientes', () => {
  assert.equal(clientes(datos).length, 2);
});
