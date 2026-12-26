// Confere o site publicado, só lendo (não envia nem muda nada). Uso: node testes/noar.js [pasta das fotos]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), BASE = 'https://gerengurupi.github.io/monitoria-atendimento/', SAIDA = process.argv[2] || path.join(os.tmpdir(), 'monitoria_noar'); fs.mkdirSync(SAIDA, { recursive: true });
const PAG = [['', 1280, "document.querySelector('.filtro select')&&document.querySelector('.vazio-geral,.enc')"], ['', 390, "document.querySelector('.filtro select')&&document.querySelector('.vazio-geral,.enc')"], ['professor.html', 390, "[...document.querySelectorAll('button')].some(b=>b.textContent==='Começar')"], ['gestor.html', 390, "/Primeiro acesso|Coordenação e gerência/.test(document.querySelector('h1')?.textContent)"]];
const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-')), '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }), espera = ms => new Promise(r => setTimeout(r, ms));
let ruins = 0; const fim = () => { ch.kill(); process.exit(ruins ? 1 : 0); }; setTimeout(() => { ruins++; console.log('FALHOU: tempo esgotado'); fim(); }, 55000);
(async () => {
  const porta = await new Promise(r => ch.stderr.on('data', d => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) r(m[1]); })), url = (await (await fetch(`http://127.0.0.1:${porta}/json/version`)).json()).webSocketDebuggerUrl;
  await Promise.all(PAG.map(async ([p, w, pronto], i) => {
    const ws = new WebSocket(url), pend = {}, erros = []; let id = 0, sid; await new Promise(r => ws.onopen = r);
    ws.onmessage = m => { const d = JSON.parse(m.data); if (pend[d.id]) { pend[d.id](d.result || d); delete pend[d.id]; } if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description); };
    const cmd = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params, sessionId: sid })); }), js = async e => (await cmd('Runtime.evaluate', { expression: e, returnByValue: true })).result?.value;
    const ctx = (await cmd('Target.createBrowserContext')).browserContextId, t = (await cmd('Target.createTarget', { url: 'about:blank', browserContextId: ctx })).targetId; sid = (await cmd('Target.attachToTarget', { targetId: t, flatten: true })).sessionId; await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 700 });
    const t0 = Date.now(); await cmd('Page.navigate', { url: BASE + p }); let ok = false; while (!ok && Date.now() - t0 < 40000) { await espera(150); ok = await js(`!!(${pronto})`); }
    const seg = ((Date.now() - t0) / 1000).toFixed(1); await espera(300); const cabe = await js('document.documentElement.scrollWidth<=innerWidth'); if (!ok || erros.length || !cabe) ruins++;
    console.log((ok && cabe && !erros.length ? 'ok     ' : 'FALHOU ') + (p || 'aluno') + ' ' + w + 'px em ' + seg + ' s', erros.join(' '), ok ? '' : await js("document.querySelector('main').textContent.slice(0,200)"));
    const r = await cmd('Page.captureScreenshot', {}); fs.writeFileSync(path.join(SAIDA, `noar_${i}.png`), Buffer.from(r.data, 'base64'));
  })); fim();
})();
