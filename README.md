# Gen-Proforma

App para crear proformas en PDF, guardarlas en SQLite y compartirlas por WhatsApp. Funciona en Android sin internet.

## Usar en la PC

Requiere Node 24 o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Los datos se guardan en `data/proformas.db`, que puedes abrir con [DB Browser for SQLite](https://sqlitebrowser.org/).

| Tabla | Contenido |
|---|---|
| `proformas` | cliente, fecha, zona, total |
| `trabajos` | descripción, precio y cantidad de cada proforma |
| `ajustes` | datos del servicio, contacto y pagos |

## Datos propios

Se editan en la app, en **Mis datos**. Para que vengan precargados en un APK compilado en tu PC, edita `config.json` (se crea solo a partir de `config.example.json` y no se sube al repositorio).

## Compilar el APK en la PC

Requiere JDK 21 y el SDK de Android.

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

El archivo queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Publicar una versión

```bash
npm version patch          # 1.0.0 -> 1.0.1 y crea el tag (usa minor o major si el cambio es grande)
git push --follow-tags
```

GitHub compila el APK y lo deja en la sección **Releases**. Ese APK trae datos de ejemplo: complétalos una vez en **Mis datos**.

## Firma del APK

Android solo actualiza una app sin borrar sus datos si el APK nuevo tiene **la misma firma** que el instalado. Para que GitHub firme igual que tu PC, crea el secreto `ANDROID_KEYSTORE_BASE64` en *Settings → Secrets and variables → Actions* con el resultado de (Git Bash):

```bash
base64 -w0 ~/.android/debug.keystore | clip
```

Guarda una copia de ese archivo `debug.keystore`. No lo subas al repositorio.
