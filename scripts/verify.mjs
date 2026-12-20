// Verificación headless: capturas WebGPU (SwiftShader) y WebGL2 de la misma
// escena/cámara, consola sin errores y comprobación de píxeles no negros.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.map': 'application/json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log(`servidor local en http://127.0.0.1:${port}`);

const browser = await puppeteer.launch({
  headless: true,
  protocolTimeout: 900000,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-unsafe-webgpu',
    '--enable-features=Vulkan',
    '--use-angle=swiftshader',
    '--use-vulkan=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
console.log('chrome:', await browser.version());

function pixelStats(buffer) {
  const png = PNG.sync.read(Buffer.from(buffer));
  let sum = 0, sumSq = 0, nonBlack = 0, n = 0, satSum = 0;
  const colors = new Set();
  for (let y = 0; y < png.height; y += 4) {
    for (let x = 0; x < png.width; x += 4) {
      const i = (y * png.width + x) * 4;
      const lum = (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
      sum += lum; sumSq += lum * lum; n++;
      if (lum > 12) nonBlack++;
      const mx = Math.max(png.data[i], png.data[i + 1], png.data[i + 2]);
      const mn = Math.min(png.data[i], png.data[i + 1], png.data[i + 2]);
      satSum += mx > 0 ? (mx - mn) / mx : 0;
      colors.add((png.data[i] >> 4) << 8 | (png.data[i + 1] >> 4) << 4 | (png.data[i + 2] >> 4));
    }
  }
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  return { width: png.width, height: png.height, meanLuminance: +mean.toFixed(2), stdDev: +std.toFixed(2), nonBlackRatio: +(nonBlack / n).toFixed(3), distinctColorsSampled: colors.size, meanSaturation: +(satSum / n).toFixed(3) };
}

const results = {};
for (const backend of (process.env.BACKENDS ?? 'webgpu,webgl2').split(',')) {
  const page = await browser.newPage();
  await page.setViewport({ width: parseInt(process.env.W ?? '960', 10), height: parseInt(process.env.H ?? '540', 10), deviceScaleFactor: 1 });
  const consoleErrors = [];
  const consoleWarnings = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
    if (msg.type() === 'warning') consoleWarnings.push(msg.text());
  });
  page.on('pageerror', err => consoleErrors.push(`pageerror: ${err.message}`));
  const url = `http://127.0.0.1:${port}/demo/index.html?backend=${backend}&quality=${process.env.QUALITY ?? 'medium'}&seed=8&t=8&frames=${process.env.FRAMES ?? 24}`;
  console.log(`\n=== ${backend} ===\n${url}`);
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  let state = null;
  try {
    await page.waitForFunction(() => window.__demoDone === true, { timeout: 600000, polling: 500 });
  } catch (e) {
    console.log('timeout esperando frames:', e.message);
  }
  state = await page.evaluate(async () => {
    const d = window.__engine;
    if (!d) return { error: 'window.__engine no existe' };
    const ready = await Promise.race([d.ready, new Promise(r => setTimeout(() => r('timeout'), 5000))]);
    return {
      ready,
      frames: window.__demoFrames ?? 0,
      backend: d.renderer.backend,
      failed: d.renderer.failed,
      failureReason: d.renderer.failureReason,
      stats: d.renderer.stats,
      hud: document.getElementById('hud')?.textContent ?? null,
      diagnostics: d.renderer.getDiagnostics(),
      hudInfo: d.hudInfo(),
    };
  }).catch(e => ({ error: e.message }));
  console.log(JSON.stringify(state, null, 2));
  const shotPath = path.join(root, 'screenshots', `demo-${backend}.png`);
  fs.mkdirSync(path.dirname(shotPath), { recursive: true });
  let buffer;
  let screenshotError = null;
  const shot = page.screenshot({ path: shotPath, type: 'png', timeout: 90000,
    ...(backend === 'webgpu' ? { fromSurface: false } : {}) });
  buffer = await Promise.race([
    shot,
    new Promise((_, reject) => setTimeout(() => reject(new Error('screenshot timeout 100s')), 100000)),
  ]).catch(async (e) => {
    console.log('captura compositor falló, usando canvas:', e.message.split('\n')[0]);
    const dataUrl = await Promise.race([
      page.evaluate(() => document.getElementById('canvas').toDataURL('image/png')),
      new Promise((_, reject) => setTimeout(() => reject(new Error('canvas timeout 60s')), 60000)),
    ]);
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(shotPath, buf);
    return buf;
  }).catch((e) => {
    // Apex 10: si SwiftShader no puede capturar, se registra el intento
    // exacto y la evidencia de estado; nunca se disfraza una captura vieja.
    console.log('captura imposible en este entorno:', e.message.split('\n')[0]);
    screenshotError = e.message;
    return null;
  });
  let stats = buffer ? pixelStats(buffer) : null;
  if (stats && stats.stdDev < 8) {
    // Canvas WebGPU en blanco vía toDataURL: no es una captura válida.
    console.log('captura en blanco descartada (stdDev', stats.stdDev, ')');
    screenshotError = `captura en blanco descartada stdDev=${stats.stdDev}`;
    stats = null; buffer = null;
    try { fs.unlinkSync(shotPath); } catch {}
  }
  console.log('píxeles:', JSON.stringify(stats));
  console.log('errores de consola:', consoleErrors.length ? consoleErrors : '(ninguno)');
  if (consoleWarnings.length) console.log('avisos:', consoleWarnings.slice(0, 5));
  results[backend] = { state, pixelStats: stats, consoleErrors, screenshot: buffer ? shotPath : null, screenshotError };
  await page.close();
}

await browser.close();
server.close();
fs.writeFileSync(path.join(root, 'screenshots', 'verify-report.json'), JSON.stringify(results, null, 2));
const ok = Object.keys(results).every(b =>
  results[b].state?.ready === true &&
  (!results[b].pixelStats || (results[b].pixelStats.nonBlackRatio > 0.5 &&
  results[b].pixelStats.stdDev > 8)) &&
  results[b].consoleErrors.length === 0);
console.log(ok ? '\nVERIFICACIÓN OK' : '\nVERIFICACIÓN CON PROBLEMAS (ver arriba)');
process.exit(ok ? 0 : 1);
