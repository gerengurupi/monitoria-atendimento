/* Peças gerais das páginas: elementos, conversa com o servidor, avisos e formulário.
 * O mesmo arquivo, sem diferença, vai na Reposição de aulas (web/pecas.js). Mudou aqui, copie para lá. */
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

/** Só repete sozinho o que pode ser repetido sem efeito dobrado ("enviar" e "lancar" levam um número próprio). */
var REPETE = { publico: 1, consultar: 1, consultarLancamento: 1, estado: 1, painel: 1, acessos: 1, enviar: 1, catalogo: 1, anexo: 1, lancar: 1 }, DEMORA = { anexo: 60000, lancar: 90000 };
function pedir(url, acao, dados, vez) {
  if (!url) return Promise.reject(new Error('O site ainda não foi ligado ao servidor. Avise a Gerência de Ensino.'));
  var c = new AbortController(), t = setTimeout(function () { c.abort(); }, DEMORA[acao] || 25000), pub = acao === 'publico'; vez = vez || 0;
  return fetch(pub ? url + '?acao=publico' : url, pub ? { signal: c.signal } : { method: 'POST', body: JSON.stringify(Object.assign({ acao: acao }, dados || {})), signal: c.signal })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); }).finally(function () { clearTimeout(t); })
    .catch(function () {
      if (REPETE[acao] && vez < 2) return new Promise(function (ok) { setTimeout(ok, 900 + Math.random() * 900); }).then(function () { return pedir(url, acao, dados, vez + 1); });
      throw new Error(REPETE[acao] ? 'Sem resposta do servidor. Confira a internet e tente de novo.' : 'O servidor não confirmou. Atualize a tela para ver se a mudança entrou antes de repetir.');
    }).then(function (r) { if (r.erro) { var e = new Error(r.erro); e.dados = r; throw e; } return r; });
}
/** Servidor da própria página: cada site define API. */
function api(acao, dados) { return pedir(API, acao, dados); }

function aviso(texto, ruim) {
  var a = document.getElementById('recado'); if (!a) { a = h('div', { id: 'recado', role: 'status' }); document.body.appendChild(a); }
  a.className = ruim ? 'ruim' : ''; a.textContent = texto; a.hidden = false; clearTimeout(a.t); a.t = setTimeout(function () { a.hidden = true; }, ruim ? 7000 : 4000);
}
/** Liga um botão a uma tarefa: trava enquanto roda e mostra o erro. */
function ocupado(b, f) { var t = b.textContent, a = document.getElementById('recado'); if (a) a.hidden = true; b.disabled = true; b.textContent = 'Aguarde…'; return f().catch(function (e) { aviso(e.message, true); throw e; }).finally(function () { b.disabled = false; b.textContent = t; }); }

function campo(rotulo, el, dica) { el.id = el.id || 'c' + Math.random().toString(36).slice(2, 9); return h('div', { class: 'campo' }, [h('label', { for: el.id, text: rotulo }), el, dica && h('small', { text: dica })]); }
function baixar(blob, nome) { var a = h('a', { href: URL.createObjectURL(blob), download: nome }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000); }

/** Tipos de lançamento da reposição de aulas: nome, explicação, figura e cor. */
var TIPOS = { falta: ['Falta', 'O docente faltou e deve repor', '🚫', '#b3321f'], reposicao: ['Reposição', 'O docente repôs aulas que devia', '📚', '#1f7a3a'], adiantamento: ['Antecipação', 'O docente deu a aula antes do dia', '⏩', '#2f5fb8'], permuta: ['Permuta', 'Dois docentes trocaram de aula', '🔄', '#7547a3'] };
function dataBR(s) { return String(s).slice(0, 10).split('-').reverse().join('/'); }
function aulas(q) { return q + (Number(q) === 1 ? ' aula' : ' aulas'); }
/** Compara textos sem acento nem maiúscula. */
function simples(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
