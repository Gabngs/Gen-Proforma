// Base de datos SQLite. En el celular es nativa; en la PC la atiende el servidor local.
import { Capacitor } from '@capacitor/core';

let android;

async function pedir(operacion, argumento) {
  if (Capacitor.isNativePlatform()) {
    android ??= import('./android.js').then((m) => m.abrirAndroid());
    return (await android)[operacion](argumento);
  }

  const respuesta = await fetch('/api/db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operacion, argumento }),
  });
  if (!respuesta.ok) throw new Error('no se pudo usar la base de datos. ¿Está corriendo "npm run dev"?');
  return (await respuesta.json()).resultado;
}

export const agregarProforma = (proforma) => pedir('agregarProforma', proforma);
export const listarProformas = () => pedir('listarProformas');
export const borrarProforma = (id) => pedir('borrarProforma', id);
export const leerConfig = () => pedir('leerConfig');
export const guardarConfig = (config) => pedir('guardarConfig', config);
