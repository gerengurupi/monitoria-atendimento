/* Peças usadas pelas três páginas: elementos, conversa com o servidor e a semana de horários. */
var N = window.Nucleo, API = window.MONITORIA_API || '';

/** h('div', {class:'x', text:'oi', onclick: f}, [filhos]) */
function h(tag, a, filhos) {
  var el = document.createElement(tag);
  Object.keys(a || {}).forEach(function (k) {
    var v = a[k]; if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') el[k] = v; else if (k === 'text') el.textContent = v; else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  });
  [].concat(filhos || []).forEach(function (f) { if (f || f === 0) el.appendChild(typeof f === 'object' ? f : document.createTextNode(f)); });
  return el;
}
function mostrar(alvo, filhos) { alvo.replaceChildren.apply(alvo, [].concat(filhos).filter(Boolean)); }

/** Só repete sozinho o que pode ser repetido sem efeito dobrado ("enviar" leva um número próprio). */
var REPETE = { publico: 1, consultar: 1, estado: 1, painel: 1, acessos: 1, enviar: 1 };
function api(acao, dados, vez) {
  if (!API) return Promise.reject(new Error('O site ainda não foi ligado ao servidor. Avise a Gerência de Ensino.'));
  var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 25000), pub = acao === 'publico'; vez = vez || 0;
  return fetch(pub ? API + '?acao=publico' : API, pub ? { signal: c.signal } : { method: 'POST', body: JSON.stringify(Object.assign({ acao: acao }, dados || {})), signal: c.signal })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); }).finally(function () { clearTimeout(t); })
    .catch(function () {
      if (REPETE[acao] && vez < 2) return new Promise(function (ok) { setTimeout(ok, 900 + Math.random() * 900); }).then(function () { return api(acao, dados, vez + 1); });
      throw new Error(REPETE[acao] ? 'Sem resposta do servidor. Confira a internet e tente de novo.' : 'O servidor não confirmou. Atualize a tela para ver se a mudança entrou antes de repetir.');
    }).then(function (r) { if (r.erro) { var e = new Error(r.erro); e.dados = r; throw e; } return r; });
}

function aviso(texto, ruim) {
  var a = document.getElementById('recado'); if (!a) { a = h('div', { id: 'recado', role: 'status' }); document.body.appendChild(a); }
  a.className = ruim ? 'ruim' : ''; a.textContent = texto; a.hidden = false; clearTimeout(a.t); a.t = setTimeout(function () { a.hidden = true; }, ruim ? 7000 : 4000);
}
/** Liga um botão a uma tarefa: trava enquanto roda e mostra o erro. */
function ocupado(b, f) { var t = b.textContent; b.disabled = true; b.textContent = 'Aguarde…'; return f().catch(function (e) { aviso(e.message, true); throw e; }).finally(function () { b.disabled = false; b.textContent = t; }); }

/** Figura e cor de cada disciplina, pelo nome. A primeira que combinar vale; as outras ganham uma cor estável. */
var FIGURAS = [[/educacao fisica|esporte/, '⚽', '#b8430f'], [/matemat|calculo|estatist|geometr/, '📐', '#2f5fb8'], [/fisica/, '⚛️', '#6d42a6'], [/quimic/, '🧪', '#0b7560'], [/biolog|ecolog/, '🧬', '#2b7a2e'], [/portugues|redacao|literat/, '📖', '#b3321f'], [/histor/, '🏛️', '#865410'], [/geograf/, '🌎', '#1a6c84'], [/ingles/, '💬', '#a32a60'], [/espanhol/, '🗣️', '#a84a10'], [/libras/, '🤟', '#4a55ab'],
  [/teatr|cena|interpret|atuac/, '🎭', '#96307f'], [/music|canto/, '🎵', '#7a3f9c'], [/arte|desenho/, '🎨', '#96307f'], [/filosof/, '🦉', '#4a55ab'], [/sociolog/, '👥', '#76590f'], [/informat|program|comput/, '💻', '#355c7d'], [/contab|financ|custo|econom/, '📊', '#2b6e8a'], [/administ|gestao|empreend|market/, '💼', '#3a5a86'], [/solo|agricult|fitotec|plant|horta|irrig|agropec/, '🌱', '#4b7415'], [/zootec|animal|bovin|suin|avic/, '🐄', '#7a5524'], [/topograf/, '🧭', '#5e6414'], [/constru|edific|estrut|concret|obra/, '🏗️', '#a35207'], [/eletric|instalac/, '💡', '#806000']];
var CORES = ['#1f7a3a', '#1f6f86', '#7547a3', '#b04c12', '#a62c62', '#3563b8', '#7d6013', '#0c7a60', '#a33636', '#4557a8'];
function figuraDe(t) { var k = N.chave(t), f = FIGURAS.filter(function (x) { return x[0].test(k); })[0], n = 7; if (f) return { fig: f[1], cor: f[2] }; k.split('').forEach(function (c) { n = (n * 31 + c.charCodeAt(0)) % 99991; }); return { fig: '📚', cor: CORES[n % CORES.length] }; }
function corDe(t) { return figuraDe(t).cor; }
var TRACOS = { local: 'M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', pessoa: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-4.200 3.300-6.500 7.500-6.500s7.500 2.300 7.500 6.500', turma: 'M2 9l10-5 10 5-10 5zM6 11.500V16c3 2.700 9 2.700 12 0v-4.500', nota: 'M5 4h14v12l-4 4H5zM9 9h6M9 13h4' };
function traco(n) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tr'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRACOS[n]); s.appendChild(p); return s; }
/** Dia (0 = segunda) e minutos de agora, no fuso do campus. */
function agora() {
  var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Araguaina', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
  return { dia: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), min: +p.hour * 60 + +p.minute };
}
/** [{dia, ini, fim, h}] em ordem de dia e hora. */
function encontros(lista) { var r = []; lista.forEach(function (x) { x.sessoes.forEach(function (s) { r.push({ dia: s.dia, ini: s.ini, fim: s.fim, h: x }); }); }); return r.sort(function (a, b) { return N.ordem(a, b) || a.h.disciplina.localeCompare(b.h.disciplina, 'pt-BR'); }); }

function cartao(e, cfg, t, op) {
  var x = e.h, f = figuraDe(x.disciplina), ja = t && t.dia === e.dia && t.min >= N.min(e.ini) && t.min < N.min(e.fim), mon = x.tipo === 'Monitor';
  return h('article', { class: 'enc' + (x.novo ? ' novo' : '') + (ja ? ' agora' : ''), style: '--cor:' + f.cor }, [
    h('div', { class: 'capinha' }, [h('span', { class: 'fig', 'aria-hidden': 'true', text: f.fig }), h('div', {}, [h('h4', { text: x.disciplina }), h('p', { class: 'hora', text: e.ini + ' às ' + e.fim })])]),
    h('div', { class: 'corpo' }, [ja && h('p', { class: 'ja', text: 'Acontecendo agora' }), x.novo && h('p', { class: 'ja', text: 'Vai entrar no ar' }),
      h('p', { class: 'sala' }, [traco('local'), h('span', { text: x.sala })]), h('p', {}, [traco('pessoa'), h('span', {}, [x.nome, mon && h('small', { text: 'Monitoria, com ' + x.responsavel })])]),
      op.semTurmas ? null : h('p', { class: 'fraco' }, [traco('turma'), h('span', { text: N.textoTurmas(x.turmas, cfg) })]), x.obs && h('p', { class: 'fraco' }, [traco('nota'), h('span', { text: x.obs })])])]);
}
/** A semana: cinco colunas no computador; no celular, lista por dia com uma barra fixa de dias. */
function semana(lista, cfg, op) {
  op = op || {}; var t = agora(), es = encontros(lista), barra = h('nav', { class: 'barra-dias', 'aria-label': 'Ir para o dia' });
  var dias = N.DIAS.map(function (d, i) {
    var do_dia = es.filter(function (e) { return e.dia === i; }), n = do_dia.length;
    var s = h('section', { class: 'dia' + (t.dia === i ? ' hoje' : '') + (n ? '' : ' vazio') }, [h('h3', {}, [d, h('span', { text: t.dia === i ? 'hoje' : '' })]), n ? null : h('p', { class: 'nada', text: 'Sem atendimento' })].concat(do_dia.map(function (e) { return cartao(e, cfg, t, op); })));
    barra.appendChild(h('button', { type: 'button', class: t.dia === i ? 'hoje' : '', disabled: !n, 'aria-label': d + ', ' + (n === 1 ? '1 horário' : n + ' horários'), onclick: function () { s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, [d.slice(0, 3), h('b', { text: n || '' })])); return s;
  });
  return h('div', {}, [op.barra && barra, h('div', { class: 'semana' }, dias)]);
}
function campo(rotulo, el, dica) { el.id = el.id || 'c' + Math.random().toString(36).slice(2, 9); return h('div', { class: 'campo' }, [h('label', { for: el.id, text: rotulo }), el, dica && h('small', { text: dica })]); }
function baixar(blob, nome) { var a = h('a', { href: URL.createObjectURL(blob), download: nome }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000); }
