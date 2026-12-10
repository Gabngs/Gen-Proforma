// Consultas SQLite, compartidas por el celular y la PC.
// "motor" necesita: esquema(sql), consultar(sql, valores) y lote([[sql, valores]]).
import { aNumero, totalGeneral } from '../calculos.js';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS proformas (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente  TEXT NOT NULL,
  fecha    TEXT NOT NULL,
  zona     TEXT NOT NULL DEFAULT '',
  total    REAL NOT NULL,
  emisor   TEXT,
  creada   INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trabajos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  proforma_id  INTEGER NOT NULL,
  descripcion  TEXT NOT NULL,
  precio       REAL NOT NULL,
  cantidad     REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS ajustes (
  clave  TEXT PRIMARY KEY,
  valor  TEXT NOT NULL
);
`;

// El id de la proforma que se acaba de insertar en la misma transacción.
const ULTIMA = "(SELECT seq FROM sqlite_sequence WHERE name = 'proformas')";

export async function crearRepositorio(motor) {
  await motor.esquema(ESQUEMA);

  return {
    // El historial no se modifica: siempre se inserta. Devuelve el id nuevo.
    async agregarProforma({ cliente, fecha, zona = '', items, emisor }) {
      await motor.lote([
        [
          'INSERT INTO proformas (cliente, fecha, zona, total, emisor, creada) VALUES (?, ?, ?, ?, ?, ?)',
          [cliente, fecha, zona, totalGeneral(items), JSON.stringify(emisor ?? null), Date.now()],
        ],
        ...items.map((i) => [
          `INSERT INTO trabajos (proforma_id, descripcion, precio, cantidad) VALUES (${ULTIMA}, ?, ?, ?)`,
          [i.descripcion, aNumero(i.precio), aNumero(i.cantidad)],
        ]),
      ]);
      const [{ id }] = await motor.consultar('SELECT MAX(id) AS id FROM proformas', []);
      return id;
    },

    async listarProformas() {
      const proformas = await motor.consultar('SELECT * FROM proformas', []);
      const trabajos = await motor.consultar('SELECT * FROM trabajos ORDER BY id', []);
      return proformas.map(({ id, cliente, fecha, zona, emisor, creada }) => ({
        id,
        cliente,
        fecha,
        zona,
        creada,
        emisor: JSON.parse(emisor) ?? undefined,
        items: trabajos
          .filter((t) => t.proforma_id === id)
          .map((t) => ({ descripcion: t.descripcion, precio: String(t.precio), cantidad: String(t.cantidad) })),
      }));
    },

    async borrarProforma(id) {
      await motor.lote([
        ['DELETE FROM trabajos WHERE proforma_id = ?', [id]],
        ['DELETE FROM proformas WHERE id = ?', [id]],
      ]);
    },

    async leerConfig() {
      const [fila] = await motor.consultar("SELECT valor FROM ajustes WHERE clave = 'config'", []);
      return fila ? JSON.parse(fila.valor) : null;
    },

    async guardarConfig(config) {
      await motor.lote([
        ["INSERT OR REPLACE INTO ajustes (clave, valor) VALUES ('config', ?)", [JSON.stringify(config)]],
      ]);
    },
  };
}
