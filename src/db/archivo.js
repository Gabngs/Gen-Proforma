// SQLite en un archivo, para usar la app en la PC (solo Node).
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { crearRepositorio } from './repositorio.js';

export function abrirArchivo(ruta) {
  mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);

  return crearRepositorio({
    esquema: (sql) => db.exec(sql),
    consultar: (sql, valores) => db.prepare(sql).all(...valores),
    lote: (sentencias) => {
      db.exec('BEGIN');
      try {
        for (const [sql, valores] of sentencias) db.prepare(sql).run(...valores);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  });
}
