/* Página do aluno: só mostra o que está publicado. O filtro fica no endereço, para compartilhar por turma. */
(function () {
  'use strict';
  var app = document.getElementById('app'), D = null, falhou = false, modo = 'turma', valor = '', busca = '', recolhido = true;
  var MODOS = [['turma', 'Turma'], ['professor', 'Professor ou monitor'], ['disciplina', 'Disciplina']];
  function guarda(k, v) { try { if (v === undefined) return localStorage.getItem('monitoria.' + k); localStorage.setItem('monitoria.' + k, v); } catch (e) { return null; } }
  function lerEndereco() {
    var p = new URLSearchParams(location.hash.slice(1)), m = MODOS.filter(function (x) { return p.has(x[0]); })[0];
    if (m) { modo = m[0]; valor = p.get(m[0]); } else { modo = 'turma'; valor = guarda('turma') || ''; }
  }
  function escolher(m, v, daCaixa) { modo = m; valor = v; if (m === 'turma') guarda('turma', v); history.replaceState(null, '', v ? '#' + new URLSearchParams([[m, v]]) : location.pathname); recolhido = !!v; telaResultado(); if (daCaixa) return; telaFiltro(); if (v && m !== 'turma' && innerWidth <= 820) elFiltroCx.scrollIntoView({ block: 'start' }); }
  /** Nomes diferentes só no acento ou na maiúscula contam como um. */
  function opcoes(campos) { var r = {}; D.horarios.forEach(function (x) { campos.forEach(function (c) { if (x[c]) r[N.chave(x[c])] = r[N.chave(x[c])] || x[c]; }); }); return Object.keys(r).sort().map(function (k) { return [k, r[k]]; }); }
  function filtrados() {
    var q = N.chave(busca).split(' ').filter(Boolean), v = N.chave(valor);
    return D.horarios.filter(function (x) {
      if (q.length) { var t = N.chave([x.disciplina, x.nome, x.responsavel, x.sala, x.tipo, x.obs, N.textoTurmas(x.turmas, D.cfg), x.sessoes.map(function (s) { return N.DIAS[s.dia]; }).join(' ')].join(' ')); return q.every(function (p) { return t.indexOf(p) >= 0; }); }
      if (!v) return true;
      return modo === 'turma' ? x.turmas.indexOf(valor) >= 0 : modo === 'professor' ? N.chave(x.nome) === v || N.chave(x.responsavel) === v : N.chave(x.disciplina) === v;
    });
  }
  function titulo() {
    if (busca.trim()) return 'Busca: ' + busca.trim(); if (!valor) return 'Todos os horários';
    if (modo === 'turma') { var t = N.turmas(D.cfg).filter(function (x) { return x.id === valor; })[0]; return t ? t.curso + ', ' + t.serie : 'Turma'; }
    return (opcoes(modo === 'professor' ? ['nome', 'responsavel'] : ['disciplina']).filter(function (o) { return o[0] === N.chave(valor); })[0] || [0, valor])[1];
  }
  function proximo(l) {
    var t = agora(), es = encontros(l); if (!es.length) return null;
    var ja = es.filter(function (e) { return e.dia === t.dia && t.min >= N.min(e.ini) && t.min < N.min(e.fim); })[0], e = ja || es.filter(function (e) { return e.dia > t.dia || e.dia === t.dia && N.min(e.ini) > t.min; })[0] || es[0];
    var f = figuraDe(e.h.disciplina), falta = N.min(e.ini) - t.min, dia = e.dia === t.dia ? 'hoje' : e.dia === t.dia + 1 || t.dia === 6 && e.dia === 0 ? 'amanhã' : N.DIAS[e.dia].toLowerCase();
    return h('div', { class: 'proximo' + (ja ? ' vivo' : ''), style: '--cor:' + f.cor }, [h('span', { class: 'fig', 'aria-hidden': 'true', text: f.fig }), h('p', {}, [h('b', { text: ja ? 'Acontecendo agora, até ' + e.fim : 'Próximo: ' + dia + ' às ' + e.ini + (e.dia === t.dia && falta < 60 ? ' (em ' + falta + ' min)' : '') }), h('span', { text: e.h.disciplina + ', ' + e.h.sala + ', com ' + e.h.nome })])]);
  }
  var elFiltro = h('div', { class: 'opcoes' }), elRes = h('section'), elModos = h('div', { class: 'modos', role: 'group', 'aria-label': 'Procurar por' }), elEscolhido = h('div', { class: 'escolhido' }), elFiltroCx = h('section', { class: 'papel filtro' }, [elModos, elEscolhido, elFiltro]);
  function ficha(filhos, ligado, f, cls, cor) { return h('button', { type: 'button', class: 'ficha ' + (cls || ''), style: cor ? '--cor:' + cor : null, 'aria-pressed': String(ligado), onclick: function () { limpa(); f(); } }, filhos); }
  function iniciais(n) { var p = n.replace(/^(prof\.?ª?|professora?|dra?\.?) /i, '').split(' ').filter(function (x) { return x.length > 2; }); return ((p[0] || n).charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  /** Turma que mudou de nome ou saiu (guardada no aparelho ou num link antigo): volta para todas. */
  function conferirTurma() { if (modo === 'turma' && !N.turmas(D.cfg).some(function (t) { return t.id === valor; })) valor = ''; }
  function telaFiltro() {
    var v = N.chave(valor); elFiltroCx.classList.toggle('recolhido', recolhido && !!valor && modo !== 'turma');
    mostrar(elModos, MODOS.map(function (m) { return h('button', { type: 'button', 'aria-pressed': String(m[0] === modo), text: m[1], onclick: function () { limpa(); escolher(m[0], m[0] === 'turma' ? guarda('turma') || '' : ''); } }); }));
    mostrar(elEscolhido, [h('b', { text: titulo() }), h('button', { type: 'button', class: 'texto', text: 'Trocar', onclick: function () { recolhido = false; telaFiltro(); } })]);
    elFiltro.classList.toggle('uma', modo === 'turma');
    if (modo === 'turma') {
      var s = h('select', { 'aria-label': 'Escolha a turma', onchange: function () { limpa(); escolher('turma', s.value, true); } }, [h('option', { value: '', text: 'Todas as turmas' })].concat(D.cfg.cursos.map(function (c) {
        return h('optgroup', { label: c.nome }, c.series.map(function (x) { return h('option', { value: c.id + '|' + x, text: c.nome + ', ' + x }); }));
      }))); s.value = valor; return mostrar(elFiltro, s);
    }
    if (modo === 'disciplina') return mostrar(elFiltro, h('div', { class: 'fichas' }, [ficha('Todas', !valor, function () { escolher(modo, ''); }, 'todas')].concat(opcoes(['disciplina']).map(function (o) { var f = figuraDe(o[1]); return ficha([h('span', { 'aria-hidden': 'true', text: f.fig }), o[1]], o[0] === v, function () { escolher(modo, o[0]); }, 'cor', f.cor); }))));
    mostrar(elFiltro, h('div', { class: 'pessoas' }, [ficha('Mostrar todos', !valor, function () { escolher(modo, ''); }, 'todas')].concat(opcoes(['nome', 'responsavel']).map(function (o) {
      var ds = {}; D.horarios.forEach(function (x) { if (N.chave(x.nome) === o[0] || N.chave(x.responsavel) === o[0]) ds[N.chave(x.disciplina)] = x.disciplina; }); ds = Object.keys(ds).map(function (k) { return ds[k]; });
      return ficha([h('span', { class: 'rosto', 'aria-hidden': 'true', text: iniciais(o[1]) }), h('span', {}, [h('b', { text: o[1] }), h('small', { text: ds.join(', ') })])], o[0] === v, function () { escolher(modo, o[0]); }, 'pessoa', corDe(ds[0]));
    }))));
  }
  function limpa() { busca = ''; elBusca.value = ''; }
  function telaResultado() {
    var l = filtrados(), n = encontros(l).length;
    mostrar(elRes, [h('div', { class: 'cab', role: 'status' }, [h('h2', { text: titulo() }), h('span', { text: n === 1 ? '1 horário por semana' : n + ' horários por semana' })]), proximo(l),
      n ? semana(l, D.cfg, { barra: true, semTurmas: modo === 'turma' && !!valor && !busca.trim() }) : semNada(D.horarios.length ? 'Nenhum horário publicado para esta escolha. Tente outra disciplina ou veja todas as turmas.' : 'Os horários deste semestre ainda não foram publicados. Volte em breve.')]);
  }
  var elBusca = h('input', { type: 'search', placeholder: 'Ex.: matemática, segunda, Sala 4', 'aria-label': 'Buscar horário', oninput: function () { busca = elBusca.value; telaResultado(); } });
  function semNada(t) { return h('div', { class: 'vazio-geral' }, [h('span', { class: 'grandao', 'aria-hidden': 'true', text: '🗓️' }), h('p', { text: t })]); }
  function capa(filhos) { var c = h('section', { class: 'capa' }, filhos), d = h('div', { class: 'cena', 'aria-hidden': 'true' }); d.innerHTML = window.CENA; c.insertBefore(d, c.firstChild); acertaRelogio(d); return c; }
  /** O relógio da parede marca a hora do campus. */
  function acertaRelogio(d) { var m = agora().min; [['.pm', m % 60 * 6], ['.ph', m / 2]].forEach(function (x) { var e = d.querySelector(x[0]); if (e) e.setAttribute('transform', 'rotate(' + x[1] + ' 262 48)'); }); }
  function tela() {
    mostrar(app, [capa([h('h1', { text: 'Tire suas dúvidas' }), h('p', { text: 'Semestre ' + D.cfg.semestre }), elBusca]),
      falhou && h('p', { class: 'nota', text: 'Sem conexão com o servidor: esta é a última cópia guardada neste aparelho.' }), D.cfg.aviso && h('p', { class: 'nota', text: D.cfg.aviso }),
      elFiltroCx, elRes]);
    conferirTurma(); telaFiltro(); telaResultado();
  }
  lerEndereco(); window.addEventListener('hashchange', function () { lerEndereco(); if (D) { limpa(); conferirTurma(); telaFiltro(); telaResultado(); } });
  try { D = JSON.parse(guarda('copia')); } catch (e) {} if (D && D.cfg && D.horarios) tela(); else D = null;
  api('publico').then(function (r) { var igual = D && JSON.stringify(D) === JSON.stringify(r); D = r; guarda('copia', JSON.stringify(r)); if (!igual) tela(); })
    .catch(function (e) { if (D) { falhou = true; tela(); } else mostrar(app, [capa([h('h1', { text: 'Tire suas dúvidas' }), h('p', { text: 'Monitoria e atendimento' })]), semNada(API ? e.message : 'Os horários deste semestre ainda não foram publicados. Volte em breve.')]); });
  setInterval(function () { if (!D || document.hidden) return; telaResultado(); acertaRelogio(app); }, 60000);
})();
