// Crea config.json a partir del ejemplo cuando aún no existe.
import { copyFileSync, existsSync } from 'node:fs';

if (!existsSync('config.json')) {
  copyFileSync('config.example.json', 'config.json');
  console.log('Se creó config.json. Edítalo con tus datos.');
}
