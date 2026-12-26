/* Área da coordenação, parte da Monitoria: analisar, publicar, no ar e configurações. O servidor só manda o que é dos cursos da pessoa. */
(function (A) {
  'use strict';
  var aba = 'analisar', fora = {};
  function recebe(r) { A.P = r; A.tela(); }
  /** Turma de um curso que a pessoa coordena: o quadro das outras sairia incompleto. */
  function minha(t) { return A.P.conta.geral || A.P.conta.cursos.indexOf(t.id.split('|')[0]) >= 0; }
  function itens(s) { return A.P.itens.filter(function (o) { return s.indexOf(o.situacao) >= 0; }); }
  function noAr() { return A.P.itens.filter(function (o) { return o.publicado; }); }
  /** Como fica o quadro com os escolhidos, para a prévia. */
  function depois(cods) { return A.P.itens.map(function (o) { var entra = cods.indexOf(o.codigo) >= 0; if (entra) return o.proposta.encerrar ? null : Object.assign({ novo: true }, o.proposta); return o.publicado; }).filter(Boolean); }
  function linhas(d) { return h('ul', { class: 'quando' }, d.sessoes.map(function (s) { return h('li', {}, [h('b', { text: N.DIAS[s.dia] }), ' ' + s.ini + ' às ' + s.fim]); })); }
  function pedido(o, acoes) {
    var d = o.proposta, ch = o.conflitos, mud = o.publicado && !d.encerrar && o.situacao !== 'Publicado' ? [['disciplina', 'Disciplina'], ['sala', 'Sala'], ['nome', 'Nome'], ['responsavel', 'Responsável'], ['obs', 'Observação']].filter(function (k) { return o.publicado[k[0]] !== d[k[0]]; }).map(function (k) { return k[1] + ': era "' + (o.publicado[k[0]] || 'vazio') + '"'; }).concat(JSON.stringify(o.publicado.turmas) !== JSON.stringify(d.turmas) ? 'Turmas: era ' + N.textoTurmas(o.publicado.turmas, A.P.cfg) : [], JSON.stringify(o.publicado.sessoes) !== JSON.stringify(d.sessoes) ? 'Horários: era ' + o.publicado.sessoes.map(function (s) { return N.DIAS[s.dia] + ' ' + s.ini + ' às ' + s.fim; }).join(', ') : []) : [];
    return h('article', { class: 'papel pedido' }, [h('div', { class: 'cab' }, [h('h3', {}, [h('span', { class: 'fig', 'aria-hidden': 'true', style: '--cor:' + corDe(d.disciplina), text: figuraDe(d.disciplina).fig }), d.disciplina]), h('span', { class: 'sit s-' + N.chave(o.situacao).replace(' ', '-'), text: d.encerrar && o.situacao !== 'Retirado' ? 'Pedido para encerrar' : o.situacao })]),
      h('p', {}, [h('b', { text: d.nome }), d.tipo === 'Monitor' ? ', monitoria com ' + d.responsavel : ', professor(a)', ' · ', h('a', { href: 'mailto:' + d.email, text: d.email })]), h('p', { text: d.sala + ' · ' + N.textoTurmas(d.turmas, A.P.cfg) }), linhas(d), d.obs && h('p', { class: 'sub', text: d.obs }),
      mud.length ? h('div', { class: 'nota' }, [h('b', { text: 'Mudança em horário que já está no ar' })].concat(mud.map(function (m) { return h('p', { text: m }); }))) : null, ch.length ? h('div', { class: 'nota choque' }, [h('b', { text: 'Conflito de horário' })].concat(ch.map(function (m) { return h('p', { text: m }); }))) : null,
      o.recado && h('p', { class: 'nota', text: 'Recado: ' + o.recado }), h('p', { class: 'sub', text: 'Recebido em ' + o.recebido + (o.por ? '. ' + (o.situacao === 'Devolvido' ? 'Devolvido' : o.situacao === 'Indeferido' ? 'Indeferido' : 'Deferido') + ' por ' + o.por + ' em ' + o.decidido : '') + (o.publicado && o.publicadoPor ? '. No ar desde ' + o.publicadoEm + ', por ' + o.publicadoPor : '') + '.' }), h('div', { class: 'botoes' }, acoes)]);
  }
  function decidir(o, d, recado) { return A.chamar('decidir', { codigo: o.codigo, versao: o.versao, decisao: d, recado: recado }).then(function (r) { recebe(r); aviso(d + (d === 'Deferido' ? '. Falta publicar.' : '. O recado foi enviado por e-mail.')); }); }
  function comRecado(o, d) { A.pedirTexto({ titulo: d === 'Devolvido' ? 'Devolver para correção' : 'Indeferir', rotulo: 'Recado para ' + o.proposta.nome, dica: 'A pessoa recebe este texto por e-mail e na página dela.', botao: d === 'Devolvido' ? 'Devolver' : 'Indeferir' }, function (t) { return decidir(o, d, t); }); }
  function corrigir(o) { return h('a', { class: 'btn peq sec', href: 'professor.html#' + o.codigo, target: '_blank', rel: 'noopener', text: 'Corrigir eu mesmo' }); }
  function analisar() {
    var l = itens(['Em análise']); if (!l.length) return A.vazio('✅', 'Nenhum pedido para analisar.', [h('p', { class: 'sub', text: 'Endereço para enviar aos professores e monitores:' }), h('p', {}, h('a', { href: 'professor.html', text: new URL('professor.html', location.href).href }))]);
    return h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, [A.botao('Deferir', function () { return decidir(o, 'Deferido'); }), A.botao('Devolver', function () { comRecado(o, 'Devolvido'); }, 'sec'), A.botao('Indeferir', function () { comRecado(o, 'Indeferido'); }, 'sec'), corrigir(o)]); }));
  }
  function publicar() {
    var l = itens(['Deferido']); if (!l.length) return A.vazio('🗓️', 'Nada esperando publicação.'); var escolhidos = l.filter(function (o) { return !fora[o.codigo]; }), cods = escolhidos.map(function (o) { return o.codigo; });
    return h('div', {}, [h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, [h('label', { class: 'marca' }, [h('input', { type: 'checkbox', checked: !fora[o.codigo], onchange: function (e) { fora[o.codigo] = !e.target.checked; var y = scrollY; A.tela(); scrollTo(0, y); } }), 'Publicar este']), A.botao('Devolver', function () { comRecado(o, 'Devolvido'); }, 'sec')]); })),
      h('section', { class: 'papel publica' }, [h('p', {}, [h('b', { text: escolhidos.length === 1 ? '1 horário escolhido.' : escolhidos.length + ' horários escolhidos.' }), ' Só depois de publicar os alunos veem.']), escolhidos.length ? A.botao('Publicar agora', function () { return A.chamar('publicar', { itens: escolhidos.map(function (o) { return { codigo: o.codigo, versao: o.versao }; }) }).then(function (r) { aba = 'noar'; recebe(r); aviso('Publicado.'); }); }) : null]),
      h('div', { class: 'cab' }, [h('h2', { text: 'Prévia: como os alunos vão ver' })]), semana(depois(cods), A.P.cfg)]);
  }
  function telaNoAr() {
    var l = noAr(); if (!l.length) return A.vazio('🗓️', 'Nenhum horário publicado neste semestre.');
    var todos = l.map(function (o) { return o.publicado; }), porTurma = N.turmas(A.P.cfg).filter(minha).map(function (t) { return { nome: t.curso + ', ' + t.serie, turma: t.id, lista: todos.filter(function (x) { return x.turmas.indexOf(t.id) >= 0; }) }; }).filter(function (b) { return b.lista.length; }), blocos = [{ nome: A.P.conta.geral ? 'Todas as turmas' : 'Turmas dos meus cursos', lista: todos }].concat(porTurma);
    var sel = h('select', {}, blocos.map(function (b, i) { return h('option', { value: i, text: b.nome }); }).concat(h('option', { value: 'x', text: 'Uma folha por turma (só PDF)' }))), arq = function (n) { return 'monitoria ' + n.replace(/[^\wÀ-ú ]/g, '') + ' ' + A.P.cfg.semestre.replace('/', '-'); };
    return h('div', {}, [h('section', { class: 'papel publica' }, [campo('Quadro para divulgar', sel), A.botao('Baixar PDF', function () { var v = sel.value; baixar(Quadro.pdf(v === 'x' ? porTurma : [blocos[v]], A.P.cfg), arq(v === 'x' ? 'por turma' : blocos[v].nome) + '.pdf'); }), A.botao('Baixar imagem', function () { if (sel.value === 'x') return aviso('Escolha uma turma para baixar a imagem.', true); var b = blocos[sel.value]; return Quadro.imagem(b, A.P.cfg).then(function (x) { baixar(x, arq(b.nome) + '.png'); }); }, 'sec')]),
      semana(todos, A.P.cfg), h('h2', { text: 'Tirar do ar ou corrigir' }), h('div', { class: 'papel tabela' }, l.map(function (o) { var d = o.publicado; return h('div', {}, [h('p', {}, [h('b', { text: d.disciplina }), ', ' + d.nome + ', ' + d.sala + (o.situacao !== 'Publicado' ? ' (há uma mudança: ' + o.situacao.toLowerCase() + ')' : ''), h('small', { text: 'Publicado por ' + o.publicadoPor + ' em ' + o.publicadoEm })]), corrigir(o), A.botao('Tirar do ar', function () { if (confirm('Tirar do ar ' + d.disciplina + ', de ' + d.nome + '?')) return A.chamar('retirar', { codigo: o.codigo, versao: o.versao }).then(function (r) { recebe(r); aviso('Saiu do ar.'); }); }, 'sec')]); }))]);
  }
  function outros() {
    var l = itens(['Devolvido', 'Indeferido', 'Retirado']); if (!l.length) return A.vazio('🗓️', 'Nada devolvido, indeferido ou retirado.');
    return h('div', { class: 'pedidos' }, l.map(function (o) { return pedido(o, (o.situacao === 'Retirado' ? [] : [A.botao('Deferir mesmo assim', function () { return decidir(o, 'Deferido'); }, 'sec')]).concat(corrigir(o))); }));
  }

  function config() {
    var c = JSON.parse(JSON.stringify(A.P.cfg)), t = function (v, x) { return h('input', Object.assign({ type: 'text', value: v }, x)); }, sem = t(c.semestre), ini = t(c.inicio, { type: 'time', step: 1800 }), fim = t(c.fim, { type: 'time', step: 1800 }), av = t(c.aviso, { maxlength: 300 }), rec = h('input', { type: 'checkbox', checked: c.recebendo }), disc = h('textarea', { rows: 6, value: c.disciplinas.join('\n') }), cs = h('div', { class: 'cursos' });
    function linha(x) { var n = t(x.nome, { 'aria-label': 'Curso' }), s = t(x.series.join(', '), { 'aria-label': 'Turmas do curso' }), l = h('div', {}, [n, s, h('button', { type: 'button', class: 'texto', text: 'Remover', onclick: function () { l.remove(); } })]); l.ler = function () { return { id: x.id, nome: n.value, series: s.value.split(',') }; }; return l; }
    c.cursos.forEach(function (x) { cs.appendChild(linha(x)); });
    return h('form', { class: 'papel', onsubmit: function (e) {
      e.preventDefault(); var n = { semestre: sem.value, inicio: ini.value, fim: fim.value, recebendo: rec.checked, aviso: av.value, cursos: Array.from(cs.children).map(function (l) { return l.ler(); }), disciplinas: disc.value.split('\n') }, v = N.validarCfg(n); if (v.erros.length) return aviso(v.erros.join(' '), true);
      if (v.dados.semestre !== c.semestre && !confirm('Mudar para ' + v.dados.semestre + ' encerra o semestre ' + c.semestre + ': todos os horários dele saem do ar. Continuar?')) return;
      ocupado(e.submitter, function () { return A.chamar('configurar', { cfg: v.dados }).then(function (r) { recebe(r); aviso('Configurações salvas.'); }); }).catch(function () {});
    } }, [h('h2', { text: 'Configurações' }), h('label', { class: 'marca' }, [rec, 'Receber horários de professores e monitores']), h('div', { class: 'tres' }, [campo('Semestre', sem, 'Ao mudar, começa um quadro novo e vazio.'), campo('Atendimento começa às', ini), campo('Atendimento termina às', fim)]), campo('Aviso no topo das páginas (opcional)', av),
      h('h3', { text: 'Cursos e turmas' }), h('p', { class: 'sub', text: 'Separe as turmas com vírgula. Se mudar o nome de uma turma, os horários já enviados para ela precisam ser corrigidos.' }), cs, h('button', { type: 'button', class: 'texto', text: 'Adicionar curso', onclick: function () { cs.appendChild(linha({ nome: '', series: ['1º ano', '2º ano', '3º ano'] })); cs.lastChild.querySelector('input').focus(); } }), campo('Disciplinas sugeridas no formulário (uma por linha)', disc), h('button', { class: 'btn', text: 'Salvar' })]);
  }

  A.monitoria = {
    id: 'monitoria', nome: 'Monitoria',
    visivel: function () { return A.P.conta.geral || A.P.itens.length > 0 || N.turmas(A.P.cfg).some(minha); },
    pendentes: function () { return itens(['Em análise', 'Deferido']).length; },
    desenhar: function () {
      var telas = { analisar: analisar, publicar: publicar, noar: telaNoAr, outros: outros, config: config };
      return h('div', { class: 'parte' }, [A.abas(aba, [['analisar', 'Para analisar', itens(['Em análise']).length], ['publicar', 'Pronto para publicar', itens(['Deferido']).length], ['noar', 'No ar', noAr().length], ['outros', 'Devolvidos e indeferidos', itens(['Devolvido', 'Indeferido', 'Retirado']).length]].concat(A.P.conta.geral ? [['config', 'Configurações']] : []), function (x) { aba = x; }), telas[aba]()]);
    }
  };
})(Area);
