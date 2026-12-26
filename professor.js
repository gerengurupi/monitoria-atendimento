/* Formulário do professor ou monitor. Sem senha: o código recebido serve para acompanhar e corrigir. */
(function () {
  'use strict';
  var app = document.getElementById('app'), CFG = null, atual = null, envio = '';
  var F, marcados, turmasMarcadas;
  function guarda(k, v) { try { if (v === undefined) return localStorage.getItem('monitoria.' + k); if (v === null) localStorage.removeItem('monitoria.' + k); else localStorage.setItem('monitoria.' + k, v); } catch (e) { return null; } }
  function novoEnvio() { return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function meus() { try { return JSON.parse(guarda('meus')) || []; } catch (e) { return []; } }
  function lembrar(r) { var l = meus().filter(function (x) { return x.codigo !== r.codigo; }); if (r.situacao !== 'Cancelado') l.unshift({ codigo: r.codigo, nome: r.dados.disciplina + ', ' + r.dados.nome }); guarda('meus', JSON.stringify(l.slice(0, 12))); }

  function inicio() {
    var cod = h('input', { type: 'text', autocomplete: 'off', placeholder: 'ABCDE-12345', maxlength: 14 });
    mostrar(app, [h('div', { class: 'cab' }, [h('h1', { text: 'Horário de atendimento' })]), CFG.aviso && h('p', { class: 'nota', text: CFG.aviso }),
      h('div', { class: 'duas' }, [
        h('section', { class: 'papel' }, [h('h2', { text: 'Informar um horário' }), h('p', { class: 'sub', text: 'Preencha os dados, marque as turmas e toque nos horários. A coordenação confere e publica.' }),
          CFG.recebendo ? h('button', { class: 'btn', type: 'button', text: 'Começar', onclick: function () { formulario(null); } }) : h('p', { class: 'nota', text: 'O envio está fechado no momento. Procure a Gerência de Ensino.' })]),
        h('form', { class: 'papel', onsubmit: function (e) { e.preventDefault(); abrir(cod.value, e.submitter); } }, [h('h2', { text: 'Já enviei' }), campo('Código recebido', cod, 'Está no e-mail de confirmação.'), h('button', { class: 'btn sec', text: 'Acompanhar ou corrigir' })])]),
      meus().length ? h('section', { class: 'papel' }, [h('h2', { text: 'Enviados deste aparelho' }), h('div', { class: 'fichas' }, meus().map(function (m) { return h('button', { type: 'button', class: 'ficha', text: m.nome, onclick: function (e) { abrir(m.codigo, e.currentTarget); } }); }))]) : null]);
  }
  function abrir(c, b) { var f = function () { return api('consultar', { codigo: c }).then(function (r) { lembrar(r); acompanhar(r); }); }; return b ? ocupado(b, f).catch(function () {}) : f().catch(function (e) { inicio(); aviso(e.message, true); }); }

  var TEXTO = {
    'Em análise': 'A coordenação ainda vai conferir. Os alunos só veem depois de deferido e publicado.', 'Deferido': 'Deferido. Falta só a coordenação publicar.', 'Publicado': 'Está no ar para os alunos.',
    'Devolvido': 'A coordenação pediu uma correção. Leia o recado, corrija e envie de novo.', 'Indeferido': 'O pedido não foi aceito. Veja o recado. Se quiser, corrija e envie de novo.', 'Cancelado': 'Este pedido foi cancelado.', 'Retirado': 'Este horário não está mais no ar. Se quiser voltar, corrija e envie de novo.'
  };
  function acompanhar(r, novo) {
    atual = r; history.replaceState(null, '', '#' + r.codigo); var d = r.dados;
    mostrar(app, [novo && h('div', { class: 'papel certo' }, [h('h2', { text: 'Horário enviado' }), h('p', { text: r.email ? 'Guarde este código. Ele também foi para o seu e-mail.' : 'Anote este código agora: não foi possível mandar o e-mail. É com ele que você acompanha e corrige.' }), h('p', { class: 'codigo', text: r.codigo })]),
      h('section', { class: 'papel' }, [h('div', { class: 'cab' }, [h('h2', { text: d.disciplina }), h('span', { class: 'sit s-' + N.chave(r.situacao).replace(' ', '-'), text: r.situacao })]),
        h('p', { text: r.antigo ? 'Este horário é de um semestre encerrado. Você pode usar os mesmos dados para o semestre ' + CFG.semestre + '.' : d.encerrar && r.situacao !== 'Retirado' ? 'Você pediu para encerrar este atendimento. Ele sai do ar quando a coordenação confirmar.' : TEXTO[r.situacao] }),
        r.recado && !r.antigo && h('p', { class: 'nota' }, [h('b', { text: 'Recado da coordenação: ' }), r.recado]),
        r.noAr && r.situacao !== 'Publicado' && !r.antigo && h('p', { class: 'sub', text: 'Enquanto isso, a versão anterior continua no ar.' }),
        h('p', { class: 'sub', text: [d.nome, d.sala, N.textoTurmas(d.turmas, CFG)].join(' · ') }), semana([d], CFG),
        h('div', { class: 'botoes' }, [
          r.antigo ? CFG.recebendo && h('button', { class: 'btn', type: 'button', text: 'Usar neste semestre', onclick: function () { atual = null; formulario(d); } }) : r.situacao !== 'Cancelado' && h('button', { class: 'btn', type: 'button', text: r.noAr ? 'Pedir mudança' : 'Corrigir', onclick: function () { formulario(d); } }),
          !r.antigo && ['Cancelado', 'Retirado'].indexOf(r.situacao) < 0 && !d.encerrar && h('button', { class: 'btn sec', type: 'button', text: r.noAr ? 'Encerrar atendimento' : 'Cancelar pedido', onclick: function (e) {
            if (confirm(r.noAr ? 'Pedir à coordenação para tirar este horário do ar?' : 'Cancelar este pedido?')) ocupado(e.currentTarget, function () { return api('encerrar', { codigo: r.codigo }).then(function (x) { lembrar(x); acompanhar(x); }); }).catch(function () {}); } }),
          h('button', { class: 'btn sec', type: 'button', text: 'Informar outro horário', onclick: voltar })])])]);
    scrollTo(0, 0);
  }
  function voltar() { atual = null; history.replaceState(null, '', location.pathname); inicio(); scrollTo(0, 0); }

  function formulario(d) {
    var velho = null; if (!d) try { velho = JSON.parse(guarda('eu')); } catch (e) {} d = d || velho || {}; envio = novoEnvio();
    marcados = new Set(N.celulas(d.sessoes || []).filter(function (c) { return N.faixas(CFG).indexOf(c.split('|')[1]) >= 0; })); turmasMarcadas = new Set(d.turmas || []);
    F = { tipo: d.tipo === 'Monitor' ? 'Monitor' : 'Professor' }; var t = function (k, max, extra) { return F[k] = h('input', Object.assign({ type: 'text', value: d[k] || '', maxlength: max }, extra)); };
    var resp = campo('Professor responsável pela monitoria', t('responsavel', 80)), resumo = h('p', { class: 'resumo', 'aria-live': 'polite' }), erro = h('p', { class: 'erro', role: 'alert', hidden: true });
    var tipos = h('div', { class: 'modos claros', role: 'group', 'aria-label': 'Eu sou' }), pintaTipo = function () { mostrar(tipos, ['Professor', 'Monitor'].map(function (x) { return h('button', { type: 'button', text: x === 'Monitor' ? 'Sou monitor' : 'Sou professor', 'aria-pressed': String(F.tipo === x), onclick: function () { F.tipo = x; pintaTipo(); } }); })); resp.hidden = F.tipo !== 'Monitor'; }; pintaTipo();
    // Caixa que abre com as turmas para marcar: fechada, mostra o que foi escolhido.
    var todas = N.turmas(CFG), escolhidas = h('span'), tudo = h('input', { type: 'checkbox', onchange: function () { todas.forEach(function (x) { if (tudo.checked) turmasMarcadas.add(x.id); else turmasMarcadas.delete(x.id); }); pintaTurmas(); } }), caixas = {};
    var elTurmas = h('details', { class: 'caixa-turmas' }, [h('summary', {}, escolhidas), h('div', {}, [h('label', { class: 'marca' }, [tudo, h('b', { text: 'Todas as turmas' })])].concat(CFG.cursos.map(function (c) {
      return h('fieldset', {}, [h('legend', { text: c.nome }), h('div', {}, c.series.map(function (s) { var id = c.id + '|' + s, x = caixas[id] = h('input', { type: 'checkbox', 'aria-label': c.nome + ', ' + s, onchange: function () { if (x.checked) turmasMarcadas.add(id); else turmasMarcadas.delete(id); pintaTurmas(); } }); return h('label', { class: 'marca' }, [x, s]); }))]);
    }), h('button', { type: 'button', class: 'btn peq', text: 'Pronto', onclick: function () { elTurmas.open = false; elTurmas.firstChild.focus(); } })))]);
    function pintaTurmas() { var ids = todas.map(function (x) { return x.id; }).filter(function (x) { return turmasMarcadas.has(x); }); Object.keys(caixas).forEach(function (k) { caixas[k].checked = turmasMarcadas.has(k); }); tudo.checked = ids.length === todas.length; tudo.indeterminate = !!ids.length && !tudo.checked; escolhidas.textContent = ids.length ? N.textoTurmas(ids, CFG) : 'Escolha as turmas'; } pintaTurmas();
    function pintaResumo() { var b = N.blocos(Array.from(marcados)), m = N.minutos(b); resumo.textContent = b.length ? b.map(function (s) { return N.DIAS[s.dia] + ', ' + s.ini + ' às ' + s.fim; }).join(' · ') + '. Total: ' + Math.floor(m / 60) + 'h' + (m % 60 ? m % 60 : '') + ' por semana.' : 'Nenhum horário marcado.'; } pintaResumo();
    var marca = function (b, liga) { b.setAttribute('aria-pressed', String(liga)); if (liga) marcados.add(b.dataset.c); else marcados.delete(b.dataset.c); pintaResumo(); }, arrasta = null;
    var grade = h('div', { class: 'grade' }, [h('span')].concat(N.DIAS.map(function (x) { return h('b', { text: x.slice(0, 3), title: x }); }), N.faixas(CFG).reduce(function (r, f) {
      return r.concat(h('span', { text: f }), N.DIAS.map(function (x, i) { var c = i + '|' + f; return h('button', { type: 'button', 'data-c': c, 'aria-pressed': String(marcados.has(c)), 'aria-label': x + ', ' + f + ' às ' + N.hora(N.min(f) + N.PASSO) }); }));
    }, [])));
    // Clique e teclado marcam um; com o mouse também dá para arrastar.
    grade.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !(e.detail && b.arrastado)) marca(b, b.getAttribute('aria-pressed') !== 'true'); if (b) b.arrastado = false; });
    grade.addEventListener('pointerdown', function (e) { var b = e.target.closest('button'); if (!b || e.pointerType !== 'mouse' || e.button) return; e.preventDefault(); arrasta = b.getAttribute('aria-pressed') !== 'true'; b.arrastado = true; marca(b, arrasta); });
    grade.addEventListener('pointerover', function (e) { var b = e.target.closest('button'); if (b && arrasta !== null && e.buttons === 1) marca(b, arrasta); }); window.onpointerup = function () { arrasta = null; };

    var lista = h('datalist', { id: 'disciplinas' }, CFG.disciplinas.map(function (x) { return h('option', { value: x }); }));
    var form = h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault(); var p = { tipo: F.tipo, turmas: Array.from(turmasMarcadas), sessoes: N.blocos(Array.from(marcados)) }; ['nome', 'email', 'responsavel', 'disciplina', 'sala', 'obs'].forEach(function (k) { p[k] = F[k].value; });
      var v = N.validar(p, CFG); erro.hidden = !v.erros.length; erro.textContent = v.erros.join(' '); if (v.erros.length) return erro.scrollIntoView({ block: 'center' });
      ocupado(form.querySelector('.btn'), function () { return atual ? api('corrigir', { codigo: atual.codigo, versao: atual.versao, dados: v.dados }) : api('enviar', { envio: envio, dados: v.dados }); }).then(function (r) {
        guarda('eu', JSON.stringify({ tipo: v.dados.tipo, nome: v.dados.nome, email: v.dados.email, responsavel: v.dados.responsavel })); var novo = !atual; lembrar(r); acompanhar(r, novo); if (!novo) aviso('Correção enviada.');
      }).catch(function (x) { erro.hidden = false; erro.textContent = x.message; });
    } }, [
      h('div', { class: 'cab' }, [h('h1', { text: atual ? 'Corrigir horário' : 'Informar horário' }), h('button', { type: 'button', class: 'texto', text: 'Voltar', onclick: function () { if (atual) acompanhar(atual); else voltar(); } })]),
      h('div', { class: 'duas' }, [
        h('section', { class: 'papel' }, [h('h2', { text: 'Dados' }), tipos, campo('Seu nome', t('nome', 80, { autocomplete: 'name' }), 'É o nome que os alunos vão ver.'), campo('Seu e-mail', t('email', 120, { type: 'email', autocomplete: 'email' }), 'Só para o código e os avisos. Não aparece para os alunos.'), resp, campo('Disciplina', t('disciplina', 60, { list: 'disciplinas' })), lista, campo('Sala ou local', t('sala', 60)), campo('Observação (opcional)', t('obs', 120), 'Ex.: trazer calculadora.')]),
        h('div', {}, [h('section', { class: 'papel' }, [h('h2', { text: 'Turmas atendidas' }), elTurmas]),
          h('section', { class: 'papel' }, [h('h2', { text: 'Horários' }), h('p', { class: 'sub', text: 'Toque nos horários de atendimento. Cada quadro vale 30 minutos. Se a sala ou as turmas mudam conforme o dia, envie um formulário para cada caso.' }), grade, resumo])])]),
      erro, h('button', { class: 'btn largo', text: atual ? 'Enviar correção' : 'Enviar para a coordenação' })]);
    form.addEventListener('input', function () { erro.hidden = true; }); form.addEventListener('click', function (e) { if (e.target.closest('.ficha,.grade button')) erro.hidden = true; });
    mostrar(app, form); scrollTo(0, 0);
  }

  function comeca() { var c = location.hash.slice(1); if (/^[A-Za-z0-9]{5}-?[A-Za-z0-9]{5}$/.test(c)) abrir(c); else inicio(); }
  if (!API) mostrar(app, h('p', { class: 'vazio-geral', text: 'O envio de horários ainda não foi aberto. Procure a Gerência de Ensino.' }));
  else api('publico').then(function (r) { CFG = r.cfg; comeca(); window.addEventListener('hashchange', comeca); }).catch(function (e) { mostrar(app, h('p', { class: 'vazio-geral', text: e.message })); });
})();
