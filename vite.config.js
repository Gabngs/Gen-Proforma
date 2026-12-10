import { defineConfig } from 'vite';
import { abrirArchivo } from './src/db/archivo.js';

const OPERACIONES = ['agregarProforma', 'listarProformas', 'borrarProforma', 'leerConfig', 'guardarConfig'];

// En la PC, el servidor local guarda los datos en data/proformas.db.
function baseDeDatosLocal() {
  let repositorio;

  async function atender(pedido, respuesta) {
    // Exigir JSON impide que otra página web escriba en la base de datos.
    if (pedido.method !== 'POST' || pedido.headers['content-type'] !== 'application/json') {
      respuesta.statusCode = 405;
      return respuesta.end();
    }
    try {
      let cuerpo = '';
      pedido.setEncoding('utf8');
      for await (const parte of pedido) cuerpo += parte;
      const { operacion, argumento } = JSON.parse(cuerpo);
      if (!OPERACIONES.includes(operacion)) throw new Error('operación desconocida');

      repositorio ??= abrirArchivo(process.env.DB_ARCHIVO ?? 'data/proformas.db');
      const resultado = await (await repositorio)[operacion](argumento);
      respuesta.setHeader('Content-Type', 'application/json');
      respuesta.end(JSON.stringify({ resultado }));
    } catch (error) {
      console.error(error);
      respuesta.statusCode = 500;
      respuesta.end();
    }
  }

  return {
    name: 'base-de-datos-local',
    configureServer: (servidor) => {
      servidor.middlewares.use('/api/db', atender);
    },
    configurePreviewServer: (servidor) => {
      servidor.middlewares.use('/api/db', atender);
    },
  };
}

export default defineConfig({
  plugins: [baseDeDatosLocal()],
});
