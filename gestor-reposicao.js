/* Área da coordenação, parte da Reposição de aulas: analisar, decididos e saldos. */
(function (A) {
  'use strict';
  var aba = 'analisar', F = { texto: '', curso: '', tipo: '' }, mais = 40;
  function curto(nome) { return String(nome).replace(/ Integrado ao Ensino M[ée]dio$/i, ''); }
  function lista(pendente) { return (A.R.lancamentos || []).filter(function (l) { return (l.status === 'pendente') === pendente; }); }
  function figura(tipo) { return h('span', { class: 'fig', 'aria-hidden': 'true', style: '--cor:' + TIPOS[tipo][3], text: TIPOS[tipo][2] }); }
  function gente(l) { return l.docente + (l.com_docente ? ' e ' + l.com_docente : ''); }

  /** Foto abre na própria tela; PDF abre em outra aba. O arquivo fica guardado até recarregar. */
  function verLista(l) {
    var pronto = l.arquivo ? Promise.resolve(l.arquivo) : A.chamar('anexo', { id: l.id }).then(function (r) { var b = atob(r.dados), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return l.arquivo = { url: URL.createObjectURL(new Blob([u], { type: r.tipo })), pdf: r.tipo === 'application/pdf' }; });
    return pronto.then(function (a) { A.janela('Lista de frequência', [h('p', { class: 'sub', text: gente(l) + ', ' + dataBR(l.data) }), a.pdf ? h('p', {}, h('a', { class: 'btn', href: a.url, target: '_blank', rel: 'noopener', text: 'Abrir o PDF' })) : h('a', { href: a.url, target: '_blank', rel: 'noopener' }, h('img', { src: a.url, alt: 'Lista de frequência' }))]); });
  }
  function decidir(l, decisao, motivo) {
    return A.chamar('decidirLancamento', { id: l.id, decisao: decisao, motivo: motivo }).then(function () {
      l.status = decisao; l.decidido_por = A.P.conta.nome; l.motivo_decisao = motivo || ''; A.R.lancamentos = [l].concat(A.R.lancamentos.filter(function (x) { return x !== l; }));
      A.tela(); aviso(decisao === 'deferido' ? 'Deferido.' : 'Indeferido.');
    });
  }
  function pedido(l) {
    return h('article', { class: 'papel pedido' }, [h('h3', {}, [figura(l.tipo), gente(l)]),
      h('p', {}, [h('b', { text: l.disciplina }), ', ' + (l.turma_nome || l.turma)]), h('ul', { class: 'quando' }, [h('li', { class: 'sit tipo', style: '--cor:' + TIPOS[l.tipo][3], text: TIPOS[l.tipo][0] }), h('li', {}, [h('b', { text: dataBR(l.data) })]), h('li', { text: aulas(l.quantidade) })]),
      l.motivo && h('p', { class: 'nota', text: l.motivo }), h('p', { class: 'sub', text: 'Lançado por ' + l.lancado_por + (l.papel === 'professor' ? ', professor(a)' : ', representante de turma') + ', em ' + dataBR(l.criado_em) + '.' }),
      h('div', { class: 'botoes' }, [A.botao('Deferir', function () { return decidir(l, 'deferido'); }), A.botao('Indeferir', function () { A.pedirTexto({ titulo: 'Indeferir', rotulo: 'Motivo', dica: 'Quem lançou recebe este texto.', botao: 'Indeferir', max: 300 }, function (t) { return decidir(l, 'recusado', t); }); }, 'sec'), l.tem_anexo ? A.botao('Ver lista de frequência', function () { return verLista(l); }, 'sec') : null])]);
  }
  function linha(l) {
    return h('div', {}, [figura(l.tipo), h('p', {}, [h('b', { text: gente(l) }), h('small', { text: TIPOS[l.tipo][0] + ' · ' + dataBR(l.data) + ' · ' + aulas(l.quantidade) + ' · ' + l.disciplina + ', ' + (l.turma_nome || l.turma) }), h('small', { text: 'Por ' + l.decidido_por + (l.motivo_decisao ? ': ' + l.motivo_decisao : '') })]),
      l.tem_anexo ? A.botao('Lista', function () { return verLista(l); }, 'sec') : null, h('span', { class: 'sit' + (l.status === 'deferido' ? '' : ' s-indeferido'), text: l.status === 'deferido' ? 'Deferido' : 'Indeferido' })]);
  }

  /** Caixa de escolha com as opções que existem na lista; some quando só há uma. */
  function escolha(rotulo, k, pares, mudou) { return pares.length > 1 ? h('select', { 'aria-label': rotulo, onchange: function (e) { F[k] = e.target.value; mudou(); } }, [h('option', { value: '', text: rotulo + ': todos' })].concat(pares.map(function (p) { return h('option', { value: p[0], text: p[1], selected: F[k] === p[0] }); }))) : null; }
  function cursosDe(ls) { var r = {}; ls.forEach(function (l) { r[l.curso_id] = curto(l.curso); }); if (!r[F.curso]) F.curso = ''; return Object.keys(r).map(function (k) { return [k, r[k]]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'pt-BR'); }); }
  function passa(l) { return (!F.curso || l.curso_id === F.curso) && (!F.tipo || l.tipo === F.tipo) && (!F.texto || simples(gente(l)).indexOf(simples(F.texto)) >= 0); }

  function analisar() {
    var ls = lista(true); if (!ls.length) return A.vazio('✅', 'Nenhum lançamento para analisar.');
    F.texto = F.tipo = ''; var filtro = escolha('Curso', 'curso', cursosDe(ls), A.tela);
    return h('div', {}, [filtro && h('div', { class: 'filtros' }, filtro), h('div', { class: 'pedidos' }, ls.filter(passa).map(pedido))]);
  }
  function decididos() {
    var ls = lista(false), corpo = h('div', { class: 'papel tabela' }); if (!ls.length) return A.vazio('🗂️', 'Nada decidido ainda.');
    function pinta() { var v = ls.filter(passa); mostrar(corpo, v.length ? v.slice(0, mais).map(linha).concat(v.length > mais ? h('button', { type: 'button', class: 'texto', text: 'Mostrar mais', onclick: function () { mais += 40; pinta(); } }) : []) : h('p', { class: 'sub', text: 'Nada encontrado com esse filtro.' })); }
    var muda = function () { mais = 40; pinta(); }, tipos = Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k][0]]; });
    var el = h('div', {}, [h('div', { class: 'filtros' }, [h('input', { type: 'search', placeholder: 'Buscar docente', 'aria-label': 'Buscar docente', value: F.texto, oninput: function (e) { F.texto = e.target.value; muda(); } }), escolha('Curso', 'curso', cursosDe(ls), muda), escolha('Tipo', 'tipo', tipos, muda)]), corpo]);
    pinta(); return el;
  }
  function saldos() {
    var s = A.R.saldos, bloco = function (titulo, ls, deve) {
      var soma = ls.reduce(function (n, x) { return n + Math.abs(x.saldo); }, 0);
      return h('section', { class: 'papel tabela saldos' }, [h('div', { class: 'cab' }, [h('h2', { text: titulo }), ls.length ? h('span', { text: (ls.length === 1 ? '1 docente' : ls.length + ' docentes') + ', ' + aulas(soma) }) : null])].concat(ls.length ? ls.map(function (x) { return h('div', {}, [h('p', {}, [h('b', { text: x.nome }), h('small', { text: x.cursos.map(curto).join(', ') })]), h('span', { class: 'saldo' + (deve ? ' deve' : ''), text: (deve ? '−' : '+') + aulas(Math.abs(x.saldo)) })]); }) : h('p', { class: 'sub', text: deve ? 'Ninguém deve aula.' : 'Ninguém com crédito.' })));
    };
    return h('div', {}, [h('div', { class: 'duas' }, [bloco('Quem deve aula', s.devendo, true), bloco('Com aulas em crédito', s.credito, false)]), h('p', { class: 'sub', text: s.atualizado_em ? 'Atualizado pelo IF Conecta em ' + new Date(s.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + '.' : 'Ainda não atualizado pelo IF Conecta.' })]);
  }

  A.reposicao = {
    id: 'reposicao', nome: 'Reposição', resto: ' de aulas',
    visivel: function () { var c = A.P.conta; return !!A.R && (c.geral || !A.R.lancamentos || A.R.lancamentos.length > 0 || A.R.cursos.some(function (x) { return c.cursos.indexOf(x.id) >= 0; })); },
    pendentes: function () { return lista(true).length; },
    desenhar: function () {
      if (A.R.falha) return A.vazio('📡', 'A reposição de aulas não abriu. ' + A.R.falha, h('p', {}, A.botao('Tentar de novo', A.carregar)));
      return h('div', { class: 'parte' }, [A.abas(aba, [['analisar', 'Para analisar', lista(true).length], ['decididos', 'Decididos'], ['saldos', 'Saldos']], function (x) { aba = x; }), ({ analisar: analisar, decididos: decididos, saldos: saldos })[aba]()]);
    }
  };
})(Area);
