// Percurso completo no Chrome, com o servidor num Google simulado. Uso: node testes/telas.js [pasta das fotos]
// As três partes rodam ao mesmo tempo. Só uma: --parte=fluxo, --parte=aluno ou --parte=quadro
// node testes/telas.js --servir -> site com dados de exemplo em http://localhost:8135 (login gerente, senha gestor-teste)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const M = require('./gas_mock.js'), WEB = path.join(__dirname, '..'), SERVIR = process.argv.includes('--servir'), PARTE = (process.argv.find(x => /^--parte=/.test(x)) || '').slice(8), SAIDA = (process.argv[2] && !process.argv[2].startsWith('--') && process.argv[2]) || path.join(os.tmpdir(), 'monitoria_telas'); fs.mkdirSync(SAIDA, { recursive: true });
if (!SERVIR && !PARTE) return Promise.all(['fluxo', 'aluno', 'quadro'].map(p => new Promise(r => spawn(process.execPath, [__filename, SAIDA, '--parte=' + p], { stdio: 'inherit' }).on('exit', r)))).then(c => process.exit(c.some(Boolean) ? 1 : 0));
const gs = path.join(os.tmpdir(), 'mon_telas_' + process.pid + '.gs'); fs.writeFileSync(gs, require('../servidor/montar.js'));
const amb = M.criarAmbiente(), G = M.carregar(gs, amb), TIPO = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/api') { let b = ''; q.on('data', d => b += d).on('end', () => { r.setHeader('content-type', 'application/json'); r.end((q.method === 'POST' ? G.doPost({ postData: { contents: b } }) : G.doGet({ parameter: Object.fromEntries(u.searchParams) })).conteudo); }); return; }
  if (u.pathname === '/config.js') { r.setHeader('content-type', 'text/javascript'); return r.end("window.MONITORIA_API='/api'"); }
  const p = path.join(WEB, u.pathname.replace(/\/$/, '/index.html')); fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPO[path.extname(p)] || 'text/plain' }); r.end(b); });
});
const api = (a, d) => amb.api(G, a, d), chave = (l, s) => crypto.pbkdf2Sync(s, 'monitoria-gurupi|' + l, 210000, 32, 'sha256').toString('hex');
const A = ['administracao', 'agropecuaria', 'edificacoes', 'teatro'], S = ['1º ano', '2º ano', '3º ano'], T = (cs, ss) => cs.flatMap(c => ss.map(s => A[c] + '|' + S[s]));
// Nomes inventados
const EX = [['Física', 'Professora Exemplo Um', 'Sala 4', T([0, 1, 2, 3], [0, 1, 2]), [[0, '13:30', '15:00'], [2, '15:00', '16:30']]], ['Matemática', 'Professor Exemplo Dois', 'Sala 7', T([0, 2], [0, 1]), [[1, '13:30', '15:30'], [3, '13:30', '15:00']]], ['Química', 'Professora Exemplo Três', 'Laboratório de Química', T([1], [0, 1, 2]), [[1, '14:00', '16:00']]],
  ['Matemática', 'Monitor Exemplo Quatro', 'Biblioteca', T([0, 1, 2, 3], [0]), [[0, '15:30', '17:00'], [2, '13:30', '15:00'], [4, '14:00', '16:00']], 'Monitor'], ['Língua Portuguesa', 'Professor Exemplo Cinco', 'Sala 2', T([3], [0, 1, 2]), [[0, '14:00', '15:30'], [3, '16:00', '18:00']]], ['História', 'Professora Exemplo Seis', 'Sala 5', T([0, 1, 2, 3], [2]), [[2, '16:30', '18:00'], [4, '13:30', '15:00']]]];
let n = 0, ruins = 0; const ok = (nome, v, x) => { n++; if (!v) { ruins++; console.log('FALHOU', nome, x ?? ''); } }, espera = ms => new Promise(r => setTimeout(r, ms));
const BIO = ['Biologia', 'Professora Exemplo Sete', 'Sala 9', T([1], [1]), [[0, '14:00', '15:00'], [3, '17:30', '18:00']]];
function semear(token) { EX.concat(PARTE === 'fluxo' ? [] : [BIO]).forEach((e, i) => { const r = api('enviar', { envio: 'exemplo-000' + i, dados: { tipo: e[5] || 'Professor', responsavel: e[5] ? 'Professor Exemplo Dois' : '', nome: e[1], email: 'exemplo' + i + '@ifto.edu.br', disciplina: e[0], sala: e[2], turmas: e[3], sessoes: e[4].map(s => ({ dia: s[0], ini: s[1], fim: s[2] })), obs: i ? '' : 'Traga calculadora' } }); if (r.erro) throw Error(r.erro); api('decidir', { token, codigo: r.codigo, versao: 1, decisao: 'Deferido' }); const p = api('publicar', { token, itens: [{ codigo: r.codigo, versao: 2 }] }); if (p.erro) throw Error(p.erro); }); }
const primeiro = () => { api('estado'); return api('primeiroAcesso', { codigo: amb.props.CODIGO, login: 'gerente', nome: 'Gerente', chave: chave('gerente', 'gestor-teste') }).token; };
if (SERVIR) { semear(primeiro()); srv.listen(8135, () => console.log('http://localhost:8135/  gestor: gerente / gestor-teste')); return; }
srv.listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, dl = path.join(SAIDA, 'baixados' + PARTE); fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl);
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-')), '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const fim = () => { console.log(`telas ${PARTE || 'todas'}: ${n - ruins} de ${n} verificações passaram. Fotos em ${SAIDA}`); ch.kill(); srv.close(); process.exit(ruins ? 1 : 0); }; setTimeout(() => { ruins++; console.log('FALHOU: tempo esgotado'); fim(); }, 100000);
  const porta = await new Promise(r => ch.stderr.on('data', d => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) r(m[1]); })), wsUrl = (await (await fetch(`http://127.0.0.1:${porta}/json/version`)).json()).webSocketDebuggerUrl;
  async function aba(w = 1280, hh = 900, escuro) {
    const ws = new WebSocket(wsUrl), pend = {}, erros = []; let id = 0, sid; await new Promise(r => ws.onopen = r);
    ws.onmessage = m => { const d = JSON.parse(m.data); if (pend[d.id]) { pend[d.id](d.result || d); delete pend[d.id]; } if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Page.javascriptDialogOpening') cmd('Page.handleJavaScriptDialog', { accept: true }); };
    const cmd = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params, sessionId: sid })); });
    const ctx = (await cmd('Target.createBrowserContext')).browserContextId, t = (await cmd('Target.createTarget', { url: 'about:blank', browserContextId: ctx })).targetId; await cmd('Browser.setDownloadBehavior', { behavior: 'allow', browserContextId: ctx, downloadPath: dl });
    sid = (await cmd('Target.attachToTarget', { targetId: t, flatten: true })).sessionId; await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 1, mobile: w < 700 }); await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: escuro ? 'dark' : 'light' }] });
    const D = "([...document.querySelectorAll('dialog[open]')].at(-1)||document)";
    const a = { erros, cmd, js: async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description + '\n em ' + e.slice(0, 160)); return r.result?.value; },
      ir: async u => { await cmd('Page.navigate', { url: 'about:blank' }); await cmd('Page.navigate', { url: base + u }); for (let i = 0; i < 100; i++) { await espera(60); if (await a.js("location.href!=='about:blank'&&document.readyState==='complete'&&!document.querySelector('.carrega')").catch(() => false)) break; } await espera(120); },
      ate: async (e, nome, ms = 9000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await a.js(`!!(${e})`).catch(() => false)) { ok(nome || e, true); return; } await espera(80); } ok(nome || e, false, await a.js("[...document.querySelectorAll('.erro,#recado,.vazio-geral')].map(x=>x.textContent).join(' / ')")); },
      clica: async t => { if (!await a.js(`(()=>{const b=[...${D}.querySelectorAll('button,a')].find(x=>(x.textContent.trim()===${JSON.stringify(t)}||x.getAttribute('aria-label')===${JSON.stringify(t)})&&!x.disabled&&x.offsetWidth);if(!b)return false;b.click();return true})()`)) ok('achar botão ' + t, false); await espera(80); },
      clicaCom: async t => { if (!await a.js(`(()=>{const b=[...document.querySelectorAll('.filtro .ficha')].find(x=>x.textContent.includes(${JSON.stringify(t)}));if(!b)return false;b.click();return true})()`)) ok('achar opção ' + t, false); await espera(80); },
      por: (rot, v) => a.js(`(()=>{const l=[...${D}.querySelectorAll('.campo')].find(x=>x.querySelector('label').textContent.startsWith(${JSON.stringify(rot)}));const e=l.querySelector('input,textarea,select');e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input'))})()`),
      foto: async nome => { const c = (await cmd('Page.getLayoutMetrics')).cssContentSize, r = await cmd('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: c.width, height: c.height, scale: 1 } }); fs.writeFileSync(path.join(SAIDA, nome + '.png'), Buffer.from(r.data, 'base64')); },
      cabe: async nome => ok('sem rolagem lateral: ' + nome, await a.js('document.documentElement.scrollWidth<=innerWidth'), await a.js('document.documentElement.scrollWidth')) };
    return a;
  }
  const tem = (t, s = 'main') => `document.querySelector('${s}').textContent.includes(${JSON.stringify(t)})`, limpo = (...as) => as.forEach((a, i) => ok('sem erro de script na aba ' + i, !a.erros.length, a.erros.join('\n')));
  const PARTES = {
    fluxo: async () => {
      const [g, p, al] = await Promise.all([aba(), aba(390, 844), aba()]);
      await al.ir(''); await al.ate(tem('ainda não foram publicados'), 'aluno sem horários');
      await g.ir('gestor.html'); await g.ate(tem('Primeiro acesso'), 'primeiro acesso'); await g.por('Código', amb.props.CODIGO); await g.por('Seu nome', 'Gerente'); await g.por('Login', 'gerente'); await g.por('Senha', 'gestor-teste'); await g.clica('Criar acesso'); await g.ate(tem('Nenhum pedido'), 'gerente entrou');
      semear(await g.js("sessionStorage.getItem('monitoria.token')"));
      await p.ir('professor.html'); await p.foto('p1_inicio'); await p.clica('Começar'); await p.clica('Enviar para a coordenação'); await p.ate("!document.querySelector('.erro').hidden", 'formulário vazio é barrado');
      await p.por('Seu nome', 'Pessoa de Teste'); await p.por('Seu e-mail', 'teste@ifto.edu.br'); await p.por('Disciplina', 'Biologia'); await p.por('Sala', 'sala 04'); await p.clica('Agropecuária, 2º ano'); await p.clica('Segunda, 14:00 às 14:30'); await p.clica('Segunda, 14:30 às 15:00'); await p.clica('Quinta, 17:30 às 18:00');
      ok('resumo junta', (await p.js("document.querySelector('.resumo').textContent")).startsWith('Segunda, 14:00 às 15:00 · Quinta, 17:30 às 18:00. Total: 1h30')); await p.cabe('formulário'); await p.foto('p2_formulario'); await p.clica('Enviar para a coordenação'); await p.ate(tem('Horário enviado'), 'enviou'); await p.foto('p3_enviado');
      // coordenador
      await g.clica('Acessos'); await g.por('Nome', 'Coordenadora Teste'); await g.por('Curso', 'Teatro'); await g.por('Login', 'coord'); await g.clica('Criar acesso'); await g.ate("document.querySelector('.codigo')", 'senha provisória'); const prov = (await g.js("document.querySelector('.codigo').textContent")).split(' / ')[1]; await g.foto('g4_acessos');
      const c = await aba(390, 844); await c.ir('gestor.html'); await c.por('Login', 'coord'); await c.por('Senha', prov); await c.clica('Entrar'); await c.ate(tem('Crie sua senha'), 'obriga a trocar'); await c.por('Senha atual', prov); await c.por('Senha nova', 'nova-senha-1'); await c.por('Repita', 'nova-senha-1'); await c.clica('Salvar senha'); await c.ate(tem('Biologia'), 'coordenador vê o pedido');
      ok('aviso de conflito de sala', await c.js(tem('Conflito de horário'))); ok('coordenador não vê acessos', !await c.js(tem('Acessos', '.abas'))); await c.cabe('gestor no celular'); await c.foto('g1_analisar_cel');
      await c.clica('Devolver'); await c.por('Recado', 'Trocar de sala'); await c.foto('g1b_devolver'); await c.clica('Devolver'); await c.ate(tem('Nenhum pedido'), 'devolveu');
      const cod = await p.js('location.hash.slice(1)'); await p.ir('professor.html#' + cod); await p.ate(tem('Trocar de sala'), 'professor vê o recado'); await p.clica('Corrigir'); ok('grade volta marcada', await p.js("document.querySelectorAll('.grade [aria-pressed=true]').length===3")); await p.por('Sala', 'Sala 9'); await p.clica('Enviar correção'); await p.ate(tem('Em análise'), 'corrigiu');
      await g.clica('Atualizar'); await g.ate("document.querySelector('.abas').textContent.includes('Para analisar1')", 'contador'); await g.clica('Para analisar1'); await g.ate(tem('Sala 9'), 'gerente vê a correção'); await g.foto('g2_analisar'); ok('sem conflito agora', !await g.js(tem('Conflito de horário'))); await g.clica('Deferir'); await g.ate("document.querySelector('.abas').textContent.includes('publicar1')", 'deferiu');
      await al.ir(''); ok('deferido não aparece ao aluno', !await al.js(tem('Biologia'))); await g.clica('Pronto para publicar1'); await g.ate(tem('Prévia'), 'prévia'); await g.foto('g3_publicar'); await g.clica('Publicar agora'); await g.ate(tem('Quadro para divulgar'), 'publicou'); await g.foto('g5_noar');
      await al.ir(''); await al.ate(tem('Biologia'), 'aluno vê o publicado');
      await p.ir('professor.html#' + cod); await p.ate(tem('Está no ar'), 'professor vê publicado'); await p.clica('Encerrar atendimento'); await p.ate(tem('pediu para encerrar'), 'pede para encerrar');
      limpo(g, p, al, c);
    },
    aluno: async () => {
      semear(primeiro()); const [al, cel] = await Promise.all([aba(), aba(390, 844)]);
      await al.ir(''); await al.ate(tem('Biologia'), 'abre com os horários'); await al.foto('a1_todos'); await al.cabe('aluno no computador'); await al.js("[...document.querySelectorAll('.filtro .curso')][1].querySelectorAll('button')[1].click()"); ok('por turma', await al.js(tem('Agropecuária, 2º ano', 'h2') + "&&!" + tem('Língua Portuguesa', '.semana'))); await al.foto('a2_turma');
      ok('endereço da turma', decodeURIComponent(await al.js('location.hash')).includes('agropecuaria|2º')); await al.clica('Disciplina'); await al.clicaCom('Matemática'); ok('disciplina junta professor e monitor', await al.js("document.querySelectorAll('.enc').length===5&&[...document.querySelectorAll('.enc h4')].every(x=>x.textContent==='Matemática')")); await al.clica('Professor ou monitor'); await al.foto('a3_professor'); await al.clicaCom('Professor Exemplo Dois'); ok('professor inclui a monitoria dele', await al.js("document.querySelectorAll('.enc').length===5"));
      await al.js("(()=>{const b=document.querySelector('[type=search]');b.value='quimica terca';b.dispatchEvent(new Event('input'))})()"); ok('busca sem acento', await al.js("document.querySelectorAll('.enc').length===1"));
      await cel.ir('#turma=' + encodeURIComponent('administracao|1º ano')); await cel.ate(tem('Administração, 1º ano', '.escolhido'), 'link da turma abre certo'); await cel.cabe('aluno no celular'); await cel.foto('a4_celular'); const esc = await aba(390, 844, true); await esc.ir(''); await esc.ate(tem('Biologia')); await esc.foto('a5_escuro');
      ok('filtro recolhe no celular', await cel.js("!document.querySelector('.filtro .curso').offsetWidth")); await cel.clica('Trocar'); ok('trocar abre o filtro', await cel.js("!!document.querySelector('.filtro .curso').offsetWidth")); await cel.cabe('filtro aberto'); await cel.foto('a6_filtro_cel'); await cel.clica('Teatro, 3º ano'); ok('escolher recolhe de novo', await cel.js("!document.querySelector('.filtro .curso').offsetWidth"));
      await cel.js("document.querySelectorAll('.barra-dias button')[3].click()"); await cel.ate("Math.abs(document.querySelectorAll('.dia')[3].getBoundingClientRect().top-62)<4||scrollY+innerHeight>=document.documentElement.scrollHeight-2", 'barra leva ao dia'); await cel.clica('Professor ou monitor'); await cel.cabe('professores no celular'); await cel.foto('a7_prof_cel'); await cel.clica('Disciplina'); await cel.foto('a8_disc_cel');
      limpo(al, cel, esc);
    },
    quadro: async () => {
      semear(primeiro()); const g = await aba(), baixou = async n => { for (let i = 0; i < 100 && fs.readdirSync(dl).filter(x => /\.(pdf|png)$/.test(x)).length < n; i++) await espera(80); };
      await g.ir('gestor.html'); await g.por('Login', 'gerente'); await g.por('Senha', 'gestor-teste'); await g.clica('Entrar'); await g.ate(tem('Nenhum pedido'), 'gerente entra com a senha'); await g.clica('No ar7'); await g.foto('g5_noar');
      await g.clica('Baixar PDF'); await baixou(1); await g.clica('Baixar imagem'); await baixou(2); await g.js("document.querySelector('select').value='x'"); await g.clica('Baixar PDF'); await baixou(3); const arqs = fs.readdirSync(dl); ok('quadros baixados', arqs.filter(x => /pdf$/.test(x)).length === 2 && arqs.some(x => /png$/.test(x)), arqs.join());
      await g.clica('Configurações'); await g.foto('g6_config'); await g.clica('Salvar'); await g.ate(tem('Configurações salvas', '#recado'), 'salva configurações');
      // mouse de verdade na grade: arrastar marca, clicar desmarca um só
      const m = await aba(); await m.ir('professor.html'); await m.clica('Começar'); await m.js("document.querySelector('.grade').scrollIntoView({block:'center'})");
      const onde = c => m.js(`(()=>{const r=document.querySelector('[data-c="${c}"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`), rato = (type, [x, y], buttons) => m.cmd('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1 }), marcados = () => m.js("[...document.querySelectorAll('.grade [aria-pressed=true]')].map(b=>b.dataset.c).join()");
      await rato('mousePressed', await onde('1|14:00'), 1); for (const c of ['1|14:30', '1|15:00', '1|15:30']) await rato('mouseMoved', await onde(c), 1); await rato('mouseReleased', await onde('1|15:30'), 0); ok('arrastar marca a sequência', await marcados() === '1|14:00,1|14:30,1|15:00,1|15:30', await marcados());
      for (const c of ['1|14:00', '3|16:00']) { await rato('mousePressed', await onde(c), 1); await rato('mouseReleased', await onde(c), 0); } ok('clicar troca um só', await marcados() === '1|14:30,1|15:00,1|15:30,3|16:00', await marcados()); await m.cabe('formulário no computador'); await m.foto('p4_form_pc');
      limpo(g, m);
    }
  };
  try { await PARTES[PARTE](); } catch (e) { ruins++; console.log('FALHOU', e.stack); }
  fim();
});
