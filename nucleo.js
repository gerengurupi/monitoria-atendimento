/* Regras usadas pelo site e pelo servidor (vai junto no Codigo.gs). Mudou aqui: rode node servidor/montar.js e cole o Codigo.gs de novo. */
var Nucleo = (function () {
  'use strict';
  var DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'], PASSO = 30, ANOS = ['1º ano', '2º ano', '3º ano'];
  var CFG_PADRAO = {
    semestre: '2027/1', inicio: '13:30', fim: '18:00', recebendo: true, aviso: '',
    cursos: [{ id: 'administracao', nome: 'Administração', series: ANOS }, { id: 'agropecuaria', nome: 'Agropecuária', series: ANOS }, { id: 'edificacoes', nome: 'Edificações', series: ANOS }, { id: 'teatro', nome: 'Teatro', series: ANOS }],
    disciplinas: ['Arte', 'Biologia', 'Educação Física', 'Espanhol', 'Filosofia', 'Física', 'Geografia', 'História', 'Inglês', 'Língua Portuguesa', 'Matemática', 'Química', 'Sociologia']
  };
  function limpa(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 100); }
  function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function chave(s) { return limpa(s, 300).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function min(h) { var m = /^([01]\d|2[0-4]):([0-5]\d)$/.exec(String(h)); return m ? +m[1] * 60 + +m[2] : NaN; }
  function hora(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function ordem(a, b) { return a.dia - b.dia || min(a.ini) - min(b.ini); }
  /** Junta sessões coladas ou sobrepostas do mesmo dia. */
  function juntar(ss) {
    var r = [];
    ss.slice().sort(ordem).forEach(function (s) {
      var u = r[r.length - 1];
      if (u && u.dia === s.dia && min(s.ini) <= min(u.fim)) { if (min(s.fim) > min(u.fim)) u.fim = s.fim; } else r.push({ dia: s.dia, ini: s.ini, fim: s.fim });
    });
    return r;
  }
  /** Células da grade ("dia|13:30") para sessões, e o contrário. */
  function blocos(cel) { return juntar(cel.map(function (c) { var p = c.split('|'); return { dia: +p[0], ini: p[1], fim: hora(min(p[1]) + PASSO) }; })); }
  function celulas(ss) { var r = []; ss.forEach(function (s) { for (var m = min(s.ini); m < min(s.fim); m += PASSO) r.push(s.dia + '|' + hora(m)); }); return r; }
  function faixas(cfg) { var r = []; for (var m = min(cfg.inicio); m < min(cfg.fim); m += PASSO) r.push(hora(m)); return r; }
  function turmas(cfg) { var r = []; cfg.cursos.forEach(function (c) { c.series.forEach(function (s) { r.push({ id: c.id + '|' + s, curso: c.nome, serie: s }); }); }); return r; }
  function minutos(ss) { return ss.reduce(function (n, s) { return n + min(s.fim) - min(s.ini); }, 0); }

  function emailOk(e) { return /^[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/.test(e); }
  function validar(p, cfg) {
    p = p && typeof p === 'object' ? p : {}; var e = [], d = {
      tipo: p.tipo === 'Monitor' ? 'Monitor' : 'Professor', nome: limpa(p.nome, 80), email: limpa(p.email, 120).toLowerCase(), responsavel: '', disciplina: maiuscula(limpa(p.disciplina, 60)), sala: maiuscula(limpa(p.sala, 60)), turmas: [], sessoes: [], obs: limpa(p.obs, 120)
    };
    if (d.nome.length < 3) e.push('Preencha o nome.');
    if (!emailOk(d.email)) e.push('Confira o e-mail.');
    if (d.tipo === 'Monitor') { d.responsavel = limpa(p.responsavel, 80); if (d.responsavel.length < 3) e.push('Informe o professor responsável pela monitoria.'); }
    if (d.disciplina.length < 2) e.push('Preencha a disciplina.');
    if (!d.sala) e.push('Preencha a sala ou o local.');
    var pedidas = Array.isArray(p.turmas) ? p.turmas : []; d.turmas = turmas(cfg).map(function (t) { return t.id; }).filter(function (t) { return pedidas.indexOf(t) >= 0; });
    if (!d.turmas.length) e.push('Marque pelo menos uma turma.');
    var a = min(cfg.inicio), z = min(cfg.fim), ss = Array.isArray(p.sessoes) ? p.sessoes : [];
    var boas = ss.length <= 100 && ss.every(function (s) { var i = s && min(s.ini), f = s && min(s.fim); return s && DIAS[s.dia] && typeof s.dia === 'number' && i >= a && f <= z && f > i && (i - a) % PASSO === 0 && (f - a) % PASSO === 0; });
    if (!ss.length) e.push('Marque pelo menos um horário na grade.'); else if (!boas) e.push('Há um horário fora da faixa de atendimento. Marque de novo.'); else d.sessoes = juntar(ss);
    return { erros: e, dados: d };
  }
  /** Curso em forma curta, a mesma na monitoria, na reposição e nos acessos: é por ela que cada pessoa vê só o que é seu. */
  function cursoId(nome) { return chave(nome).replace(/ integrado ao ensino medio$/, '').replace(/^(tecnico|bacharelado|curso superior de tecnologia) em /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function validarCfg(c) {
    c = c || {}; var e = [], ids = {}, d = { semestre: limpa(c.semestre, 10), inicio: limpa(c.inicio, 5), fim: limpa(c.fim, 5), recebendo: c.recebendo !== false, aviso: limpa(c.aviso, 300), cursos: [], disciplinas: [] };
    if (!/^20\d\d\/[12]$/.test(d.semestre)) e.push('Escreva o semestre assim: 2027/1.');
    var a = min(d.inicio), z = min(d.fim); if (!(z > a) || (z - a) % PASSO) e.push('Confira o início e o fim do atendimento (intervalos de 30 minutos).');
    (Array.isArray(c.cursos) ? c.cursos : []).slice(0, 20).forEach(function (x) {
      var nome = limpa(x && x.nome, 60), id = limpa(x && x.id, 60) || cursoId(nome), vistas = {};
      var series = (x && Array.isArray(x.series) ? x.series : []).map(function (s) { return limpa(s, 20).replace(/\|/g, ''); }).filter(function (s) { var k = chave(s); if (!k || vistas[k]) return false; vistas[k] = 1; return true; }).slice(0, 12);
      if (!nome || !series.length) e.push('Cada curso precisa de nome e de pelo menos uma turma.');
      if (!/^[a-z0-9-]+$/.test(id) || ids[id]) e.push('Há cursos repetidos ou com nome inválido.'); ids[id] = 1;
      d.cursos.push({ id: id, nome: nome, series: series });
    });
    if (!d.cursos.length) e.push('Cadastre pelo menos um curso.');
    d.disciplinas = (Array.isArray(c.disciplinas) ? c.disciplinas : []).map(function (x) { return limpa(x, 60); }).filter(Boolean).slice(0, 100);
    return { erros: e, dados: d };
  }

  function local(s) { return chave(s).replace(/\b0+(\d)/g, '$1').replace(/[^a-z0-9]/g, ''); }
  function quando(s) { return DIAS[s.dia].toLowerCase() + ', ' + s.ini + ' às ' + s.fim; }
  /** Avisos (não impedem deferir): mesma sala ou mesma pessoa no mesmo horário. */
  function conflitos(d, outros) {
    var r = [];
    outros.forEach(function (o) {
      var sala = local(d.sala) === local(o.sala), gente = chave(d.nome) === chave(o.nome); if (!sala && !gente) return;
      d.sessoes.forEach(function (s) { o.sessoes.forEach(function (t) {
        if (s.dia !== t.dia || min(s.ini) >= min(t.fim) || min(t.ini) >= min(s.fim)) return;
        r.push(gente ? d.nome + ' também está em ' + o.sala + ' (' + o.disciplina + '): ' + quando(t) + '.' : o.sala + ' também é usada por ' + o.nome + ' (' + o.disciplina + '): ' + quando(t) + '.');
      }); });
    });
    return r;
  }
  function eLista(l) { return l.join(', ').replace(/, ([^,]*)$/, ' e $1'); }
  /** "1º e 2º ano de Administração e Edificações; Teatro", ou "Todas as turmas". */
  function textoTurmas(ids, cfg) {
    var todas = turmas(cfg); if (todas.every(function (t) { return ids.indexOf(t.id) >= 0; })) return 'Todas as turmas';
    var grupos = []; cfg.cursos.forEach(function (c) {
      var s = c.series.filter(function (x) { return ids.indexOf(c.id + '|' + x) >= 0; }); if (!s.length) return;
      var t = s.length === c.series.length ? '' : eLista(s).replace(/º ano(?=,| e )/g, 'º'), g = grupos.filter(function (y) { return y.t === t; })[0];
      if (g) g.c.push(c.nome); else grupos.push({ t: t, c: [c.nome] });
    });
    return grupos.map(function (g) { return g.t && g.c.length > 1 && g.c.length === cfg.cursos.length ? g.t + ', todos os cursos' : (g.t ? g.t + ' de ' : '') + eLista(g.c); }).join('; ');
  }
  /** Só o que o aluno pode ver. */
  function publico(d) { var r = {}; ['tipo', 'nome', 'responsavel', 'disciplina', 'sala', 'turmas', 'sessoes', 'obs'].forEach(function (k) { r[k] = d[k]; }); return r; }
  return { DIAS: DIAS, PASSO: PASSO, CFG_PADRAO: CFG_PADRAO, limpa: limpa, chave: chave, cursoId: cursoId, emailOk: emailOk, min: min, hora: hora, ordem: ordem, blocos: blocos, celulas: celulas, faixas: faixas, turmas: turmas, minutos: minutos, validar: validar, validarCfg: validarCfg, conflitos: conflitos, textoTurmas: textoTurmas, publico: publico };
})();
if (typeof module !== 'undefined') module.exports = Nucleo;
