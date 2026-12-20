import puppeteer from 'puppeteer';
import * as R from '../dist/priomgl-engine.mjs';
const shaders = Object.fromEntries(Object.entries(R).filter(([k]) => k.endsWith('_WGSL')));
import http from 'node:http';
const server = http.createServer((req, res) => { res.writeHead(200, {'Content-Type':'text/html'}); res.end('<html></html>'); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 120000, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const results = await page.evaluate(async (shaders) => {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter.requestDevice();
  const out = {};
  for (const [name, code] of Object.entries(shaders)) {
    const mod = device.createShaderModule({ code });
    const info = await mod.getCompilationInfo();
    out[name] = info.messages.filter(m => m.type === 'error').map(m => `${m.lineNum}:${m.linePos} ${m.message}`);
  }
  return out;
}, shaders);
let bad = 0;
for (const [name, errs] of Object.entries(results)) {
  console.log(name, errs.length ? 'ERROR' : 'ok');
  errs.forEach(e => { console.log('  ', e); bad++; });
}
await browser.close();
server.close();
process.exit(bad ? 1 : 0);
