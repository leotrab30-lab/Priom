// Entrena Caine, Abel y Adán con pares preview/referencia del trazador CPU
// equivalente (escenas de Caine, semillas de validación separadas) y guarda
// pesos + informe en ai/trained/. Uso: npm run build && npm run train
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trainTrinity } from '../dist/priomgl-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const t0 = Date.now();
const { report, abelWeights, adanWeights, caineWeights } = trainTrinity({ epochs: 60 });
const outDir = path.join(root, 'ai', 'trained');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'weights.json'), JSON.stringify(
  { abel: abelWeights, adan: adanWeights, caine: caineWeights }, null, 1));
fs.writeFileSync(path.join(outDir, 'train-report.json'), JSON.stringify(
  { ...report, seconds: (Date.now() - t0) / 1000, date: new Date().toISOString() }, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log(`entrenamiento en ${((Date.now() - t0) / 1000).toFixed(1)} s -> ai/trained/`);
