import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dinero, fechaLarga, nombreArchivo, totalGeneral, totalItem } from '../src/calculos.js';

test('total por trabajo', () => {
  assert.equal(totalItem({ precio: '50', cantidad: '4' }), 200);
  assert.equal(totalItem({ precio: '10,50', cantidad: '3' }), 31.5);
  assert.equal(totalItem({ precio: '', cantidad: '2' }), 0);
});

test('total general de la proforma del primer piso', () => {
  const items = [
    [150, 1], [80, 1], [150, 1], [50, 4], [150, 1], [100, 1], [100, 1], [150, 1],
  ].map(([precio, cantidad]) => ({ precio, cantidad }));
  assert.equal(totalGeneral(items), 1080);
});

test('suma decimales sin errores', () => {
  assert.equal(totalGeneral([{ precio: 0.1, cantidad: 1 }, { precio: 0.2, cantidad: 1 }]), 0.3);
});

test('formatos', () => {
  assert.equal(dinero(1080, 'S/'), 'S/ 1,080.00');
  assert.equal(fechaLarga('2026-12-05'), '05 de Diciembre, 2026');
  assert.equal(
    nombreArchivo({ cliente: 'Colegio Ñandú', fecha: '2026-12-05' }),
    'Proforma_Colegio_Nandu_2026-12-05.pdf',
  );
});
