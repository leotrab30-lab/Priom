// Benchmark comparativo Apex 9 vs Apex 10 (headless SwiftShader).
// SwiftShader prueba corrección y conteos, NO rendimiento real en GPU/tablet:
// los ms de CPU son solo referencia de coste del bucle en este entorno.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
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
const browser = await puppeteer.launch({
  headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-webgpu',
    '--enable-features=Vulkan', '--use-angle=swiftshader',
    '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader'],
});
const APEX9 = { drawCalls: 141, triangles: 881651, trees: 1079, grass: 1800, glbPlacements: 50 };
const results = { apex9Baseline: APEX9, nota: 'SwiftShader: conteos y corrección, no rendimiento real', backends: {} };
for (const backend of (process.env.BACKENDS ?? 'webgl2,webgpu').split(',')) {
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 450, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  const url = `http://127.0.0.1:${port}/demo/index.html?backend=${backend}&quality=medium&seed=8&t=8&frames=14`;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__demoDone === true, { timeout: 600000, polling: 500 })
    .catch(() => console.log(backend, 'timeout esperando frames'));
  const info = await page.evaluate(() => {
    const d = window.__engine;
    const hud = d.hudInfo();
    return {
      ready: d.renderer.ready, backend: d.renderer.backend,
      drawCalls: hud.drawCalls, triangles: hud.triangles,
      dynamicScale: hud.dynamicScale, world: hud.world,
      governor: hud.governor, trinityMs: hud.trinity.ms,
      messagesPerCycle: hud.trinity.messagesPerCycle,
    };
  }).catch(e => ({ error: e.message }));
  info.wallMs = Date.now() - t0;
  info.consoleErrors = errors;
  results.backends[backend] = info;
  console.log(backend, JSON.stringify(info));
  await page.close();
}
await browser.close();
server.close();
fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
fs.writeFileSync(path.join(root, 'screenshots', 'benchmark.json'), JSON.stringify(results, null, 2));
console.log('benchmark guardado en screenshots/benchmark.json');
