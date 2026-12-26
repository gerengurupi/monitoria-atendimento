/* Área única da coordenação e da gerência: entrada, conta, acessos e a moldura das duas partes.
 * Reposição de aulas: gestor-reposicao.js. Monitoria: gestor-monitoria.js. Um servidor só atende as duas. */
var Area = (function () {
  'use strict';
  var app = document.getElementById('app'), elConta = document.getElementById('conta'), token = '', parte = '';
  var A = { P: null, R: null };   // painel da monitoria (com a conta) e painel da reposição (ou { falha: texto }, ou nada se o servidor ainda for o antigo)
  function sessao(v) { token = v || ''; try { if (v) sessionStorage.setItem('monitoria.token', v); else sessionStorage.removeItem('monitoria.token'); } catch (e) {} }
  function sair() { sessao(''); A.P = A.R = null; parte = ''; entrar(); }
  /** A senha é embaralhada aqui: nem o servidor nem a planilha veem a senha digitada. */
  function chaveDe(login, senha) {
    var e = new TextEncoder(); return crypto.subtle.importKey('raw', e.encode(senha), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('monitoria-gurupi|' + login.trim().toLowerCase()), iterations: 210000 }, k, 256); })
      .then(function (b) { return Array.from(new Uint8Array(b)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function trata(e) { if (e.dados && e.dados.sair) sair(); else if (e.dados && e.dados.mudou) carregar().catch(function () {}); throw e; }
  function chamar(acao, d) { return api(acao, Object.assign({ token: token }, d || {})).catch(trata); }
  function carregar() { return chamar('painel').then(function (r) { A.P = r; A.R = r.reposicao || null; tela(); }); }

  /* ---- peças das duas partes ---- */
  A.botao = function (t, f, cls) { return h('button', { type: 'button', class: 'btn peq ' + (cls || ''), text: t, onclick: function (e) { var b = e.currentTarget, r = f(b); if (r && r.then) ocupado(b, function () { return r; }).catch(function () {}); } }); };
  A.vazio = function (fig, texto, extra) { return h('div', { class: 'vazio-geral' }, [h('span', { class: 'grandao', 'aria-hidden': 'true', text: fig }), h('p', { text: texto })].concat(extra || [])); };
  A.abas = function (atual, lista, mudar) {
    return h('nav', { class: 'abas', 'aria-label': 'Seções' }, lista.map(function (a) { return h('button', { type: 'button', 'aria-current': a[0] === atual ? 'page' : null, onclick: function () { mudar(a[0]); tela(); scrollTo(0, 0); } }, [a[1], a[2] ? h('b', { text: a[2] }) : null]); }));
  };
  /** Janela que pede um texto obrigatório (motivo ou recado) antes de decidir. */
  A.pedirTexto = function (op, fazer) {
    var t = h('textarea', { rows: 3, maxlength: op.max || 500 }), dlg = h('dialog', {}, h('form', { onsubmit: function (e) { e.preventDefault(); if (!t.value.trim()) return t.focus(); ocupado(e.submitter, function () { return fazer(t.value.trim()); }).then(function () { dlg.close(); }, function (x) { if (x.dados && (x.dados.mudou || x.dados.sair)) dlg.close(); }); } },
      [h('h2', { text: op.titulo }), campo(op.rotulo, t, op.dica), h('div', { class: 'botoes' }, [h('button', { class: 'btn peq', text: op.botao }), h('button', { type: 'button', class: 'btn peq sec', text: 'Cancelar', onclick: function () { dlg.close(); } })])]));
    abrir(dlg);
  };
  function abrir(dlg) { dlg.onclose = function () { dlg.remove(); }; document.body.appendChild(dlg); dlg.showModal(); }
  A.janela = function (titulo, filhos) { var dlg = h('dialog', { class: 'larga' }, [h('div', { class: 'cab' }, [h('h2', { text: titulo }), h('button', { type: 'button', class: 'texto', text: 'Fechar', onclick: function () { dlg.close(); } })])].concat(filhos)); abrir(dlg); return dlg; };

  /* ---- entrada e conta ---- */
  function formulario(titulo, texto, campos, acao, enviar) {
    var els = {}, f = h('form', { class: 'papel estreito', onsubmit: function (e) { e.preventDefault(); ocupado(f.querySelector('.btn'), function () { return Promise.resolve().then(function () { return enviar(els); }); }).catch(function () {}); } },
      [h('h1', { text: titulo }), texto && h('p', { class: 'sub', text: texto })].concat(campos.map(function (c) { els[c[0]] = h('input', { type: c[2] || 'text', autocomplete: c[3] || 'off', required: true }); return campo(c[1], els[c[0]], c[4]); }), h('button', { class: 'btn', text: acao })));
    return f;
  }
  function soFormulario(f) { elConta.replaceChildren(); mostrar(app, f); f.querySelector('input').focus(); }
  function entrar() {
    soFormulario(formulario('Coordenação e gerência', 'Reposição de aulas e monitoria.', [['l', 'Login', 'text', 'username'], ['s', 'Senha', 'password', 'current-password']], 'Entrar', function (c) {
      return chaveDe(c.l.value, c.s.value).then(function (k) { return api('entrar', { login: c.l.value, chave: k }); }).then(function (r) { sessao(r.token); return r.conta.provisoria ? soFormulario(formSenha(r.conta, true)) : carregar(); });
    }));
  }
  function primeiro() {
    soFormulario(formulario('Primeiro acesso', 'Crie o acesso do gerente. O código está na aba "Leia-me" da planilha da monitoria.', [['c', 'Código'], ['n', 'Seu nome', 'text', 'name'], ['l', 'Login', 'text', 'username', 'Letras sem acento ou números, sem espaços.'], ['s', 'Senha', 'password', 'new-password', 'Pelo menos 8 caracteres.']], 'Criar acesso', function (c) {
      return chaveDe(c.l.value, senhaBoa(c.s.value)).then(function (k) { return api('primeiroAcesso', { codigo: c.c.value, nome: c.n.value, login: c.l.value, chave: k }); }).then(function (r) { sessao(r.token); return carregar(); });
    }));
  }
  function senhaBoa(s) { if (s.length < 8) throw new Error('A senha precisa de pelo menos 8 caracteres.'); return s; }
  function formSenha(conta, obrigada) {
    return formulario(obrigada ? 'Crie sua senha' : 'Trocar a senha', obrigada ? 'A senha que você recebeu é provisória. Escolha a sua para continuar.' : '', [['a', 'Senha atual', 'password', 'current-password'], ['s', 'Senha nova', 'password', 'new-password', 'Pelo menos 8 caracteres.'], ['r', 'Repita a senha nova', 'password', 'new-password']], 'Salvar senha', function (c) {
      senhaBoa(c.s.value); if (c.s.value !== c.r.value) throw new Error('As duas senhas novas estão diferentes.');
      return Promise.all([chaveDe(conta.login, c.a.value), chaveDe(conta.login, c.s.value)]).then(function (k) { return chamar('trocarSenha', { atual: k[0], chave: k[1] }); }).then(function (r) { sessao(r.token); return carregar(); }).then(function () { aviso('Senha trocada.'); });
    });
  }
  function minhaConta() {
    var c = A.P.conta, em = h('input', { type: 'email', autocomplete: 'email', value: c.email });
    mostrar(app, h('div', {}, [h('form', { class: 'papel estreito', onsubmit: function (e) { e.preventDefault(); ocupado(e.submitter, function () { return chamar('minhaConta', { email: em.value }).then(function (r) { A.P.conta = r.conta; aviso(r.conta.email ? 'E-mail salvo.' : 'Você não vai receber o aviso da manhã.'); }); }).catch(function () {}); } },
      [h('div', { class: 'cab' }, [h('h1', { text: 'Minha conta' }), h('button', { type: 'button', class: 'texto', text: 'Voltar', onclick: tela })]), campo('E-mail para o aviso da manhã', em, 'De segunda a sexta, perto das 7h, só quando houver algo para analisar. Vazio: não recebe.'), h('button', { class: 'btn', text: 'Salvar e-mail' })]), formSenha(c)]));
    scrollTo(0, 0);
  }

  /* ---- moldura ---- */
  function partes() { return [A.reposicao, A.monitoria].filter(function (x) { return x.visivel(); }).map(function (x) { return [x.id, x.nome, x.pendentes(), x.desenhar, x.resto]; }).concat(A.P.conta.geral ? [['acessos', 'Acessos', 0, acessos]] : []); }
  function tela() {
    var ps = partes(), y = scrollY, nav = h('nav', { class: 'areas', 'aria-label': 'Áreas' });
    mostrar(elConta, [h('span', { class: 'nome', text: A.P.conta.nome }), h('button', { type: 'button', class: 'ir', text: 'Minha conta', onclick: minhaConta }), h('button', { type: 'button', class: 'ir', text: 'Sair', onclick: sair })]);
    if (!ps.length) return mostrar(app, A.vazio('🔎', 'Seu acesso ainda não tem curso com reposição ou monitoria. Fale com a Gerência de Ensino.'));
    // abre onde há pendência; depois, fica onde a pessoa estava
    var atual = ps.filter(function (x) { return x[0] === parte; })[0] || ps.filter(function (x) { return x[2]; })[0] || ps[0]; parte = atual[0];
    mostrar(nav, partes().map(function (x) { return h('button', { type: 'button', 'aria-current': x[0] === parte ? 'page' : null, onclick: function () { parte = x[0]; tela(); scrollTo(0, 0); } }, [h('span', {}, [x[1], x[4] ? h('span', { class: 'longo', text: x[4] }) : null]), x[2] ? h('b', { text: x[2] }) : null]); })
      .concat(h('button', { type: 'button', class: 'fim', 'aria-label': 'Atualizar', title: 'Atualizar', text: '↻', onclick: function (e) { var b = e.currentTarget; b.disabled = true; carregar().then(function () { aviso('Atualizado.'); }, function (x) { b.disabled = false; aviso(x.message, true); }); } })));
    mostrar(app, [nav, atual[3]()]); scrollTo(0, y);
  }

  /* ---- acessos: só o gerente ---- */
  function todosCursos() {
    var r = (A.R && A.R.cursos || []).slice(), tem = {}; r.forEach(function (c) { tem[c.id] = 1; }); A.P.cfg.cursos.forEach(function (c) { if (!tem[c.id]) r.push({ id: c.id, nome: c.nome }); });
    return r.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  function acessos() {
    var cursos = todosCursos(), nomeDe = {}, caixas = {}, editando = null; cursos.forEach(function (c) { nomeDe[c.id] = c.nome; });
    var lista = h('div', { class: 'papel tabela' }, h('p', { class: 'sub', text: 'Carregando…' })), saida = h('div'), titulo = h('h2'), salvar = h('button', { class: 'btn' }), cancelar = h('button', { type: 'button', class: 'texto', text: 'Cancelar', onclick: function () { abrirForm(null); } });
    var n = h('input', { type: 'text' }), l = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none' }), em = h('input', { type: 'email', autocomplete: 'off' });
    function sorteada() { var L = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(10))).map(function (b) { return L[b % L.length]; }).join(''); }
    function entrega(login, s) { mostrar(saida, h('div', { class: 'papel certo' }, [h('p', { text: 'Passe para a pessoa. A senha é provisória e só aparece agora.' }), h('p', { class: 'codigo', text: login + ' / ' + s }), h('p', { class: 'sub', text: new URL('gestor.html', location.href).href })])); saida.scrollIntoView({ block: 'center' }); }
    function abrirForm(c) {
      editando = c; titulo.textContent = c ? 'Editar ' + c.nome : 'Novo coordenador'; salvar.textContent = c ? 'Salvar' : 'Criar acesso'; cancelar.hidden = !c; n.value = c ? c.nome : ''; l.value = c ? c.login : ''; l.disabled = !!c; em.value = c ? c.email : '';
      Object.keys(caixas).forEach(function (k) { caixas[k].checked = !!c && c.cursos.indexOf(k) >= 0; }); if (c) form.scrollIntoView({ block: 'start' });
    }
    function mostra(r) {
      mostrar(lista, [h('h2', { text: 'Quem tem acesso' })].concat(r.contas.map(function (c) {
        return h('div', {}, [h('p', {}, [h('b', { text: c.nome }), h('small', { text: c.geral ? 'Gerência: todos os cursos' : c.cursos.map(function (k) { return nomeDe[k] || k; }).join(', ') || 'Sem curso. Edite para escolher.' }), h('small', { text: 'Login: ' + c.login + (c.email ? ' · ' + c.email : '') + (c.provisoria ? ' · ainda não trocou a senha provisória' : '') })])].concat(c.geral ? [] : [
          A.botao('Editar', function () { abrirForm(c); }, 'sec'),
          A.botao('Nova senha provisória', function () { var s = sorteada(); return chaveDe(c.login, s).then(function (k) { return chamar('acessoSalvar', { conta: c, chave: k }); }).then(function (r) { mostra(r); entrega(c.login, s); }); }, 'sec'),
          A.botao('Excluir', function () { if (confirm('Excluir o acesso de ' + c.nome + '?')) return chamar('acessoExcluir', { login: c.login }).then(function (r) { mostra(r); if (editando && editando.login === c.login) abrirForm(null); }); }, 'sec')]));
      })));
    }
    var form = h('form', { class: 'papel', onsubmit: function (e) {
      e.preventDefault(); var s = sorteada(), velho = editando, login = velho ? velho.login : l.value.trim().toLowerCase();
      // curso que não está na lista agora (site fora do ar ou curso encerrado) não se perde ao editar
      var marcados = Object.keys(caixas).filter(function (k) { return caixas[k].checked; }).concat(velho ? velho.cursos.filter(function (k) { return !caixas[k]; }) : []), dados = { login: login, nome: n.value, email: em.value, cursos: marcados };
      if (!marcados.length) return aviso('Marque pelo menos um curso.', true);
      ocupado(salvar, function () { return velho ? chamar('acessoSalvar', { conta: dados }) : chaveDe(login, s).then(function (k) { return chamar('acessoSalvar', { novo: true, conta: dados, chave: k }); }); }).then(function (r) { mostra(r); abrirForm(null); if (velho) aviso('Acesso salvo.'); else entrega(login, s); }).catch(function () {});
    } }, [titulo, h('p', { class: 'sub', text: 'A pessoa vê e defere só o que é dos cursos marcados, na reposição e na monitoria.' }), h('div', { class: 'tres' }, [campo('Nome', n), campo('Login', l, 'Sem acento e sem espaços.'), campo('E-mail (opcional)', em, 'Para o aviso da manhã.')]),
      h('fieldset', { class: 'cursos-lista' }, [h('legend', { text: 'Cursos' }), h('div', {}, cursos.map(function (c) { return h('label', { class: 'marca' }, [caixas[c.id] = h('input', { type: 'checkbox', value: c.id }), c.nome]); }))]),
      A.R && A.R.falha ? h('p', { class: 'nota', text: 'A lista de cursos da reposição não carregou. Atualize a tela antes de criar um acesso.' }) : null, h('div', { class: 'botoes' }, [salvar, cancelar])]);
    abrirForm(null); chamar('acessos').then(mostra).catch(function (e) { mostrar(lista, h('p', { class: 'erro', text: e.message })); });
    return h('div', {}, [form, saida, lista]);
  }

  Object.assign(A, { chamar: chamar, carregar: carregar, tela: tela, comecar: function () {
    if (!API) return mostrar(app, h('p', { class: 'vazio-geral', text: 'O site ainda não foi ligado ao servidor.' }));
    try { token = sessionStorage.getItem('monitoria.token') || ''; } catch (e) {}
    var novo = function () { return api('estado').then(function (r) { if (r.iniciada) entrar(); else primeiro(); }); };
    (token ? carregar().catch(function (e) { if (token) throw e; }) : novo()).catch(function (e) { mostrar(app, h('p', { class: 'vazio-geral', text: e.message })); });
  } });
  return A;
})();
document.addEventListener('DOMContentLoaded', Area.comecar);
