import { jsPDF } from 'jspdf';
import { aNumero, dinero, fechaLarga, totalGeneral, totalItem } from './calculos.js';
import { lineasDePago } from './datos.js';

// Medidas en milímetros sobre una hoja A4.
const IZQ = 22;
const DER = 190;
const CENTRO = (IZQ + DER) / 2;
const COL_PRECIO = 120;
const COL_CANTIDAD = 147;
const ANCHO_DESCRIPCION = 82;
const LIMITE_TABLA = 255; // hasta dónde pueden llegar las filas en una hoja
const Y_PAGO = 237;
const Y_TABLA_SIGUIENTE = 50; // inicio de la tabla desde la segunda hoja

const AZUL = [31, 58, 95];
const NARANJA = [242, 140, 40];
const NEGRO = [35, 39, 47];

const anchoDe = (doc, valor, espacio) => doc.getTextWidth(valor) + espacio * Math.max(valor.length - 1, 0);

// Escribe texto con letras espaciadas; si no cabe en anchoMax, reduce la letra.
function texto(doc, contenido, x, y, { tam = 11, espacio = 0.15, alinear = 'left', anchoMax, color = NEGRO } = {}) {
  const valor = String(contenido);
  let tamano = tam;
  doc.setFontSize(tamano);
  while (anchoMax && anchoDe(doc, valor, espacio) > anchoMax && tamano > 6) {
    tamano -= 0.5;
    doc.setFontSize(tamano);
  }
  const ancho = anchoDe(doc, valor, espacio);
  const inicio = alinear === 'right' ? x - ancho : alinear === 'center' ? x - ancho / 2 : x;
  doc.setTextColor(...color);
  doc.text(valor, inicio, y, { charSpace: espacio });
}

// Parte una descripción larga en renglones que no invadan la columna de precio.
function renglonesDe(doc, descripcion, tam, espacio) {
  doc.setFontSize(tam);
  let ancho = ANCHO_DESCRIPCION;
  let renglones = doc.splitTextToSize(descripcion.trim(), ancho);
  while (ancho > 20 && renglones.some((r) => anchoDe(doc, r, espacio) > ANCHO_DESCRIPCION)) {
    ancho -= 2;
    renglones = doc.splitTextToSize(descripcion.trim(), ancho);
  }
  return renglones;
}

function linea(doc, y, grosor = 0.2, color = [190, 196, 206]) {
  doc.setDrawColor(...color);
  doc.setLineWidth(grosor);
  doc.line(IZQ, y, DER, y);
}

function encabezado(doc, config, logo) {
  let anchoMax = DER - IZQ;
  if (logo) {
    const { width, height } = doc.getImageProperties(logo);
    const escala = Math.min(62 / width, 24 / height);
    doc.addImage(logo, 'PNG', IZQ - 2, 16, width * escala, height * escala, 'logo', 'FAST');
    anchoMax -= 68;
  }
  texto(doc, config.negocio.nombre, DER, 27, { tam: 21, espacio: 0.6, alinear: 'right', anchoMax, color: AZUL });
  texto(doc, config.negocio.titular, DER, 35, { tam: 10, espacio: 0.6, alinear: 'right', anchoMax });
}

function pie(doc, config) {
  const { direccion, correo, telefonos } = config.contacto;
  linea(doc, 267, 0.8, AZUL);
  texto(doc, direccion ?? '', CENTRO, 273, { tam: 10.5, alinear: 'center', anchoMax: DER - IZQ });
  const datos = [correo && `Correo: ${correo}`, telefonos.length && `Tel: ${telefonos.join(' / ')}`].filter(Boolean).join('  |  ');
  texto(doc, datos, CENTRO, 278.5, { tam: 10.5, alinear: 'center', anchoMax: DER - IZQ });
}

function cabeceraTabla(doc, y) {
  const estilo = { tam: 10, espacio: 0.4, color: AZUL };
  linea(doc, y);
  texto(doc, 'DESCRIPCIÓN', IZQ, y + 8, estilo);
  texto(doc, 'PRECIO', COL_PRECIO, y + 8, { ...estilo, alinear: 'center' });
  texto(doc, 'CANTIDAD', COL_CANTIDAD, y + 8, { ...estilo, alinear: 'center' });
  texto(doc, 'TOTAL', DER, y + 8, { ...estilo, alinear: 'right' });
  linea(doc, y + 13, 0.8, AZUL);
  return y + 13;
}

function formaDePago(doc, filas, y) {
  texto(doc, 'FORMA DE PAGO', IZQ, y, { tam: 11, espacio: 0.4, color: AZUL });
  doc.setFillColor(...NARANJA);
  doc.rect(IZQ, y + 2, 14, 0.8, 'F');
  filas.forEach((fila, i) => texto(doc, fila, IZQ, y + 8.5 + i * 5, { tam: 10.5, anchoMax: DER - IZQ }));
}

// recursos.fuente: la letra en base64. recursos.logo: la imagen como data URL.
export function crearPDF(proforma, config, { fuente, logo } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  if (fuente) {
    doc.addFileToVFS('Questrial.ttf', fuente);
    doc.addFont('Questrial.ttf', 'Questrial', 'normal');
    doc.setFont('Questrial');
  }
  const moneda = config.moneda;

  // Con más cuentas o billeteras, el bloque de pago empieza más arriba.
  const pagos = lineasDePago(config.pago);
  const yPago = Math.min(Y_PAGO, 253.5 - (pagos.length - 1) * 5);

  encabezado(doc, config, logo);
  texto(doc, 'PROFORMA', IZQ, 56, { tam: 22, espacio: 1, color: AZUL });

  const datos = [
    ['CLIENTE', proforma.cliente.trim().toUpperCase()],
    ['FECHA', fechaLarga(proforma.fecha)],
    ['ZONA', proforma.zona?.trim()],
  ].filter(([, valor]) => valor); // la zona es opcional

  let y = 68;
  for (const [etiqueta, valor] of datos) {
    texto(doc, `${etiqueta}:`, IZQ, y, { tam: 10, espacio: 0.4, color: AZUL });
    texto(doc, valor, 48, y, { tam: 11.5, espacio: 0.3, anchoMax: DER - 48 });
    y += 8;
  }
  y = cabeceraTabla(doc, y - 3);

  const nuevaHoja = () => {
    pie(doc, config);
    doc.addPage();
    encabezado(doc, config, logo);
  };

  for (const item of proforma.items) {
    const renglones = renglonesDe(doc, item.descripcion, 11, 0.15);
    const alto = 10 + (renglones.length - 1) * 5;

    if (y + alto > LIMITE_TABLA) {
      nuevaHoja();
      y = cabeceraTabla(doc, Y_TABLA_SIGUIENTE);
    }

    const base = y + 6.5;
    renglones.forEach((r, i) => texto(doc, r, IZQ, base + i * 5));
    texto(doc, dinero(aNumero(item.precio), moneda), COL_PRECIO, base, { alinear: 'center', anchoMax: 28 });
    texto(doc, String(aNumero(item.cantidad)), COL_CANTIDAD, base, { alinear: 'center', anchoMax: 18 });
    texto(doc, dinero(totalItem(item), moneda), DER, base, { alinear: 'right', anchoMax: 30 });

    y += alto;
    linea(doc, y);
  }

  // El total y la forma de pago van siempre juntos en la última hoja.
  if (y + 14 > yPago - 6) {
    nuevaHoja();
    y = Y_TABLA_SIGUIENTE;
  }
  const totalY = y + 11;
  texto(doc, 'TOTAL', 138, totalY, { tam: 15, espacio: 0.6, alinear: 'right', color: AZUL });
  texto(doc, dinero(totalGeneral(proforma.items), moneda), DER, totalY, {
    tam: 15, espacio: 0.4, alinear: 'right', anchoMax: 48, color: AZUL,
  });

  formaDePago(doc, pagos, yPago);
  pie(doc, config);

  const hojas = doc.getNumberOfPages();
  if (hojas > 1) {
    for (let i = 1; i <= hojas; i++) {
      doc.setPage(i);
      texto(doc, `Hoja ${i} de ${hojas}`, DER, 287, { tam: 9, alinear: 'right' });
    }
  }
  return doc;
}
