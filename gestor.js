/* Área fechada: coordenadores e gerente analisam, publicam e tiram do ar. O gerente também cuida de acessos e configurações. */
(function () {
  'use strict';
  var app = document.getElementById('app'), elConta = document.getElementById('conta'), token = '', P = null, aba = 'analisar', fora = {}, contas = null;
  function sessao(v) { token = v || ''; try { if (v) sessionStorage.setItem('monitoria.token', v); else sessionStorage.removeItem('monitoria.token'); } catch (e) {} }
  /** A senha é embaralhada aqui: nem o servidor nem a planilha veem a senha digitada. */
  function chaveDe(login, senha) {
    var e = new TextEncoder(); return crypto.subtle.importKey('raw', e.encode(senha), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('monitoria-gurupi|' + login.trim().toLowerCase()), iterations: 210000 }, k, 256); })
      .then(function (b) { return Array.from(new Uint8Array(b)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function chamar(acao, d) { return api(acao, Object.assign({ token: token }, d || {})).catch(function (e) { if (e.dados && e.dados.sair) { sessao(''); P = null; entrar(); } else if (e.dados && e.dados.mudou) carregar(); throw e; }); }
  function carregar() { return chamar('painel').then(function (r) { P = r; tela(); }); }
  function recebe(r) { P = r; tela(); }
  function botao(t, f, cls) { return h('button', { type: 'button', class: 'btn peq ' + (cls || ''), text: t, onclick: function (e) { var b = e.currentTarget, r = f(b); if (r && r.then) ocupado(b, function () { return r; }).catch(function () {}); } }); }
  function senhaBoa(s) { if (s.length < 8) throw new Error('A senha precisa de pelo menos 8 caracteres.'); return s; }

  /* ---- entrada ---- */
  function formulario(titulo, texto, campos, acao, enviar) {
    var els = {}, f = h('form', { class: 'papel estreito', onsubmit: function (e) { e.preventDefault(); ocupado(f.querySelector('.btn'), function () { return Promise.resolve().then(function () { return enviar(els); }); }).catch(function () {}); } },
      [h('h1', { text: titulo }), texto && h('p', { class: 'sub', text: texto })].concat(campos.map(function (c) { els[c[0]] = h('input', { type: c[2] || 'text', autocomplete: c[3] || 'off', required: true }); return campo(c[1], els[c[0]], c[4]); }), h('button', { class: 'btn', text: acao })));
    elConta.replaceChildren(); mostrar(app, f); f.querySelector('input').focus();
  }
  function entrar() {
    formulario('Coordenação e gerência', 'Área para deferir e publicar horários.', [['l', 'Login', 'text', 'username'], ['s', 'Senha', 'password', 'current-password']], 'Entrar', function (c) {
      return chaveDe(c.l.value, c.s.value).then(function (k) { return api('entrar', { login: c.l.value, chave: k }); }).then(function (r) { sessao(r.token); return r.conta.provisoria ? trocar(r.conta, true) : carregar(); });
    });
  }
  function primeiro() {
    formulario('Primeiro acesso', 'Crie o acesso do gerente. O código está na aba "Leia-me" da planilha.', [['c', 'Código'], ['n', 'Seu nome', 'text', 'name'], ['l', 'Login', 'text', 'username', 'Letras sem acento ou números, sem espaços.'], ['s', 'Senha', 'password', 'new-password', 'Pelo menos 8 caracteres.']], 'Criar acesso', function (c) {
      return chaveDe(c.l.value, senhaBoa(c.s.value)).then(function (k) { return api('primeiroAcesso', { codigo: c.c.value, nome: c.n.value, login: c.l.value, chave: k }); }).then(function (r) { sessao(r.token); return carregar(); });
    });
  }
  function trocar(conta, obrigada) {
    formulario(obrigada ? 'Crie sua senha' : 'Minha senha', obrigada ? 'A senha que você recebeu é provisória. Escolha a sua para continuar.' : '', [['a', 'Senha atual', 'password', 'current-password'], ['s', 'Senha nova', 'password', 'new-password', 'Pelo menos 8 caracteres.'], ['r', 'Repita a senha nova', 'password', 'new-password']], 'Salvar senha', function (c) {
      senhaBoa(c.s.value); if (c.s.value !== c.r.value) throw new Error('As duas senhas novas estão diferentes.');
      return Promise.all([chaveDe(conta.login, c.a.value), chaveDe(conta.login, c.s.value)]).then(function (k) { return chamar('trocarSenha', { atual: k[0], chave: k[1] }); }).then(function (r) { sessao(r.token); return carregar(); }).then(function () { aviso('Senha trocada.'); });
    });
    if (!obrigada) app.firstChild.appendChild(h('button', { type: 'button', class: 'texto', text: 'Voltar', onclick: tela }));
  }

  /* ---- painel ---- */
  function itens(s) { return P.itens.filter(function (o) { return s.indexOf(o.situacao) >= 0; }); }
  function noAr() { return P.itens.filter(function (o) { return o.publicado; }); }
  /** Como fica o quadro com os escolhidos: usados na prévia e na checagem de conflito. */
  function depois(cods) { return P.itens.map(function (o) { var entra = cods.indexOf(o.codigo) >= 0; if (entra) return o.proposta.encerrar ? null : Object.assign({ novo: true }, o.proposta); return o.publicado; }).filter(Boolean); }
  function choques(o) { if (o.proposta.encerrar) return []; return N.conflitos(o.proposta, P.itens.filter(function (x) { return x.codigo !== o.codigo; }).map(function (x) { return ['Em análise', 'Deferido'].indexOf(x.situacao) >= 0 && !x.proposta.encerrar ? x.proposta : x.publicado; }).filter(Boolean)); }
  function tela() {
    var c = P.conta, na = itens(['Em análise']).length, np = itens(['Deferido']).length;
    mostrar(elConta, [h('span', { class: 'nome', text: c.nome }), h('button', { type: 'button', class: 'ir', text: 'Minha senha', onclick: function () { trocar(c); } }), h('button', { type: 'button', class: 'ir', text: 'Sair', onclick: function () { sessao(''); P = null; entrar(); } })]);
    var abas = [['analisar', 'Para analisar', na], ['publicar', 'Pronto para publicar', np], ['noar', 'No ar', noAr().length], ['outros', 'Devolvidos e indeferidos', itens(['Devolvido', 'Indeferido', 'Retirado']).length]].concat(c.geral ? [['config', 'Configurações'], ['acessos', 'Acessos']] : []);
    mostrar(app, [h('nav', { class: 'abas', 'aria-label': 'Seções' }, abas.map(function (a) { return h('button', { type: 'button', 'aria-current': a[0] === aba ? 'page' : null, onclick: function () { aba = a[0]; tela(); } }, [a[1], a[2] ? h('b', { text: a[2] }) : null]); }).concat(h('button', { type: 'button', class: 'fim', text: 'Atualizar', onclick: function (e) { ocupado(e.currentTarget, carregar).catch(function () {}); } }))), ({ analisar: analisar, publicar: publicar, noar: telaNoAr, outros: outros, config: config, acessos: acessos })[aba]()]);
  }
  function linhas(d) { return h('ul', { class: 'quando' }, d.sessoes.map(function (s) { return h('li', {}, [h('b', { text: N.DIAS[s.dia] }), ' ' + s.ini + ' às ' + s.fim]); })); }
  function pedido(o, acoes, extra) {
    var d = o.proposta, ch = extra && extra.semChoque ? [] : choques(o), mud = o.publicado && !d.encerrar && o.situacao !== 'Publicado' ? [['disciplina', 'Disciplina'], ['sala', 'Sala'], ['nome', 'Nome'], ['responsavel', 'Responsável'], ['obs', 'Observação']].filter(function (k) { return o.publicado[k[0]] !== d[k[0]]; }).map(function (k) { return k[1] + ': era "' + (o.publicado[k[0]] || 'vazio') + '"'; }).concat(JSON.stringify(o.publicado.turmas) !== JSON.stringify(d.turmas) ? 'Turmas: era ' + N.textoTurmas(o.publicado.turmas, P.cfg) : [], JSON.stringify(o.publicado.sessoes) !== JSON.stringify(d.sessoes) ? 'Horários: era ' + o.publicado.sessoes.map(function (s) { return N.DIAS[s.dia] + ' ' + s.ini + ' às ' + s.fim; }).join(', ') : []) : [];
    return h('article', { class: 'papel pedido' }, [h('div', { class: 'cab' }, [h('h3', {}, [h('span', { class: 'fig', 'aria-hidden': 'true', style: '--cor:' + corDe(d.disciplina), text: figuraDe(d.disciplina).fig }), d.disciplina]), h('span', { class: 'sit s-' + N.chave(o.situacao).replace(' ', '-'), text: d.encerrar && o.situacao !== 'Retirado' ? 'Pedido para encerrar' : o.situacao })]),
      h('p', {}, [h('b', { text: d.nome }), d.tipo === 'Monitor' ? ', monitoria com ' + d.responsavel : ', professor(a)', ' · ', h('a', { href: 'mailto:' + d.email, text: d.email })]), h('p', { text: d.sala + ' · ' + N.textoTurmas(d.turmas, P.cfg) }), linhas(d), d.obs && h('p', { class: 'sub', text: d.obs }),
      mud.length ? h('div', { class: 'nota' }, [h('b', { text: 'Mudança em horário que já está no ar' })].concat(mud.map(function (m) { return h('p', { text: m }); }))) : null, ch.length ? h('div', { class: 'nota choque' }, [h('b', { text: 'Conflito de horário' })].concat(ch.map(function (m) { return h('p', { text: m }); }))) : null,
      o.recado && h('p', { class: 'nota', text: 'Recado: ' + o.recado }), h('p', { class: 'sub', text: 'Recebido em ' + o.recebido + (o.por ? '. ' + (o.situacao === 'Devolvido' ? 'Devolvido' : o.situacao === 'Indeferido' ? 'Indeferido' : 'Deferido') + ' por ' + o.por + ' em ' + o.decidido : '') + (o.publicado && o.publicadoPor ? '. No ar desde ' + o.publicadoEm + ', por ' + o.publicadoPor : '') + '.' }), h('div', { class: 'botoes' }, acoes)]);
  }
  function decidir(o, d, recado) { return chamar('decidir', { codigo: o.codigo, versao: o.versao, decisao: d, recado: recado }).then(function (r) { recebe(r); aviso(d + (d === 'Deferido' ? '. Falta publicar.' : '. O recado foi enviado por e-mail.')); }); }
  function comRecado(o, d) {
    var t = h('textarea', { rows: 3, maxlength: 500 }), dlg = h('dialog', {}, h('form', { onsubmit: function (e) { e.preventDefault(); if (!t.value.trim()) return t.focus(); ocupado(e.submitter, function () { return decidir(o, d, t.value); }).then(function () { dlg.close(); }, function () {}); } },
      [h('h2', { text: d === 'Devolvido' ? 'Devolver para correção' : 'Indeferir' }), campo('Recado para ' + o.proposta.nome, t, 'A pessoa recebe este texto por e-mail e na página dela.'), h('div', { class: 'botoes' }, [h('button', { class: 'btn peq', text: d === 'Devolvido' ? 'Devolver' : 'Indeferir' }), h('button', { type: 'button', class: 'btn peq sec', text: 'Cancelar', onclick: function () { dlg.close(); } })])]));
    dlg.onclose = function () { dlg.remove(); }; document.body.appendChild(dlg); dlg.showModal();
  }
  function corrigir(o) { return h('a', { class: 'btn peq sec', href: 'professor.html#' + o.codigo, target: '_blank', rel: 'noopener', text: 'Corrigir eu mesmo' }); }
  function analisar() {
    var l = itens(['Em análise']); if (!l.length) return vazio('Nenhum pedido para analisar.', true);
    return h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, [botao('Deferir', function () { return decidir(o, 'Deferido'); }), botao('Devolver', function () { comRecado(o, 'Devolvido'); }, 'sec'), botao('Indeferir', function () { comRecado(o, 'Indeferido'); }, 'sec'), corrigir(o)]); }));
  }
  function vazio(t, convite) { return h('div', { class: 'vazio-geral' }, [h('span', { class: 'grandao', 'aria-hidden': 'true', text: convite ? '✅' : '🗓️' }), h('p', { text: t }), convite && h('p', { class: 'sub', text: 'Endereço para enviar aos professores e monitores:' }), convite && h('p', {}, h('a', { href: 'professor.html', text: new URL('professor.html', location.href).href }))]); }
  function publicar() {
    var l = itens(['Deferido']); if (!l.length) return vazio('Nada esperando publicação.'); var escolhidos = l.filter(function (o) { return !fora[o.codigo]; }), cods = escolhidos.map(function (o) { return o.codigo; });
    return h('div', {}, [h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, [h('label', { class: 'marca' }, [h('input', { type: 'checkbox', checked: !fora[o.codigo], onchange: function (e) { fora[o.codigo] = !e.target.checked; var y = scrollY; tela(); scrollTo(0, y); } }), 'Publicar este']), botao('Devolver', function () { comRecado(o, 'Devolvido'); }, 'sec')]); })),
      h('section', { class: 'papel publica' }, [h('p', {}, [h('b', { text: escolhidos.length === 1 ? '1 horário escolhido.' : escolhidos.length + ' horários escolhidos.' }), ' Só depois de publicar os alunos veem.']), escolhidos.length ? botao('Publicar agora', function () { return chamar('publicar', { itens: escolhidos.map(function (o) { return { codigo: o.codigo, versao: o.versao }; }) }).then(function (r) { aba = 'noar'; recebe(r); aviso('Publicado.'); }); }) : null]),
      h('div', { class: 'cab' }, [h('h2', { text: 'Prévia: como os alunos vão ver' })]), semana(depois(cods), P.cfg)]);
  }
  function telaNoAr() {
    var l = noAr(); if (!l.length) return vazio('Nenhum horário publicado neste semestre.');
    var todos = l.map(function (o) { return o.publicado; }), porTurma = N.turmas(P.cfg).map(function (t) { return { nome: t.curso + ', ' + t.serie, turma: t.id, lista: todos.filter(function (x) { return x.turmas.indexOf(t.id) >= 0; }) }; }).filter(function (b) { return b.lista.length; }), blocos = [{ nome: 'Todas as turmas', lista: todos }].concat(porTurma);
    var sel = h('select', {}, blocos.map(function (b, i) { return h('option', { value: i, text: b.nome }); }).concat(h('option', { value: 'x', text: 'Uma folha por turma (só PDF)' }))), arq = function (n) { return 'monitoria ' + n.replace(/[^\wÀ-ú ]/g, '') + ' ' + P.cfg.semestre.replace('/', '-'); };
    return h('div', {}, [h('section', { class: 'papel publica' }, [campo('Quadro para divulgar', sel), botao('Baixar PDF', function () { var v = sel.value; baixar(Quadro.pdf(v === 'x' ? porTurma : [blocos[v]], P.cfg), arq(v === 'x' ? 'por turma' : blocos[v].nome) + '.pdf'); }), botao('Baixar imagem', function () { if (sel.value === 'x') return aviso('Escolha uma turma para baixar a imagem.', true); var b = blocos[sel.value]; return Quadro.imagem(b, P.cfg).then(function (x) { baixar(x, arq(b.nome) + '.png'); }); }, 'sec')]),
      semana(todos, P.cfg), h('h2', { text: 'Tirar do ar ou corrigir' }), h('div', { class: 'papel tabela' }, l.map(function (o) { var d = o.publicado; return h('div', {}, [h('p', {}, [h('b', { text: d.disciplina }), ', ' + d.nome + ', ' + d.sala + (o.situacao !== 'Publicado' ? ' (há uma mudança: ' + o.situacao.toLowerCase() + ')' : ''), h('small', { text: 'Publicado por ' + o.publicadoPor + ' em ' + o.publicadoEm })]), corrigir(o), botao('Tirar do ar', function () { if (confirm('Tirar do ar ' + d.disciplina + ', de ' + d.nome + '?')) return chamar('retirar', { codigo: o.codigo, versao: o.versao }).then(function (r) { recebe(r); aviso('Saiu do ar.'); }); }, 'sec')]); }))]);
  }
  function outros() {
    var l = itens(['Devolvido', 'Indeferido', 'Retirado']); if (!l.length) return vazio('Nada devolvido, indeferido ou retirado.');
    return h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, (o.situacao === 'Retirado' ? [] : [botao('Deferir mesmo assim', function () { return decidir(o, 'Deferido'); }, 'sec')]).concat(corrigir(o)), { semChoque: true }); }));
  }

  /* ---- só o gerente ---- */
  function config() {
    var c = JSON.parse(JSON.stringify(P.cfg)), t = function (v, x) { return h('input', Object.assign({ type: 'text', value: v }, x)); }, sem = t(c.semestre), ini = t(c.inicio, { type: 'time', step: 1800 }), fim = t(c.fim, { type: 'time', step: 1800 }), av = t(c.aviso, { maxlength: 300 }), rec = h('input', { type: 'checkbox', checked: c.recebendo }), disc = h('textarea', { rows: 6, value: c.disciplinas.join('\n') }), cs = h('div', { class: 'cursos' });
    function linha(x) { var n = t(x.nome, { 'aria-label': 'Curso' }), s = t(x.series.join(', '), { 'aria-label': 'Turmas do curso' }), l = h('div', {}, [n, s, h('button', { type: 'button', class: 'texto', text: 'Remover', onclick: function () { l.remove(); } })]); l.ler = function () { return { id: x.id, nome: n.value, series: s.value.split(',') }; }; return l; }
    c.cursos.forEach(function (x) { cs.appendChild(linha(x)); });
    return h('form', { class: 'papel', onsubmit: function (e) {
      e.preventDefault(); var n = { semestre: sem.value, inicio: ini.value, fim: fim.value, recebendo: rec.checked, aviso: av.value, cursos: Array.from(cs.children).map(function (l) { return l.ler(); }), disciplinas: disc.value.split('\n') }, v = N.validarCfg(n); if (v.erros.length) return aviso(v.erros.join(' '), true);
      if (v.dados.semestre !== c.semestre && !confirm('Mudar para ' + v.dados.semestre + ' encerra o semestre ' + c.semestre + ': todos os horários dele saem do ar. Continuar?')) return;
      ocupado(e.submitter, function () { return chamar('configurar', { cfg: v.dados }).then(function (r) { recebe(r); aviso('Configurações salvas.'); }); }).catch(function () {});
    } }, [h('h2', { text: 'Configurações' }), h('label', { class: 'marca' }, [rec, 'Receber horários de professores e monitores']), h('div', { class: 'tres' }, [campo('Semestre', sem, 'Ao mudar, começa um quadro novo e vazio.'), campo('Atendimento começa às', ini), campo('Atendimento termina às', fim)]), campo('Aviso no topo das páginas (opcional)', av),
      h('h3', { text: 'Cursos e turmas' }), h('p', { class: 'sub', text: 'Separe as turmas com vírgula. Se mudar o nome de uma turma, os horários já enviados para ela precisam ser corrigidos.' }), cs, h('button', { type: 'button', class: 'texto', text: 'Adicionar curso', onclick: function () { cs.appendChild(linha({ nome: '', series: ['1º ano', '2º ano', '3º ano'] })); cs.lastChild.querySelector('input').focus(); } }), campo('Disciplinas sugeridas no formulário (uma por linha)', disc), h('button', { class: 'btn', text: 'Salvar' })]);
  }
  function acessos() {
    var lista = h('div', { class: 'papel tabela' }, h('p', { class: 'sub', text: 'Carregando…' })), mostra = function (r) { contas = r.contas; mostrar(lista, [h('h2', { text: 'Quem tem acesso' })].concat(contas.map(function (c) { return h('div', {}, [h('p', {}, [h('b', { text: c.nome }), c.area ? ', ' + c.area : '', h('small', { text: 'Login: ' + c.login + (c.geral ? '. Gerente' : c.provisoria ? '. Ainda não trocou a senha provisória' : '') })]), c.geral ? null : botao('Nova senha provisória', function () { var s = sorteada(); return chaveDe(c.login, s).then(function (k) { return chamar('acessoSalvar', { conta: c, chave: k }); }).then(function (r) { mostra(r); entrega(c.login, s); }); }, 'sec'), c.geral ? null : botao('Excluir', function () { if (confirm('Excluir o acesso de ' + c.nome + '?')) return chamar('acessoExcluir', { login: c.login }).then(mostra); }, 'sec')]); }))); };
    var saida = h('div'), n = h('input', { type: 'text' }), a = h('input', { type: 'text' }), l = h('input', { type: 'text', autocomplete: 'off' });
    function sorteada() { var L = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(10))).map(function (b) { return L[b % L.length]; }).join(''); }
    function entrega(login, s) { mostrar(saida, h('div', { class: 'papel certo' }, [h('p', { text: 'Passe para a pessoa. A senha é provisória e só aparece agora.' }), h('p', { class: 'codigo', text: login + ' / ' + s }), h('p', { class: 'sub', text: new URL('gestor.html', location.href).href })])); saida.scrollIntoView({ block: 'center' }); }
    chamar('acessos').then(mostra).catch(function (e) { mostrar(lista, h('p', { class: 'erro', text: e.message })); });
    return h('div', {}, [h('form', { class: 'papel', onsubmit: function (e) { e.preventDefault(); var s = sorteada(), login = l.value.trim().toLowerCase(); ocupado(e.submitter, function () { return chaveDe(login, s).then(function (k) { return chamar('acessoSalvar', { novo: true, conta: { login: login, nome: n.value, area: a.value }, chave: k }); }); }).then(function (r) { mostra(r); entrega(login, s); n.value = a.value = l.value = ''; }).catch(function () {}); } }, [h('h2', { text: 'Novo coordenador' }), h('p', { class: 'sub', text: 'Pode deferir e publicar horários de qualquer curso.' }), h('div', { class: 'tres' }, [campo('Nome', n), campo('Curso ou setor', a), campo('Login', l)]), h('button', { class: 'btn', text: 'Criar acesso' })]), saida, lista]);
  }

  if (!API) { mostrar(app, h('p', { class: 'vazio-geral', text: 'O site ainda não foi ligado ao servidor.' })); return; }
  try { token = sessionStorage.getItem('monitoria.token') || ''; } catch (e) {}
  var comeca = function () { return api('estado').then(function (r) { if (r.iniciada) entrar(); else primeiro(); }); };
  (token ? carregar().catch(function (e) { if (token) throw e; }) : comeca()).catch(function (e) { mostrar(app, h('p', { class: 'vazio-geral', text: e.message })); });
})();
