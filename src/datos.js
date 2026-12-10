// Datos del proveedor: opciones, formato y validación.
export const BILLETERAS = ['Yape', 'Plin'];

export const BANCOS = [
  'BCP', 'BBVA', 'Interbank', 'Scotiabank', 'Banco de la Nación', 'BanBif', 'Pichincha',
  'Banco Falabella', 'Banco Ripley', 'Mibanco', 'Caja Arequipa', 'Caja Huancayo', 'Caja Piura',
];

const soloDigitos = (valor) => String(valor).replace(/[\s-]/g, '');

// Convierte el formato antiguo (un teléfono, un Yape, una cuenta) a listas.
export function normalizarConfig(config) {
  const { telefono, ...contacto } = config.contacto ?? {};
  const { yape, banco, cuenta, cci, ...pago } = config.pago ?? {};
  return {
    ...config,
    contacto: { ...contacto, telefonos: contacto.telefonos ?? [telefono].filter(Boolean) },
    pago: {
      ...pago,
      billeteras: pago.billeteras ?? (yape ? [{ tipo: 'Yape', numero: yape }] : []),
      cuentas: pago.cuentas ?? (cuenta || cci ? [{ banco: banco ?? '', numero: cuenta ?? '', cci: cci ?? '' }] : []),
    },
  };
}

// Devuelve el primer dato mal escrito, o '' si todo está bien.
export function validarConfig({ contacto, pago }) {
  for (const telefono of contacto.telefonos) {
    if (!/^[\d\s()+-]+$/.test(telefono) || telefono.replace(/\D/g, '').length < 6) {
      return `El teléfono "${telefono}" no es válido.`;
    }
  }
  for (const { tipo, numero } of pago.billeteras) {
    if (!/^9\d{8}$/.test(soloDigitos(numero))) {
      return `El número de ${tipo} debe tener 9 dígitos y empezar con 9.`;
    }
  }
  for (const { banco, numero, cci } of pago.cuentas) {
    if (!banco.trim()) return 'Falta el nombre del banco en una cuenta.';
    if (numero && !/^\d{8,20}$/.test(soloDigitos(numero))) {
      return `El número de cuenta de ${banco} debe tener entre 8 y 20 dígitos.`;
    }
    if (cci && !/^\d{20}$/.test(soloDigitos(cci))) return `El CCI de ${banco} debe tener 20 dígitos.`;
  }
  return '';
}

// Renglones de "Forma de pago". Billeteras con el mismo número van juntas.
export function lineasDePago({ titular, billeteras = [], cuentas = [] }) {
  const porNumero = new Map();
  for (const { tipo, numero } of billeteras) {
    porNumero.set(numero, [...(porNumero.get(numero) ?? []), tipo]);
  }
  return [
    titular,
    ...[...porNumero].map(([numero, tipos]) => `${tipos.join(' / ')}: ${numero}`),
    ...cuentas.flatMap(({ banco, numero, cci }) => [
      numero && `${banco}: ${numero}`,
      cci && `${numero ? 'CCI' : `CCI ${banco}`}: ${cci}`,
    ]),
  ].filter(Boolean);
}
