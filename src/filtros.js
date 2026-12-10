// Minúsculas y sin tildes, para que "Psicologia" encuentre "Psicología".
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Filtra y ordena el historial: la fecha más reciente primero.
export function filtrar(proformas, { texto = '', cliente = '', desde = '', hasta = '' } = {}) {
  const buscado = normalizar(texto);
  const elegido = normalizar(cliente);

  return proformas
    .filter((p) => {
      if (elegido && normalizar(p.cliente) !== elegido) return false;
      if (desde && p.fecha < desde) return false;
      if (hasta && p.fecha > hasta) return false;
      if (!buscado) return true;
      const contenido = [p.cliente, p.zona, ...p.items.map((i) => i.descripcion)].join(' ');
      return normalizar(contenido).includes(buscado);
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
}

// Lista de clientes sin repetidos, en orden alfabético.
export function clientes(proformas) {
  const unicos = new Map(proformas.map((p) => [normalizar(p.cliente), p.cliente.trim()]));
  return [...unicos.values()].sort((a, b) => a.localeCompare(b, 'es'));
}
