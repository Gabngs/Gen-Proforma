// Compartir (WhatsApp, correo, Drive...) o descargar el PDF.
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const base64 = (doc) => doc.output('datauristring').split(',')[1];

export async function compartirPDF(doc, nombre) {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: nombre, data: base64(doc), directory: Directory.Cache });
    try {
      await Share.share({ title: nombre, files: [uri], dialogTitle: 'Compartir proforma' });
    } catch (error) {
      // Cerrar el menú sin elegir nada no es un error.
      if (!/cancel/i.test(error.message)) throw error;
    }
    return '';
  }

  const archivo = new File([doc.output('blob')], nombre, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return '';
    } catch (error) {
      if (error.name === 'AbortError') return '';
    }
  }
  doc.save(nombre);
  return 'Este navegador no puede compartir: se descargó el PDF.';
}

export async function descargarPDF(doc, nombre) {
  if (!Capacitor.isNativePlatform()) {
    doc.save(nombre);
    return 'PDF descargado.';
  }

  // Android 10 o menor pide permiso; las versiones nuevas no.
  await Filesystem.requestPermissions();
  // La hora evita chocar con un archivo anterior del mismo nombre.
  const unico = nombre.replace(/\.pdf$/, `_${Date.now().toString().slice(-6)}.pdf`);
  await Filesystem.writeFile({ path: unico, data: base64(doc), directory: Directory.Documents });
  return `Guardado en la carpeta Documentos: ${unico}`;
}
