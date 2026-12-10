import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineasDePago, normalizarConfig, validarConfig } from '../src/datos.js';

const antiguo = {
  contacto: { telefono: '(+51) 900000000' },
  pago: { titular: 'ANA', yape: '900000000', banco: 'BCP', cuenta: '1234567890123', cci: '00212345678901234567' },
};

test('convierte los datos guardados con el formato anterior', () => {
  const nuevo = normalizarConfig(antiguo);
  assert.deepEqual(nuevo.contacto.telefonos, ['(+51) 900000000']);
  assert.deepEqual(nuevo.pago.billeteras, [{ tipo: 'Yape', numero: '900000000' }]);
  assert.equal(nuevo.pago.cuentas[0].numero, '1234567890123');
  assert.deepEqual(normalizarConfig(nuevo), nuevo);
  assert.equal(validarConfig(nuevo), '');
});

test('rechaza números mal escritos', () => {
  const base = normalizarConfig(antiguo);
  const con = (pago) => validarConfig({ ...base, pago: { ...base.pago, ...pago } });
  assert.match(con({ billeteras: [{ tipo: 'Plin', numero: '12345' }] }), /Plin/);
  assert.match(con({ cuentas: [{ banco: 'BBVA', numero: '', cci: '123' }] }), /CCI/);
  assert.match(con({ cuentas: [{ banco: '', numero: '1234567890', cci: '' }] }), /banco/);
});

test('junta Yape y Plin cuando usan el mismo número', () => {
  const lineas = lineasDePago({
    titular: 'ANA',
    billeteras: [{ tipo: 'Yape', numero: '900000000' }, { tipo: 'Plin', numero: '900000000' }],
    cuentas: [{ banco: 'BBVA', numero: '1234567890', cci: '' }],
  });
  assert.deepEqual(lineas, ['ANA', 'Yape / Plin: 900000000', 'BBVA: 1234567890']);
});
