import configBase from '../config.json';
import fuenteUrl from '@expo-google-fonts/questrial/400Regular/Questrial_400Regular.ttf?inline';
import { aNumero, dinero, fechaLarga, hoy, nombreArchivo, totalGeneral, totalItem } from './calculos.js';
import { BANCOS, BILLETERAS, normalizarConfig, validarConfig } from './datos.js';
import { agregarProforma, borrarProforma, guardarConfig, leerConfig, listarProformas } from './db/index.js';
import { clientes, filtrar } from './filtros.js';
import { crearPDF } from './pdf.js';
import { compartirPDF, descargarPDF } from './salida.js';

const CLAVE_BORRADOR = 'proforma.borrador';
const TITULOS = { nueva: 'Nueva proforma', historial: 'Historial', datos: 'Mis datos' };

const $ = (id) => document.getElementById(id);
const itemVacio = () => ({ descripcion: '', precio: '', cantidad: '1' });
const vacia = () => ({ cliente: '', fecha: hoy(), zona: '', items: [itemVacio()] });

function leerBorrador() {
  try {
    const borrador = JSON.parse(localStorage.getItem(CLAVE_BORRADOR));
    return Array.isArray(borrador?.items) ? borrador : null;
  } catch {
    return null;
  }
}

let config = normalizarConfig(structuredClone(configBase));
let edicion; // copia de "Mis datos" mientras se edita
let proforma = leerBorrador() ?? vacia();
let guardadas = [];

function avisar(mensaje, esError = false) {
  $('aviso').textContent = mensaje;
  $('aviso').classList.toggle('error', esError);
}

function recordarBorrador() {
  localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(proforma));
}

function actualizar() {
  document.querySelectorAll('#items .item').forEach((fila, i) => {
    fila.querySelector('output').textContent = dinero(totalItem(proforma.items[i]), config.moneda);
  });
  $('total').textContent = dinero(totalGeneral(proforma.items), config.moneda);
  recordarBorrador();
}

function cambio() {
  delete proforma.id; // ya no es igual a la guardada: se guardará como nueva
  proforma.sinGuardar = true;
  avisar('');
  actualizar();
}

function pintarItems() {
  const filas = proforma.items.map((item, i) => {
    const fila = $('plantilla-item').content.firstElementChild.cloneNode(true);
    fila.querySelectorAll('[data-campo]').forEach((input) => {
      input.value = item[input.dataset.campo];
      input.addEventListener('input', () => {
        item[input.dataset.campo] = input.value;
        cambio();
      });
    });
    fila.querySelector('.quitar').addEventListener('click', () => {
      proforma.items.splice(i, 1);
      if (proforma.items.length === 0) proforma.items = [itemVacio()];
      pintarItems();
      cambio();
    });
    return fila;
  });
  $('items').replaceChildren(...filas);
  actualizar();
}

function pintarFormulario() {
  for (const campo of ['cliente', 'fecha', 'zona']) $(campo).value = proforma[campo] ?? '';
  pintarItems();
}

// Pide confirmación antes de reemplazar algo que todavía no se guardó.
function puedeReemplazar() {
  const tieneDatos = proforma.cliente.trim() || proforma.items.some((i) => i.descripcion || i.precio);
  return !proforma.sinGuardar || !tieneDatos || confirm('La proforma actual no está guardada. ¿Descartarla?');
}

function abrirEnFormulario(nueva) {
  proforma = nueva;
  pintarFormulario();
  mostrar('nueva');
}

// Devuelve el primer problema encontrado, o '' si está todo completo.
function revisar(datos) {
  if (!datos.cliente.trim()) return 'Escribe el nombre del cliente.';
  if (!datos.fecha) return 'Elige la fecha.';
  if (datos.items.length === 0) return 'Agrega al menos un trabajo.';
  for (const item of datos.items) {
    if (!item.descripcion.trim()) return 'Hay un trabajo sin descripción.';
    if (!aNumero(item.precio)) return `Falta el precio de "${item.descripcion}".`;
    if (!aNumero(item.cantidad)) return `Falta la cantidad de "${item.descripcion}".`;
  }
  return '';
}

async function guardarActual() {
  // Se ignoran las filas que quedaron en blanco.
  const items = proforma.items.filter((i) => i.descripcion.trim() || i.precio);
  const { sinGuardar, id, ...datos } = { ...proforma, items: items.map((i) => ({ ...i })) };
  const problema = revisar(datos);
  if (problema) {
    avisar(problema, true);
    return null;
  }
  datos.cliente = datos.cliente.trim();
  datos.zona = datos.zona.trim();
  // Se guardan también "Mis datos" de ese momento, para que el PDF no cambie después.
  datos.emisor = structuredClone(config);

  // Si no cambió nada desde que se guardó, no se crea un duplicado.
  const anterior = guardadas.find((g) => g.id === id);
  if (anterior && JSON.stringify(anterior.emisor) === JSON.stringify(datos.emisor)) return anterior;

  datos.id = await agregarProforma(datos);
  proforma.id = datos.id;
  proforma.sinGuardar = false;
  actualizar();
  await cargarGuardadas();
  return datos;
}

const comoDataUrl = (archivo) => new Promise((resolver, rechazar) => {
  const lector = new FileReader();
  lector.onload = () => resolver(lector.result);
  lector.onerror = () => rechazar(lector.error);
  lector.readAsDataURL(archivo);
});

let logo;
async function cargarLogo() {
  if (logo || !config.negocio.logo) return logo;
  const respuesta = await fetch(config.negocio.logo);
  const archivo = await respuesta.blob();
  if (!respuesta.ok || !archivo.type.startsWith('image/')) {
    throw new Error(`no se encontró el logo "${config.negocio.logo}".`);
  }
  logo = await comoDataUrl(archivo);
  return logo;
}

// entregar: compartirPDF o descargarPDF.
async function generarPDF(datos, entregar) {
  const emisor = normalizarConfig(datos.emisor ?? config);
  const doc = crearPDF(datos, emisor, { fuente: fuenteUrl.split(',')[1], logo: await cargarLogo() });
  return entregar(doc, nombreArchivo(datos));
}

// Muestra el error en pantalla en lugar de fallar en silencio.
async function intentar(tarea) {
  try {
    await tarea();
  } catch (error) {
    console.error(error);
    avisar(`Algo salió mal: ${error.message}`, true);
  }
}

async function cargarGuardadas() {
  guardadas = await listarProformas();
  const nombres = clientes(guardadas);

  $('lista-clientes').replaceChildren(...nombres.map((n) => new Option(n)));

  const elegido = $('filtro-cliente').value;
  $('filtro-cliente').replaceChildren(new Option('Todos', ''), ...nombres.map((n) => new Option(n, n)));
  $('filtro-cliente').value = nombres.includes(elegido) ? elegido : '';

  pintarHistorial();
}

function pintarHistorial() {
  const visibles = filtrar(guardadas, {
    texto: $('filtro-texto').value,
    cliente: $('filtro-cliente').value,
    desde: $('filtro-desde').value,
    hasta: $('filtro-hasta').value,
  });
  const suma = visibles.reduce((s, p) => s + totalGeneral(p.items), 0);

  $('resumen').textContent = visibles.length
    ? `${visibles.length} ${visibles.length === 1 ? 'proforma' : 'proformas'} · ${dinero(suma, config.moneda)}`
    : guardadas.length ? 'Ninguna proforma coincide con los filtros.' : 'Todavía no has guardado proformas.';

  $('lista').replaceChildren(...visibles.map(tarjeta));
}

function tarjeta(guardada) {
  const nodo = $('plantilla-guardada').content.firstElementChild.cloneNode(true);
  const dato = (nombre) => nodo.querySelector(`[data-dato="${nombre}"]`);
  const cuantos = guardada.items.length;

  dato('cliente').textContent = guardada.cliente;
  dato('total').textContent = dinero(totalGeneral(guardada.items), config.moneda);
  dato('detalle').textContent = [
    fechaLarga(guardada.fecha),
    guardada.zona,
    `${cuantos} ${cuantos === 1 ? 'trabajo' : 'trabajos'}`,
  ].filter(Boolean).join(' · ');

  const acciones = {
    compartir: async () => avisar(await generarPDF(guardada, compartirPDF)),
    descargar: async () => avisar(await generarPDF(guardada, descargarPDF)),
    reusar: () => {
      if (!puedeReemplazar()) return;
      const { cliente, zona = '', items } = structuredClone(guardada);
      abrirEnFormulario({ cliente, zona, items, fecha: hoy(), sinGuardar: false });
      avisar('Datos copiados. La proforma original no cambia.');
    },
    borrar: async () => {
      if (!confirm(`¿Borrar la proforma de ${guardada.cliente}?`)) return;
      await borrarProforma(guardada.id);
      if (proforma.id === guardada.id) {
        delete proforma.id;
        proforma.sinGuardar = true;
        recordarBorrador();
      }
      await cargarGuardadas();
      avisar('Proforma borrada.');
    },
  };

  nodo.querySelectorAll('[data-accion]').forEach((boton) => {
    boton.addEventListener('click', () => intentar(acciones[boton.dataset.accion]));
  });
  return nodo;
}

function crear(etiqueta, propiedades = {}, ...hijos) {
  const nodo = Object.assign(document.createElement(etiqueta), propiedades);
  nodo.append(...hijos);
  return nodo;
}

// Un campo de "Mis datos" que escribe directo en objeto[clave].
function campo(nombre, objeto, clave, { opciones, sugerencias, modo } = {}) {
  const control = opciones
    ? crear('select', {}, ...opciones.map((o) => new Option(o)))
    : crear('input', { inputMode: modo ?? 'text' });
  if (sugerencias) control.setAttribute('list', sugerencias);
  control.dataset.clave = clave;
  control.value = objeto[clave] ?? '';
  control.addEventListener('input', () => {
    objeto[clave] = control.value;
  });
  return crear('label', {}, nombre, control);
}

// Filas que se pueden agregar y quitar (teléfonos, billeteras, cuentas).
function repetible(id, filas, nueva, campos, textoAgregar) {
  const bloques = filas.map((fila, i) => {
    const quitar = crear('button', { type: 'button', className: 'quitar', textContent: 'Quitar' });
    quitar.addEventListener('click', () => {
      filas.splice(i, 1);
      pintarAjustes();
    });
    return crear('div', { className: 'item' }, ...campos(fila), quitar);
  });
  const agregar = crear('button', { type: 'button', className: 'secundario ancho agregar', textContent: textoAgregar });
  agregar.hidden = filas.length >= 4; // más no caben bien en la hoja
  agregar.addEventListener('click', () => {
    filas.push(nueva());
    pintarAjustes();
  });
  return crear('div', { id }, ...bloques, agregar);
}

const tarjetaDatos = (titulo, ...hijos) =>
  crear('div', { className: 'tarjeta' }, crear('h2', { textContent: titulo }), ...hijos);

function cargarEdicion() {
  edicion = structuredClone(config);
  edicion.contacto.telefonos = edicion.contacto.telefonos.map((numero) => ({ numero }));
  pintarAjustes();
}

function pintarAjustes() {
  const { negocio, contacto, pago } = edicion;
  $('ajustes').replaceChildren(
    tarjetaDatos('Mi servicio',
      campo('Nombre del servicio', negocio, 'nombre'),
      campo('Titular', negocio, 'titular')),
    tarjetaDatos('Contacto',
      repetible('telefonos', contacto.telefonos, () => ({ numero: '' }),
        (t) => [campo('Teléfono', t, 'numero', { modo: 'tel' })], '+ Añadir teléfono'),
      campo('Correo', contacto, 'correo', { modo: 'email' }),
      campo('Dirección', contacto, 'direccion')),
    tarjetaDatos('Yape / Plin',
      repetible('billeteras', pago.billeteras, () => ({ tipo: 'Plin', numero: '' }),
        (b) => [
          campo('Billetera', b, 'tipo', { opciones: BILLETERAS }),
          campo('Número de celular', b, 'numero', { modo: 'tel' }),
        ], '+ Añadir Yape o Plin')),
    tarjetaDatos('Cuentas bancarias',
      campo('Titular de las cuentas', pago, 'titular'),
      repetible('cuentas', pago.cuentas, () => ({ banco: '', numero: '', cci: '' }),
        (c) => [
          campo('Banco', c, 'banco', { sugerencias: 'lista-bancos' }),
          campo('Número de cuenta', c, 'numero', { modo: 'numeric' }),
          campo('CCI (opcional)', c, 'cci', { modo: 'numeric' }),
        ], '+ Añadir cuenta')),
  );
}

function mostrar(vista) {
  for (const nombre of Object.keys(TITULOS)) $(`vista-${nombre}`).hidden = nombre !== vista;
  document.querySelectorAll('nav button').forEach((b) => {
    b.toggleAttribute('aria-current', b.dataset.vista === vista);
  });
  $('barra-total').hidden = vista !== 'nueva';
  $('titulo').textContent = TITULOS[vista];
  avisar('');
  window.scrollTo(0, 0);
}

// Guarda en el historial y luego comparte o descarga.
function guardarYEntregar(entregar) {
  const botones = [$('generar'), $('descargar')];
  botones.forEach((b) => { b.disabled = true; });
  intentar(async () => {
    const datos = await guardarActual();
    if (datos) avisar(`Guardada. ${await generarPDF(datos, entregar)}`);
  }).finally(() => {
    botones.forEach((b) => { b.disabled = false; });
  });
}

$('formulario').addEventListener('submit', (evento) => {
  evento.preventDefault();
  guardarYEntregar(compartirPDF);
});

$('descargar').addEventListener('click', () => guardarYEntregar(descargarPDF));

$('solo-guardar').addEventListener('click', () => intentar(async () => {
  if (await guardarActual()) avisar('Proforma guardada en el historial.');
}));

$('nueva').addEventListener('click', () => {
  if (puedeReemplazar()) abrirEnFormulario(vacia());
});

for (const campo of ['cliente', 'fecha', 'zona']) {
  $(campo).addEventListener('input', () => {
    proforma[campo] = $(campo).value;
    cambio();
  });
}

$('agregar').addEventListener('click', () => {
  proforma.items.push(itemVacio());
  pintarItems();
  $('items').lastElementChild.querySelector('input').focus();
});

for (const id of ['filtro-texto', 'filtro-cliente', 'filtro-desde', 'filtro-hasta']) {
  $(id).addEventListener('input', pintarHistorial);
}

$('limpiar-filtros').addEventListener('click', () => {
  for (const id of ['filtro-texto', 'filtro-cliente', 'filtro-desde', 'filtro-hasta']) $(id).value = '';
  pintarHistorial();
});

$('form-datos').addEventListener('submit', (evento) => {
  evento.preventDefault();
  intentar(async () => {
    const limpio = (valor) => String(valor ?? '').trim();
    const nuevo = structuredClone(edicion);
    for (const grupo of [nuevo.negocio, nuevo.contacto, nuevo.pago]) {
      for (const [clave, valor] of Object.entries(grupo)) {
        if (typeof valor === 'string') grupo[clave] = valor.trim();
      }
    }
    // Las filas que quedaron vacías se descartan.
    nuevo.contacto.telefonos = nuevo.contacto.telefonos.map((t) => limpio(t.numero)).filter(Boolean);
    nuevo.pago.billeteras = nuevo.pago.billeteras
      .map((b) => ({ tipo: b.tipo, numero: limpio(b.numero) }))
      .filter((b) => b.numero);
    nuevo.pago.cuentas = nuevo.pago.cuentas
      .map((c) => ({ banco: limpio(c.banco), numero: limpio(c.numero), cci: limpio(c.cci) }))
      .filter((c) => c.numero || c.cci);

    const problema = validarConfig(nuevo);
    if (problema) return avisar(problema, true);

    await guardarConfig(nuevo);
    config = nuevo;
    cargarEdicion();
    avisar('Tus datos se guardaron.');
  });
});

document.querySelectorAll('nav button').forEach((boton) => {
  boton.addEventListener('click', () => mostrar(boton.dataset.vista));
});

$('lista-bancos').replaceChildren(...BANCOS.map((b) => new Option(b)));
cargarEdicion();
pintarFormulario();
mostrar('nueva');

intentar(async () => {
  const guardada = await leerConfig();
  if (guardada) {
    // El logo viene con la app; lo demás es lo que editó el usuario.
    config = {
      ...config,
      ...normalizarConfig(guardada),
      negocio: { ...guardada.negocio, logo: configBase.negocio.logo },
    };
    cargarEdicion();
  }
  actualizar();
  await cargarGuardadas();
});
