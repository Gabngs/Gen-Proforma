const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// Convierte lo escrito en el formulario a número. Acepta coma decimal.
export function aNumero(valor) {
  const numero = Number(String(valor).trim().replace(',', '.'));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

// Se calcula en céntimos para evitar errores de decimales.
export function totalItem(item) {
  const centimos = Math.round(aNumero(item.precio) * 100);
  return Math.round(centimos * aNumero(item.cantidad)) / 100;
}

export function totalGeneral(items) {
  const centimos = items.reduce((suma, item) => suma + Math.round(totalItem(item) * 100), 0);
  return centimos / 100;
}

export function dinero(monto, moneda) {
  const texto = monto.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${moneda} ${texto}`;
}

// "2026-12-05" -> "05 de Diciembre, 2026"
export function fechaLarga(iso) {
  const [anio, mes, dia] = String(iso).split('-');
  if (!dia) return '';
  return `${dia} de ${MESES[Number(mes) - 1]}, ${anio}`;
}

// Fecha local del dispositivo en formato AAAA-MM-DD.
export function hoy(fecha = new Date()) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function nombreArchivo({ cliente, fecha }) {
  const limpio = cliente
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `Proforma_${limpio || 'cliente'}_${fecha}.pdf`;
}
