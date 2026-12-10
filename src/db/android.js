// SQLite nativo del celular.
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { crearRepositorio } from './repositorio.js';

export async function abrirAndroid() {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  await sqlite.checkConnectionsConsistency();
  const existe = (await sqlite.isConnection('proformas', false)).result;
  const db = existe
    ? await sqlite.retrieveConnection('proformas', false)
    : await sqlite.createConnection('proformas', false, 'no-encryption', 1, false);
  await db.open();

  return crearRepositorio({
    esquema: (sql) => db.execute(sql),
    consultar: async (sql, valores) => (await db.query(sql, valores)).values ?? [],
    lote: (sentencias) => db.executeSet(sentencias.map(([statement, values]) => ({ statement, values }))),
  });
}
