/* GERADO por servidor/montar.js. Não edite aqui: edite servidor/principal.js, servidor/reposicao.js ou nucleo.js e rode de novo. */
var Nucleo = (function () { var module = { exports: {} };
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

return module.exports; })();

/* ===================== Servidor da monitoria e da reposição de aulas (Google Apps Script) =====================
 * Fica dentro de uma planilha Google, que é só o banco de dados. Aqui: acessos, monitoria e a entrada dos pedidos dos dois sites.
 * A reposição de aulas fica em reposicao.js. Quem decide usa gestor.html, com um login só.
 * Abas (criadas sozinhas): Leia-me (código do primeiro acesso), Horarios, Acessos. */
var SITE = 'https://gerengurupi.github.io/monitoria-atendimento/';
var ABAS = { LEIA: 'Leia-me', HORARIOS: 'Horarios', ACESSOS: 'Acessos' };
var COLS = ['codigo', 'semestre', 'situacao', 'nome', 'disciplina', 'versao', 'recebido', 'por', 'decidido', 'recado', 'publicadoPor', 'publicadoEm', 'proposta', 'publicado', 'historico', 'envio'];
var CAB = {
  Horarios: ['Código (não divulgar)', 'Semestre', 'Situação', 'Nome', 'Disciplina', 'Versão', 'Recebido em', 'Decidido por', 'Decidido em', 'Recado', 'Publicado por', 'Publicado em', 'Proposta', 'No ar', 'Histórico', 'Envio'],
  Acessos: ['Login', 'Nome', 'Gerente', 'Curso ou setor', 'Provisória', 'Sal', 'Senha embaralhada', 'Sessão', 'E-mail', 'Cursos']
};
var SESSAO_MS = 8 * 3600000, TENTATIVAS = 8, PEDACO = 30000, POR_EMAIL = 6, POR_HORA = 80;

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function props_() { return PropertiesService.getScriptProperties(); }
function cache_() { return CacheService.getScriptCache(); }
function Aviso_(msg, extra) { var e = new Error(msg); e.aviso = true; e.extra = extra; return e; }
function hex_(b) { return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join(''); }
function sha_(t) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)); }
function sorteio_() { return sha_(Utilities.getUuid() + Utilities.getUuid()); }
function segredo_() { var p = props_(), s = p.getProperty('SEGREDO'); if (!s) { s = sorteio_(); p.setProperty('SEGREDO', s); } return s; }
function agora_() { return Utilities.formatDate(new Date(), 'America/Araguaina', 'dd/MM/yyyy') + ' ' + new Date(Date.now() - 3 * 3600000).toISOString().slice(11, 16); }

function aba_(nome) {
  var sh = ss_().getSheetByName(nome);
  if (!sh) { sh = ss_().insertSheet(nome); escrever_(sh, 1, CAB[nome]); sh.setFrozenRows(1); }
  return sh;
}
/** Grava uma linha como texto puro (o Sheets não vira 2027/1 em data nem "=" em fórmula), aumentando a grade se precisar. */
function escrever_(sh, linha, valores) {
  if (sh.getMaxRows() < linha) sh.insertRowsAfter(sh.getMaxRows(), linha - sh.getMaxRows());
  if (sh.getMaxColumns() < valores.length) sh.insertColumnsAfter(sh.getMaxColumns(), valores.length - sh.getMaxColumns());
  sh.getRange(linha, 1, 1, valores.length).setNumberFormat('@').setValues([valores.map(String)]);
}
function linhas_(nome) { var sh = aba_(nome), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, CAB[nome].length).getValues(); }

/* ---------- configuração ---------- */
function cfg_() { var t = props_().getProperty('CONFIG'); return t ? JSON.parse(t) : Nucleo.CFG_PADRAO; }

/* ---------- horários ---------- */
function ler_(r, i) {
  var o = { linha: i + 2 }; COLS.forEach(function (c, k) { o[c] = String(r[k]); });
  o.versao = Number(o.versao); o.proposta = JSON.parse(o.proposta); o.publicado = o.publicado ? JSON.parse(o.publicado) : null; return o;
}
function todos_() { return linhas_(ABAS.HORARIOS).map(function (r, i) { return r[0] ? ler_(r, i) : null; }).filter(Boolean); }
function gravar_(o) {
  var sh = aba_(ABAS.HORARIOS); o.linha = o.linha || sh.getLastRow() + 1; o.nome = o.proposta.nome; o.disciplina = o.proposta.disciplina;
  o.historico = String(o.historico).slice(-8000);
  escrever_(sh, o.linha, COLS.map(function (c) { return c === 'proposta' ? JSON.stringify(o.proposta) : c === 'publicado' ? (o.publicado ? JSON.stringify(o.publicado) : '') : o[c] == null ? '' : o[c]; }));
  cache_().remove('pub');
}
function anotar_(o, texto) { o.versao = (o.versao || 0) + 1; o.historico = (o.historico ? o.historico + '\n' : '') + agora_() + ' ' + texto; }
function normal_(c) { c = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 10 ? c.slice(0, 5) + '-' + c.slice(5) : ''; }
function achar_(codigo) { var c = normal_(codigo), o = c && todos_().filter(function (x) { return x.codigo === c; })[0]; if (!o) throw Aviso_('Não achei esse código. Confira no e-mail que você recebeu.'); return o; }
function codigoNovo_() { var L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', h = sorteio_(), r = ''; for (var i = 0; i < 10; i++) r += L.charAt(parseInt(h.substr(i * 4, 4), 16) % L.length); return normal_(r); }
function paraQuemEnviou_(o) { return { codigo: o.codigo, situacao: o.situacao, versao: o.versao, recado: o.recado, decidido: o.decidido, noAr: !!o.publicado, dados: o.proposta, antigo: o.semestre !== cfg_().semestre }; }
function conferir_(dados) { var v = Nucleo.validar(dados, cfg_()); if (v.erros.length) throw Aviso_(v.erros.join(' ')); return v.dados; }
function limite_(k, max, msg) { k = 'n' + sha_(k).slice(0, 20); var n = Number(cache_().get(k) || 0); if (n >= max) throw Aviso_(msg); cache_().put(k, String(n + 1), 3600); }
/** E-mail nunca impede o pedido: sem cota ou com erro, segue sem ele. O texto não leva o que a pessoa digitou no formulário. */
function email_(para, assunto, linhas, nome) {
  try { if (MailApp.getRemainingDailyQuota() < 1) return false; MailApp.sendEmail({ to: para, subject: assunto, body: linhas.concat(['', 'Gerência de Ensino, IFTO Campus Gurupi']).join('\n'), name: nome || 'Monitoria e atendimento' }); return true; } catch (e) { return false; }
}
function link_(o) { return SITE + 'professor.html#' + o.codigo; }

/* ---------- acessos ---------- */
function contas_() {
  return linhas_(ABAS.ACESSOS).map(function (r, i) { return { linha: i + 2, login: String(r[0]), nome: String(r[1]), geral: String(r[2]) === 'sim', provisoria: String(r[4]) === 'sim', sal: String(r[5]), senha: String(r[6]), sessao: String(r[7]), email: String(r[8]), cursos: String(r[9]).split(' ').filter(Boolean) }; }).filter(function (c) { return c.login; });
}
function conta_(login) { return contas_().filter(function (c) { return c.login === login; })[0]; }
function gravarConta_(c) { var sh = aba_(ABAS.ACESSOS); escrever_(sh, c.linha || sh.getLastRow() + 1, [c.login, c.nome, c.geral ? 'sim' : 'não', c.geral ? 'Gerência de Ensino' : '', c.provisoria ? 'sim' : 'não', c.sal, c.senha, c.sessao, c.email || '', (c.cursos || []).join(' ')]); }
function publica_(c) { return { login: c.login, nome: c.nome, geral: c.geral, email: c.email || '', cursos: c.cursos || [], provisoria: !!c.provisoria }; }
function emailBom_(t) { t = Nucleo.limpa(t, 120).toLowerCase(); if (t && !Nucleo.emailOk(t)) throw Aviso_('Confira o e-mail.'); return t; }
/** Cursos em forma curta ("agropecuaria"), a mesma nos dois sites. */
function cursosBons_(l) { l = Array.isArray(l) ? l.map(String) : []; if (!l.length) throw Aviso_('Marque pelo menos um curso.'); if (l.length > 60 || !l.every(function (x) { return /^[a-z0-9-]{1,120}$/.test(x); })) throw Aviso_('Há um curso inválido na lista.'); return l.filter(function (x, i) { return l.indexOf(x) === i; }); }
/** O navegador já embaralha a senha (PBKDF2) e manda só a chave; aqui ela é embaralhada de novo com um sal da conta. */
function porSenha_(c, chave) { if (!/^[a-f0-9]{64}$/.test(String(chave))) throw Aviso_('Senha inválida.'); c.sal = sorteio_(); c.senha = sha_(c.sal + chave); c.sessao = sorteio_().slice(0, 16); }
function login_(t) { t = String(t || '').trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(t)) throw Aviso_('O login precisa ter de 3 a 30 letras sem acento ou números, sem espaços.'); return t; }
function assinar_(t) { return hex_(Utilities.computeHmacSha256Signature(t, segredo_())); }
function token_(c) { var t = c.login + '|' + (Date.now() + SESSAO_MS) + '|' + c.sessao; return t + '|' + assinar_(t); }
function quem_(token, provisoriaServe) {
  var p = String(token || '').split('|'), c;
  if (p.length === 4 && assinar_(p.slice(0, 3).join('|')) === p[3] && Number(p[1]) > Date.now()) c = conta_(p[0]);
  if (!c || c.sessao !== p[2]) throw Aviso_('Sua sessão terminou. Entre de novo.', { sair: true });
  if (c.provisoria && !provisoriaServe) throw Aviso_('Troque a senha provisória antes de continuar.');
  return c;
}
function geral_(token) { var c = quem_(token); if (!c.geral) throw Aviso_('Só o gerente pode fazer isso.'); return c; }
function tentativa_(chave, acertou) {
  var k = 't' + sha_(chave).slice(0, 20), n = Number(cache_().get(k) || 0);
  if (acertou === undefined) { if (n >= TENTATIVAS) throw Aviso_('Muitas tentativas erradas. Espere 15 minutos.'); }
  else if (acertou) cache_().remove(k); else cache_().put(k, String(n + 1), 900);
}
function codigo_() {
  var c = props_().getProperty('CODIGO'); if (!c) { c = sorteio_().slice(0, 8).toUpperCase(); props_().setProperty('CODIGO', c); }
  var sh = ss_().getSheetByName(ABAS.LEIA) || ss_().insertSheet(ABAS.LEIA, 0);
  escrever_(sh, 1, ['Código do primeiro acesso:', c]); escrever_(sh, 2, ['Digite esse código em gestor.html para criar o acesso do gerente. Não edite as outras abas à mão.', '']);
  return c;
}
function temGeral_() { return contas_().some(function (c) { return c.geral; }); }
function acharDaVez_(p) {
  var o = achar_(p.codigo); if (o.semestre !== cfg_().semestre) throw Aviso_('Esse horário é de um semestre encerrado.');
  if (p.versao !== undefined && Number(p.versao) !== o.versao) throw Aviso_('O horário de ' + o.nome + ' mudou depois que você abriu esta tela. Veja a versão nova e decida de novo.', { mudou: true });
  return o;
}
/** Cada coordenador cuida do seu curso; o gerente, de todos. Vale o que foi pedido e o que está no ar. */
function doCurso_(c, o) { return c.geral || o.proposta.turmas.concat(o.publicado ? o.publicado.turmas : []).some(function (t) { return c.cursos.indexOf(t.split('|')[0]) >= 0; }); }
function acharMeu_(c, p) { var o = acharDaVez_(p); if (!doCurso_(c, o)) throw Aviso_('Esse horário é de outro curso.'); return o; }
function esperando_(o) { return o.situacao === 'Em análise' || o.situacao === 'Deferido'; }
/** Os conflitos são vistos aqui, com os horários de todos os cursos, porque a tela do coordenador só recebe os do curso dele. */
function painel_(c) {
  var cfg = cfg_(), vivos = todos_().filter(function (o) { return o.semestre === cfg.semestre && o.situacao !== 'Cancelado'; });
  var ocupa = vivos.map(function (o) { return { codigo: o.codigo, d: esperando_(o) && !o.proposta.encerrar ? o.proposta : o.publicado }; }).filter(function (x) { return x.d; });
  return { conta: publica_(c), cfg: cfg, itens: vivos.filter(function (o) { return doCurso_(c, o); }).map(function (o) {
    o.conflitos = esperando_(o) && !o.proposta.encerrar ? Nucleo.conflitos(o.proposta, ocupa.filter(function (x) { return x.codigo !== o.codigo; }).map(function (x) { return x.d; })) : [];
    delete o.linha; delete o.envio; return o;
  }) };
}

/* ---------- ações ---------- */
var ACOES = {
  /* professor ou monitor */
  enviar: function (p) {
    var cfg = cfg_(), envio = String(p.envio || ''); if (!/^[\w-]{8,60}$/.test(envio)) throw Aviso_('Pedido inválido.');
    var ja = todos_().filter(function (o) { return o.envio === envio; })[0]; if (ja) return paraQuemEnviou_(ja);
    if (!cfg.recebendo) throw Aviso_('O envio de horários está fechado no momento. Procure a Gerência de Ensino.');
    var d = conferir_(p.dados); limite_('e' + d.email, POR_EMAIL, 'Esse e-mail já enviou muitos pedidos. Tente de novo em uma hora.'); limite_('geral', POR_HORA, 'Muitos envios agora. Tente de novo em uma hora.');
    var o = { codigo: codigoNovo_(), semestre: cfg.semestre, situacao: 'Em análise', recebido: agora_(), proposta: d, envio: envio, historico: '' }; anotar_(o, 'enviado'); gravar_(o);
    var foi = email_(d.email, 'Recebemos seu horário de atendimento', ['Olá!', '', 'Seu horário de monitoria ou atendimento foi recebido e está em análise. Ele só aparece para os alunos depois de deferido e publicado.', '', 'Seu código: ' + o.codigo, 'Para acompanhar, corrigir ou encerrar: ' + link_(o), '', 'Guarde este código e não o repasse.']);
    var r = paraQuemEnviou_(o); r.email = foi; return r;
  },
  consultar: function (p) { return paraQuemEnviou_(achar_(p.codigo)); },
  corrigir: function (p) {
    var o = acharDaVez_(p); o.proposta = conferir_(p.dados); o.situacao = 'Em análise'; o.recado = ''; o.por = ''; o.decidido = ''; o.recebido = agora_();
    anotar_(o, o.publicado ? 'pediu alteração' : 'corrigiu'); gravar_(o); return paraQuemEnviou_(o);
  },
  encerrar: function (p) {
    var o = acharDaVez_({ codigo: p.codigo });
    if (!o.publicado) { o.situacao = 'Cancelado'; anotar_(o, 'cancelou'); }
    else if (!(o.proposta.encerrar && o.situacao === 'Em análise')) { o.proposta = JSON.parse(JSON.stringify(o.publicado)); o.proposta.encerrar = true; o.situacao = 'Em análise'; o.recado = ''; o.por = ''; o.decidido = ''; o.recebido = agora_(); anotar_(o, 'pediu para encerrar'); }
    gravar_(o); return paraQuemEnviou_(o);
  },

  /* coordenador e gerente */
  estado: function () { var tem = temGeral_(); if (!tem) codigo_(); return { iniciada: tem }; },
  primeiroAcesso: function (p) {
    if (temGeral_()) throw Aviso_('O acesso do gerente já existe. Entre com o login e a senha.');
    tentativa_('codigo'); var certo = String(p.codigo || '').trim().toUpperCase() === codigo_(); tentativa_('codigo', certo); if (!certo) throw Aviso_('Código errado. Ele está na aba "Leia-me" da planilha.');
    var login = login_(p.login), velha = conta_(login), c = { linha: velha && velha.linha, login: login, nome: Nucleo.limpa(p.nome, 80) || login, geral: true }; porSenha_(c, p.chave); gravarConta_(c);
    props_().deleteProperty('CODIGO'); escrever_(ss_().getSheetByName(ABAS.LEIA), 1, ['O acesso do gerente já foi criado.', '']);
    return { token: token_(c), conta: publica_(c) };
  },
  entrar: function (p) {
    var login = String(p.login || '').trim().toLowerCase(); tentativa_('l' + login);
    var c = conta_(login), certo = !!c && sha_(c.sal + String(p.chave)) === c.senha; tentativa_('l' + login, certo); if (!certo) throw Aviso_('Login ou senha errados.');
    return { token: token_(c), conta: publica_(c) };
  },
  trocarSenha: function (p) {
    var c = quem_(p.token, true); tentativa_('l' + c.login); var certo = sha_(c.sal + String(p.atual)) === c.senha; tentativa_('l' + c.login, certo); if (!certo) throw Aviso_('A senha atual está errada.');
    if (p.atual === p.chave) throw Aviso_('Escolha uma senha diferente da atual.');
    porSenha_(c, p.chave); c.provisoria = false; gravarConta_(c); return { token: token_(c), conta: publica_(c) };
  },
  minhaConta: function (p) { var c = quem_(p.token); c.email = emailBom_(p.email); gravarConta_(c); return { conta: publica_(c) }; },
  /** A tela abre com as duas partes num pedido só. Um defeito na reposição não derruba a monitoria. */
  painel: function (p) {
    var c = quem_(p.token), r = painel_(c);
    try { r.reposicao = Reposicao.painel(c); } catch (e) { try { console.error(e.stack || e); } catch (x) {} r.reposicao = { falha: 'O servidor teve um problema.' }; }
    return r;
  },
  decidir: function (p) {
    var c = quem_(p.token), o = acharMeu_(c, p), d = String(p.decisao), recado = Nucleo.limpa(p.recado, 500);
    if (['Deferido', 'Devolvido', 'Indeferido'].indexOf(d) < 0) throw Aviso_('Decisão inválida.');
    if (['Em análise', 'Deferido', 'Devolvido', 'Indeferido'].indexOf(o.situacao) < 0) throw Aviso_('Esse pedido não está mais em análise.');
    if (d !== 'Deferido' && !recado) throw Aviso_('Escreva um recado explicando o motivo.');
    o.situacao = d; o.recado = recado; o.por = c.nome; o.decidido = agora_(); anotar_(o, d.toLowerCase() + ' por ' + c.nome + (recado ? ': ' + recado : '')); gravar_(o);
    if (d !== 'Deferido') email_(o.proposta.email, d === 'Devolvido' ? 'Seu horário precisa de uma correção' : 'Seu horário foi indeferido', ['Olá!', '', d === 'Devolvido' ? 'Seu horário de atendimento foi devolvido para correção.' : 'Seu horário de atendimento foi indeferido.', '', 'Recado: ' + recado, '', 'Para ver e corrigir: ' + link_(o)]);
    return painel_(c);
  },
  publicar: function (p) {
    var c = quem_(p.token), itens = Array.isArray(p.itens) ? p.itens : [], vistos = {}; if (!itens.length || itens.length > 300) throw Aviso_('Escolha o que publicar.');
    var lista = itens.filter(function (i) { var k = normal_(i && i.codigo); if (vistos[k]) return false; vistos[k] = 1; return true; }).map(function (i) { var o = acharMeu_(c, { codigo: i.codigo, versao: Number(i.versao) }); if (o.situacao !== 'Deferido') throw Aviso_('O horário de ' + o.nome + ' ainda não foi deferido.'); return o; });
    lista.forEach(function (o) {
      var sai = o.proposta.encerrar; o.publicado = sai ? null : o.proposta; o.situacao = sai ? 'Retirado' : 'Publicado'; o.publicadoPor = c.nome; o.publicadoEm = agora_(); anotar_(o, (sai ? 'encerrado por ' : 'publicado por ') + c.nome); gravar_(o);
      email_(o.proposta.email, sai ? 'Seu atendimento foi encerrado' : 'Seu horário foi publicado', ['Olá!', '', sai ? 'Seu horário saiu da página dos alunos, como você pediu.' : 'Seu horário de atendimento foi deferido e já aparece para os alunos: ' + SITE, '', 'Para mudar alguma coisa: ' + link_(o)]);
    });
    return painel_(c);
  },
  retirar: function (p) {
    var c = quem_(p.token), o = acharMeu_(c, p); if (!o.publicado) throw Aviso_('Esse horário já não está no ar.');
    o.publicado = null; if (o.situacao === 'Publicado') o.situacao = 'Retirado'; anotar_(o, 'tirado do ar por ' + c.nome); gravar_(o); return painel_(c);
  },

  /* só o gerente */
  configurar: function (p) { var c = geral_(p.token), v = Nucleo.validarCfg(p.cfg); if (v.erros.length) throw Aviso_(v.erros.join(' ')); var t = JSON.stringify(v.dados); if (t.length > 7500) throw Aviso_('Há cursos ou disciplinas demais.'); props_().setProperty('CONFIG', t); cache_().remove('pub'); return painel_(c); },
  acessos: function (p) { geral_(p.token); return { contas: contas_().map(publica_) }; },
  acessoSalvar: function (p) {
    geral_(p.token); var d = p.conta || {}, login = login_(d.login), c = conta_(login);
    if (c && c.geral) throw Aviso_('O gerente muda a própria senha em "Minha senha".'); if (p.novo && c) throw Aviso_('Já existe um acesso com esse login.'); if (!c && !p.chave) throw Aviso_('Defina uma senha provisória.');
    var n = c || { login: login, geral: false }; n.nome = Nucleo.limpa(d.nome, 80); if (!n.nome) throw Aviso_('Preencha o nome.'); n.email = emailBom_(d.email); n.cursos = cursosBons_(d.cursos);
    if (p.chave) { porSenha_(n, p.chave); n.provisoria = true; } gravarConta_(n); return { contas: contas_().map(publica_) };
  },
  acessoExcluir: function (p) {
    geral_(p.token); var c = conta_(String(p.login)); if (c && c.geral) throw Aviso_('O acesso do gerente não pode ser excluído.');
    if (c) aba_(ABAS.ACESSOS).deleteRows(c.linha, 1); return { contas: contas_().map(publica_) };
  }
};
var SO_LEITURA = { consultar: 1, painel: 1, acessos: 1 };

function publico_() {
  var n = cache_().get('pub'), ks = [], i; if (n) { for (i = 0; i < Number(n); i++) ks.push('pub.' + i); var g = cache_().getAll(ks); if (ks.every(function (k) { return k in g; })) return JSON.parse(ks.map(function (k) { return g[k]; }).join('')); }
  var c = cfg_(), r = { cfg: c, horarios: todos_().filter(function (o) { return o.publicado && o.semestre === c.semestre; }).map(function (o) { return Nucleo.publico(o.publicado); }) };
  try { var t = JSON.stringify(r), o = {}, k = 0; for (i = 0; i < t.length; i += PEDACO) o['pub.' + k++] = t.slice(i, i + PEDACO); cache_().putAll(o, 21600); cache_().put('pub', String(k), 21600); } catch (e) {}
  return r;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function executar_(f) {
  try { return json_(f()); }
  catch (e) { if (!e.aviso) { try { console.error(e.stack || e); } catch (x) {} } var r = { erro: e.aviso ? e.message : 'O servidor teve um problema. Tente de novo em instantes.' }; for (var k in e.extra || {}) r[k] = e.extra[k]; return json_(r); }
}
function travado_(f) { var t = LockService.getScriptLock(); t.waitLock(20000); try { return f(); } finally { SpreadsheetApp.flush(); t.releaseLock(); } }
/** Leitura do aluno: ?acao=publico. Só o que está publicado. A trava evita guardar em cache uma cópia velha durante uma publicação. */
function doGet(e) {
  var p = (e && e.parameter) || {};
  return executar_(function () { if (p.acao !== 'publico') return { ok: 'Servidor no ar.' }; return cache_().get('pub') ? publico_() : travado_(publico_); });
}
function doPost(e) {
  return executar_(function () {
    var p; try { p = JSON.parse(e.postData.contents); } catch (x) { throw Aviso_('Pedido inválido.'); }
    var tem = function (o) { return !!p && Object.prototype.hasOwnProperty.call(o, p.acao); };
    if (tem(Reposicao.ACOES)) return Reposicao.ACOES[p.acao](p);
    if (!tem(ACOES)) throw Aviso_('Pedido desconhecido.');
    return SO_LEITURA[p.acao] ? ACOES[p.acao](p) : travado_(function () { return ACOES[p.acao](p); });
  });
}
function onOpen() { SpreadsheetApp.getUi().createMenu('Monitoria').addItem('Esqueci a senha do gerente', 'esqueciSenha').addItem('Senha nova para o IF Conecta', 'novaSenhaIfConecta').addToUi(); }
/** Rode no editor sempre que o código mudar de permissão: planilha, e-mail, Drive (fotos das listas de frequência) e o aviso das 7h. */
function autorizar() {
  MailApp.getRemainingDailyQuota(); aba_(ABAS.HORARIOS); escrever_(aba_(ABAS.ACESSOS), 1, CAB.Acessos); if (!temGeral_()) codigo_(); Reposicao.preparar();
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'avisoDiario'; })) ScriptApp.newTrigger('avisoDiario').timeBased().everyDays(1).atHour(7).inTimezone('America/Araguaina').create();
}

/* ---------- e-mail da manhã ---------- */
/** Pendentes da reposição por curso. Com defeito lá, o aviso segue só com a monitoria. */
function contagem_() { try { return Reposicao.contagem(); } catch (e) { try { console.error(e.stack || e); } catch (x) {} return {}; } }
/** Acionador diário: de segunda a sexta, um e-mail para quem tem pendência no seu curso. */
function avisoDiario(quando) {
  var dia = new Date((quando instanceof Date ? quando.getTime() : Date.now()) - 3 * 3600000).getUTCDay(); if (dia === 0 || dia === 6) return;
  var rep = contagem_(), sem = cfg_().semestre, itens = todos_().filter(function (o) { return o.semestre === sem && esperando_(o); }), n = function (q, um, varios) { return q + ' ' + (q === 1 ? um : varios); };
  contas_().filter(function (c) { return c.email; }).forEach(function (c) {
    var meus = itens.filter(function (o) { return doCurso_(c, o); }), pub = meus.filter(function (o) { return o.situacao === 'Deferido'; }).length, ver = meus.length - pub;
    var r = Object.keys(rep).reduce(function (s, k) { return s + (c.geral || c.cursos.indexOf(k) >= 0 ? Number(rep[k]) || 0 : 0); }, 0), total = r + meus.length; if (!total) return;
    var mon = [ver && n(ver, 'horário', 'horários') + ' para analisar', pub && n(pub, 'horário', 'horários') + ' para publicar'].filter(Boolean).join(' e ');
    email_(c.email, n(total, 'pendência', 'pendências') + ' na área da coordenação', ['Olá, ' + c.nome + '!', ''].concat(r ? 'Reposição de aulas: ' + n(r, 'lançamento', 'lançamentos') + ' para analisar.' : [], mon ? 'Monitoria: ' + mon + '.' : [], '', 'Para entrar: ' + SITE + 'gestor.html'), 'Coordenação e gerência');
  });
}
/** Menu da planilha: apaga o acesso do gerente e gera um código novo na aba Leia-me. Os horários não mudam. */
function esqueciSenha() {
  var c = contas_().filter(function (x) { return x.geral; })[0]; if (c) aba_(ABAS.ACESSOS).deleteRows(c.linha, 1);
  codigo_(); ss_().toast('Abra a aba Leia-me e use o código novo em gestor.html.');
}
/** Menu da planilha: a próxima senha que o IF Conecta mandar passa a valer. */
function novaSenhaIfConecta() { Reposicao.esquecerSenha(); ss_().toast('No IF Conecta, aba Docentes, caixa Site de reposição: digite a senha nova e clique em Salvar e testar.'); }
if (typeof module !== 'undefined') module.exports = { doGet: doGet, doPost: doPost, onOpen: onOpen, autorizar: autorizar, esqueciSenha: esqueciSenha, avisoDiario: avisoDiario, novaSenhaIfConecta: novaSenhaIfConecta };

/* ===================== Reposição de aulas =====================
 * Professor ou representante lança; o coordenador do curso defere na área única (gestor.html); o IF Conecta busca só os deferidos.
 * Usa o login, o e-mail, a trava e os cursos do principal.js. Fica fechado aqui dentro para os nomes não se misturarem com os da monitoria.
 * Abas (criadas sozinhas): Lancamentos, Catalogo, Saldos. As fotos das listas ficam numa pasta privada do Drive da conta dona da planilha. */
var Reposicao = (function () {
  'use strict';
  var SITE = 'https://gerengurupi.github.io/reposicao-aulas/', FUSO = 'America/Araguaina';
  /** Senha do IF Conecta (só embaralhada) e até quando ela pode ser criada: o endereço do servidor é público, então isso não fica aberto. */
  var SENHA = 'IFCONECTA_SENHA', ABERTA = 'IFCONECTA_ABERTA';
  function abrirSenha_() { props_().setProperty(ABERTA, String(Date.now() + 24 * 3600000)); }
  var ABA = { LANC: 'Lancamentos', CAT: 'Catalogo', SALDO: 'Saldos' };
  var CAB_LANC = ['id', 'criado_em', 'tipo', 'ref_docente', 'docente', 'ref_com', 'com_docente', 'curso', 'turma', 'disciplina',
    'data', 'quantidade', 'motivo', 'lancado_por', 'papel', 'status', 'decidido_por', 'decidido_em', 'motivo_decisao', 'importado', 'turma_nome', 'anexo_id', 'anexo_nome', 'email', 'envio'];
  var CAB_CAT = ['ref', 'docente', 'curso', 'turma', 'disciplina', 'turma_nome'];
  var CAB_SALDO = ['ref', 'docente', 'saldo'];
  var TIPOS = ['falta', 'reposicao', 'adiantamento', 'permuta'];
  var NOME_TIPO = { falta: 'falta', reposicao: 'reposição', adiantamento: 'antecipação', permuta: 'permuta' };
  var TIPOS_ANEXO = ['image/jpeg', 'image/png', 'application/pdf'];
  var PAPEIS = ['professor', 'representante'];
  var SAIR = { erro: 'Sua sessão expirou. Entre de novo.', sair: true };   // o IF Conecta reconhece esta frase e entra de novo

  /* ---------- textos e datas ---------- */
  function limpa(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function cursoCurto_(nome) { return limpa(nome).replace(/ Integrado ao Ensino M[ée]dio$/i, ''); }
  function hoje_() { return Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'); }
  function ehData_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T12:00:00Z').getTime()) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s; }
  function diasEntre_(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000); }

  /* ---------- planilha ---------- */
  function caber_(sh, linhas, colunas) {
    if (sh.getMaxRows() < linhas) sh.insertRowsAfter(sh.getMaxRows(), linhas - sh.getMaxRows());
    if (sh.getMaxColumns() < colunas) sh.insertColumnsAfter(sh.getMaxColumns(), colunas - sh.getMaxColumns());
  }
  function aba_(nome, cab) {
    var sh = ss_().getSheetByName(nome) || ss_().insertSheet(nome);
    caber_(sh, 2, cab.length);
    var atual = sh.getLastRow() ? sh.getRange(1, 1, 1, cab.length).getValues()[0] : [];
    if (atual.join('|') !== cab.join('|')) { sh.getRange(1, 1, 1, cab.length).setNumberFormat('@').setValues([cab]); }
    return sh;
  }
  function ler_(nome, cab) {
    var sh = aba_(nome, cab), v = sh.getDataRange().getValues(), out = [];
    for (var i = 1; i < v.length; i++) {
      if (String(v[i][0]) === '') continue;
      var o = { __l: i + 1 };
      for (var j = 0; j < cab.length; j++) o[cab[j]] = v[i][j] === undefined ? '' : String(v[i][j]);
      out.push(o);
    }
    return out;
  }
  function acrescentar_(nome, cab, obj) {
    var sh = aba_(nome, cab), r = Math.max(2, sh.getLastRow() + 1);
    caber_(sh, r, cab.length);
    sh.getRange(r, 1, 1, cab.length).setNumberFormat('@').setValues([cab.map(function (c) { return obj[c] === undefined ? '' : String(obj[c]); })]);
  }
  function atualizar_(nome, cab, linha, campos) {
    var sh = aba_(nome, cab);
    Object.keys(campos).forEach(function (k) { sh.getRange(linha, cab.indexOf(k) + 1, 1, 1).setNumberFormat('@').setValue(String(campos[k])); });
  }
  /** Troca a tabela inteira de uma vez só: quem ler no meio nunca vê a lista vazia. */
  function trocarTudo_(nome, cab, linhas) {
    var sh = aba_(nome, cab), n = Math.max(linhas.length, sh.getLastRow() - 1); if (n < 1) return;
    caber_(sh, n + 1, cab.length); var v = [];
    for (var i = 0; i < n; i++) v.push(cab.map(function (c) { return linhas[i] && linhas[i][c] != null ? String(linhas[i][c]) : ''; }));
    sh.getRange(2, 1, n, cab.length).setNumberFormat('@').setValues(v);
  }

  /* ---------- limites (só erros contam para bloquear a entrada: o IF Conecta entra sozinho muitas vezes) ---------- */
  function tentativas_(chave) { return Number(CacheService.getScriptCache().get('rl:' + chave)) || 0; }
  function errou_(chave, segundos) { CacheService.getScriptCache().put('rl:' + chave, String(tentativas_(chave) + 1), segundos); }
  function limite_(chave, max, segundos) {
    var c = CacheService.getScriptCache(), n = Number(c.get('rl:' + chave)) || 0;
    if (n >= max) return false;
    c.put('rl:' + chave, String(n + 1), segundos);
    return true;
  }

  /* ---------- senha do IF Conecta ---------- */
  function hashSenha_(senha) { return sha_(segredo_() + '|senha|' + String(senha == null ? '' : senha)); }
  function senhaFraca_(s) { return String(s == null ? '' : s).length < 8 ? 'A senha precisa ter pelo menos 8 caracteres.' : ''; }
  /** Sessão de 8 h. A assinatura usa o hash da senha atual: trocar a senha derruba a sessão. */
  function assina_(validade, senha) { return assinar_('gestor|gestor|' + validade + '|' + senha); }
  function novoToken_(senha) { var v = String(Date.now() + 8 * 3600000); return 'gestor~gestor~' + v + '.' + assina_(v, senha); }
  function ehGestor_(token) {
    var m = String(token || '').match(/^gestor~gestor~(\d+)\.([0-9a-f]+)$/), seg = props_().getProperty(SENHA);
    return !!(m && seg && Number(m[1]) > new Date().getTime() && assina_(m[1], seg) === m[2]);
  }
  function criarSenhaGestor_(senha) {
    if (props_().getProperty(SENHA)) return { erro: 'A senha do gestor já foi criada. Use "Entrar".' };
    if (!(Number(props_().getProperty(ABERTA)) > Date.now())) return { erro: 'A criação da senha está fechada. Na planilha, use o menu Monitoria > Senha nova para o IF Conecta.' };
    if (senhaFraca_(senha)) return { erro: senhaFraca_(senha) };
    props_().setProperty(SENHA, hashSenha_(senha));
    return { token: novoToken_(props_().getProperty(SENHA)) };
  }
  function loginGestor_(senha) {
    if (!props_().getProperty(SENHA)) return { erro: 'A senha do gestor ainda não foi criada.', criar: true };
    if (tentativas_('lg') >= 8) return { erro: 'Muitas tentativas erradas. Aguarde 10 minutos.' };
    if (hashSenha_(senha) !== props_().getProperty(SENHA)) { errou_('lg', 600); return { erro: 'Senha incorreta.' }; }
    return { token: novoToken_(props_().getProperty(SENHA)) };
  }

  /* ---------- docentes, turmas e saldos (o IF Conecta publica) ---------- */
  function catalogo_() {
    var linhas = ler_(ABA.CAT, CAB_CAT), por = {}, ordem = [];
    linhas.forEach(function (l) {
      if (!por[l.ref]) { por[l.ref] = { ref: l.ref, nome: l.docente, cursos: [], turmas: [] }; ordem.push(l.ref); }
      var d = por[l.ref];
      if (d.cursos.indexOf(l.curso) < 0) d.cursos.push(l.curso);
      d.turmas.push({ curso: l.curso, turma: l.turma, disciplina: l.disciplina, nome: l.turma_nome || l.turma });
    });
    return { docentes: ordem.map(function (r) { return por[r]; }) };
  }
  function publicarCatalogo_(req) {
    var linhas = req.linhas;
    if (!Array.isArray(linhas) || !linhas.length) return { erro: 'Envie ao menos uma linha de docente.' };
    if (linhas.length > 6000) return { erro: 'Linhas demais (máximo 6000).' };
    var out = [];
    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i] || {}, o = { ref: limpa(l.ref), docente: limpa(l.docente), curso: limpa(l.curso), turma: limpa(l.turma), disciplina: limpa(l.disciplina), turma_nome: limpa(l.turma_nome) };
      if (!o.ref || !o.docente || !o.curso || !o.turma || !o.disciplina) return { erro: 'Linha ' + (i + 1) + ' incompleta (ref, docente, curso, turma e disciplina são obrigatórios).' };
      out.push(o);
    }
    travado_(function () { trocarTudo_(ABA.CAT, CAB_CAT, out); });
    return { ok: true, linhas: out.length };
  }
  function publicarSaldos_(req) {
    var linhas = req.linhas;
    if (!Array.isArray(linhas)) return { erro: 'Envie a lista de saldos.' };
    if (linhas.length > 2000) return { erro: 'Linhas demais.' };
    var out = [];
    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i] || {}, v = Number(l.saldo);
      if (!limpa(l.ref) || !limpa(l.docente) || Math.floor(v) !== v) return { erro: 'Linha ' + (i + 1) + ' inválida.' };
      if (v !== 0) out.push({ ref: limpa(l.ref), docente: limpa(l.docente), saldo: v });
    }
    travado_(function () { trocarTudo_(ABA.SALDO, CAB_SALDO, out); });
    props_().setProperty('SALDOS_EM', new Date().toISOString());
    return { ok: true, linhas: out.length };
  }
  function saldos_(c) {
    var cursosDoc = {};
    ler_(ABA.CAT, CAB_CAT).forEach(function (x) { (cursosDoc[x.ref] = cursosDoc[x.ref] || []).push(x.curso); });
    var lista = ler_(ABA.SALDO, CAB_SALDO).map(function (x) { return { nome: x.docente, saldo: Number(x.saldo), cursos: Array.from(new Set(cursosDoc[x.ref] || [])) }; })
      .filter(function (x) { return c.geral || x.cursos.some(function (k) { return podeVer_(c, k); }); });
    return { devendo: lista.filter(function (x) { return x.saldo < 0; }).sort(function (a, b) { return a.saldo - b.saldo; }),
      credito: lista.filter(function (x) { return x.saldo > 0; }).sort(function (a, b) { return b.saldo - a.saldo; }),
      atualizado_em: props_().getProperty('SALDOS_EM') || '' };
  }

  /* ---------- listas de frequência ---------- */
  /** Têm nomes de alunos: a pasta nunca é compartilhada, e só o coordenador do curso ou a gerência recebe o arquivo. */
  function pastaAnexos_() {
    var pid = props_().getProperty('PASTA_ANEXOS');
    if (pid) { try { return DriveApp.getFolderById(pid); } catch (e) { /* recria abaixo */ } }
    var f = DriveApp.createFolder('Frequencias - reposicao de aulas (nao compartilhar)');
    props_().setProperty('PASTA_ANEXOS', f.getId());
    return f;
  }
  function guardarAnexo_(an, id) {
    if (!an || !an.dados) return { erro: 'Anexe a foto ou o PDF da lista de frequência.' };
    var tipo = limpa(an.tipo), dados = String(an.dados);
    if (TIPOS_ANEXO.indexOf(tipo) < 0) return { erro: 'O anexo deve ser foto (JPG ou PNG) ou PDF.' };
    if (dados.length > 6000000) return { erro: 'O arquivo é grande demais (máximo 4 MB).' };
    var bytes;
    try { bytes = Utilities.base64Decode(dados); } catch (e) { return { erro: 'Arquivo inválido.' }; }
    var nome = id + (tipo === 'application/pdf' ? '.pdf' : tipo === 'image/png' ? '.png' : '.jpg');
    return { id: pastaAnexos_().createFile(Utilities.newBlob(bytes, tipo, nome)).getId(), nome: nome };
  }
  function anexo_(c, req) {
    var l = ler_(ABA.LANC, CAB_LANC).filter(function (x) { return x.id === limpa(req.id); })[0];
    if (!l) return { erro: 'Lançamento não encontrado.' };
    if (!podeVer_(c, l.curso)) return { erro: 'Este lançamento é de outro curso.' };
    if (!l.anexo_id) return { erro: 'Este lançamento não tem anexo.' };
    var blob = DriveApp.getFileById(l.anexo_id).getBlob();
    return { nome: l.anexo_nome, tipo: blob.getContentType(), dados: Utilities.base64Encode(blob.getBytes()) };
  }

  /* ---------- lançar e consultar ---------- */
  function lancar_(req) {
    var tipo = limpa(req.tipo), papel = limpa(req.papel), nome = limpa(req.nome), motivo = limpa(req.motivo);
    if (TIPOS.indexOf(tipo) < 0) return { erro: 'Tipo inválido.' };
    if (PAPEIS.indexOf(papel) < 0) return { erro: 'Diga se você é professor ou representante.' };
    if (nome.length < 3 || nome.length > 80) return { erro: 'Informe seu nome.' };
    if (motivo.length > 300) return { erro: 'Motivo longo demais (máximo 300 letras).' };
    var q = Number(req.quantidade);
    if (!(q >= 1 && q <= 40) || Math.floor(q) !== q) return { erro: 'A quantidade de aulas deve ser um número inteiro de 1 a 40.' };
    var data = limpa(req.data);
    if (!ehData_(data)) return { erro: 'Data inválida.' };
    if (data > hoje_()) return { erro: 'A data não pode ser futura.' };
    var email = limpa(req.email).toLowerCase(), envio = limpa(req.envio).slice(0, 60);     // a página antiga não mandava nenhum dos dois
    if (email && !Nucleo.emailOk(email)) return { erro: 'Confira o e-mail.' };
    if (diasEntre_(data, hoje_()) > 200) return { erro: 'Data antiga demais. Fale com a Gerência de Ensino.' };
    if (!limite_('geral', 60, 600) || !limite_('nome:' + nome.toLowerCase(), 10, 600) || (email && !limite_('email:' + email, 15, 3600))) return { erro: 'Muitos envios em pouco tempo. Aguarde alguns minutos.' };
    var cat = ler_(ABA.CAT, CAB_CAT), ref = limpa(req.ref_docente), turma = limpa(req.turma), disc = limpa(req.disciplina);
    var linha = cat.filter(function (c) { return c.ref === ref && c.turma === turma && c.disciplina === disc; })[0];
    if (!linha) return { erro: 'Docente, turma e disciplina não conferem com a lista da Gerência.' };
    var com = null;
    if (tipo === 'permuta') {
      var rc = limpa(req.ref_com);
      if (!rc || rc === ref) return { erro: 'Na permuta, escolha o outro docente.' };
      com = cat.filter(function (c) { return c.ref === rc; })[0];
      if (!com) return { erro: 'O outro docente não está na lista.' };
    }
    var r = travado_(function () {
      var todos = ler_(ABA.LANC, CAB_LANC), ja = envio && todos.filter(function (l) { return l.envio === envio; })[0];
      if (ja) return { ok: true, id: ja.id, curso: ja.curso, email: !!ja.email };      // a resposta se perdeu e a página mandou de novo
      var dup = todos.filter(function (l) {
        return l.ref_docente === ref && l.tipo === tipo && l.data === data && l.turma === turma && l.disciplina === disc &&
          Number(l.quantidade) === q && l.status !== 'recusado';
      })[0];
      if (dup) return { erro: 'Este lançamento já foi registrado.' };
      var id = 'r' + data.replace(/-/g, '') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
      var an = tipo === 'reposicao' ? guardarAnexo_(req.anexo, id) : { id: '', nome: '' };
      if (an.erro) return an;
      var novo = { id: id, criado_em: new Date().toISOString(), tipo: tipo, ref_docente: ref, docente: linha.docente,
        ref_com: com ? com.ref : '', com_docente: com ? com.docente : '', curso: linha.curso, turma: turma, turma_nome: linha.turma_nome || turma, disciplina: disc, data: data,
        quantidade: q, motivo: motivo, lancado_por: nome, papel: papel, status: 'pendente', anexo_id: an.id, anexo_nome: an.nome, email: email, envio: envio };
      acrescentar_(ABA.LANC, CAB_LANC, novo); return { novo: novo };
    }), novo = r.novo; if (!novo) return r;
    return { ok: true, id: novo.id, curso: novo.curso, email: avisar_(novo, 'Recebemos seu lançamento', ['Recebemos este lançamento:'], ['O coordenador do curso vai analisar. A resposta chega neste e-mail.', '', 'Código: ' + novo.id]) };
  }
  /** E-mail para quem lançou. Não leva o que a pessoa digitou nem quem ela é. */
  function avisar_(l, assunto, antes, depois) {
    if (!l.email) return false;
    var q = Number(l.quantidade), nome = NOME_TIPO[l.tipo], dados = nome.charAt(0).toUpperCase() + nome.slice(1) + ': ' + l.docente + (l.com_docente ? ' e ' + l.com_docente : '') + '\n' + l.disciplina + ', ' + (l.turma_nome || l.turma) + '\n' + l.data.split('-').reverse().join('/') + ', ' + q + (q === 1 ? ' aula' : ' aulas');
    return email_(l.email, assunto, ['Olá!', ''].concat(antes, '', dados, '', depois, 'Para acompanhar: ' + SITE + '#' + l.id), 'Reposição de aulas');
  }
  /** Quem lançou acompanha pelo código. Não mostra quem lançou, o motivo digitado nem o anexo. */
  function consultar_(req) {
    if (tentativas_('consulta') >= 60) return { erro: 'Muitas consultas com código errado. Aguarde 10 minutos.' };
    var id = limpa(req.codigo).toLowerCase(), l = id && ler_(ABA.LANC, CAB_LANC).filter(function (x) { return x.id === id; })[0];
    if (!l) { errou_('consulta', 600); return { erro: 'Não achei esse código. Confira no e-mail que você recebeu.' }; }
    return { id: l.id, tipo: l.tipo, docente: l.docente, com_docente: l.com_docente, curso: l.curso, turma: l.turma_nome || l.turma, disciplina: l.disciplina,
      data: l.data, quantidade: Number(l.quantidade), status: l.status, motivo: l.motivo_decisao, decidido_em: l.decidido_em };
  }

  /* ---------- área única ---------- */
  function podeVer_(c, curso) { return c.geral || c.cursos.indexOf(Nucleo.cursoId(curso)) >= 0; }
  function publico_(l) {
    var o = {};
    CAB_LANC.forEach(function (c) { o[c] = l[c]; });
    o.quantidade = Number(l.quantidade);
    o.tem_anexo = !!l.anexo_id;
    o.curso_id = Nucleo.cursoId(l.curso);
    delete o.anexo_id; delete o.email; delete o.envio;
    return o;
  }
  /** Todos os pendentes (do mais antigo ao mais novo), os 300 decididos mais recentes e os saldos, só dos cursos da pessoa. */
  function painel(c) {
    var meus = ler_(ABA.LANC, CAB_LANC).filter(function (l) { return podeVer_(c, l.curso); }), nomes = {};
    var dec = meus.filter(function (l) { return l.status !== 'pendente'; }).sort(function (a, b) { return a.decidido_em < b.decidido_em ? 1 : a.decidido_em > b.decidido_em ? -1 : b.__l - a.__l; });
    ler_(ABA.CAT, CAB_CAT).forEach(function (x) { nomes[Nucleo.cursoId(x.curso)] = cursoCurto_(x.curso); });
    return { cursos: Object.keys(nomes).map(function (id) { return { id: id, nome: nomes[id] }; }), saldos: saldos_(c),
      lancamentos: meus.filter(function (l) { return l.status === 'pendente'; }).concat(dec.slice(0, 300)).map(publico_) };
  }
  /** Pendentes por curso, só números, para o e-mail da manhã. */
  function contagem() {
    var r = {};
    ler_(ABA.LANC, CAB_LANC).forEach(function (l) { if (l.status === 'pendente') { var k = Nucleo.cursoId(l.curso); r[k] = (r[k] || 0) + 1; } });
    return r;
  }
  /** Na planilha, indeferido é "recusado". */
  function decidir_(c, req) {
    var decisao = limpa(req.decisao), motivo = limpa(req.motivo);
    if (decisao !== 'deferido' && decisao !== 'recusado') return { erro: 'Decisão inválida.' };
    if (decisao === 'recusado' && motivo.length < 3) return { erro: 'Explique o motivo.' };
    var l, erro = travado_(function () {
      l = ler_(ABA.LANC, CAB_LANC).filter(function (x) { return x.id === limpa(req.id); })[0];
      if (!l) return { erro: 'Lançamento não encontrado.' };
      if (!podeVer_(c, l.curso)) return { erro: 'Este lançamento é de outro curso.' };
      if (l.status !== 'pendente') return { erro: 'Este lançamento já foi decidido por ' + l.decidido_por + '.', mudou: true };
      atualizar_(ABA.LANC, CAB_LANC, l.__l, { status: decisao, decidido_por: c.geral ? c.nome + ' (Gerência de Ensino)' : c.nome, decidido_em: new Date().toISOString(), motivo_decisao: motivo });
    }); if (erro) return erro;
    avisar_(l, 'Seu lançamento foi ' + (decisao === 'deferido' ? 'deferido' : 'indeferido'), ['Este lançamento foi ' + (decisao === 'deferido' ? 'deferido.' : 'indeferido.')], motivo ? ['Motivo: ' + motivo, ''] : []);
    return { ok: true };
  }

  /* ---------- IF Conecta ---------- */
  function buscarDeferidos_() {
    return { lancamentos: ler_(ABA.LANC, CAB_LANC).filter(function (l) { return l.status === 'deferido' && l.importado === ''; }).map(publico_) };
  }
  function marcarImportados_(req) {
    var ids = Array.isArray(req.ids) ? req.ids : [], n = 0;
    travado_(function () {
      ler_(ABA.LANC, CAB_LANC).forEach(function (l) {
        if (ids.indexOf(l.id) >= 0 && l.status === 'deferido' && l.importado === '') { atualizar_(ABA.LANC, CAB_LANC, l.__l, { importado: hoje_() }); n++; }
      });
    });
    return { ok: true, marcados: n };
  }

  /* ---------- ações ---------- */
  function doGestor_(f) { return function (r) { return ehGestor_(r.token) ? f(r) : SAIR; }; }
  /** A caixa de coordenadores do IF Conecta só avisa onde o cadastro fica agora. */
  function cadastroMudou_() { return { erro: 'Os acessos dos coordenadores agora são criados em https://gerengurupi.github.io/monitoria-atendimento/gestor.html (aba Acessos).' }; }
  /** Nomes que o IF Conecta usa (com senha própria): não mudar. Quem precisa da trava pede aqui dentro. */
  var ACOES = {
    catalogo: catalogo_, lancar: lancar_, consultarLancamento: consultar_,
    anexo: function (r) { return anexo_(quem_(r.token), r); }, decidirLancamento: function (r) { return decidir_(quem_(r.token), r); },
    criar_senha_gestor: function (r) { return criarSenhaGestor_(r.senha); }, login_gestor: function (r) { return loginGestor_(r.senha); },
    publicar_catalogo: doGestor_(publicarCatalogo_), publicar_saldos: doGestor_(publicarSaldos_), buscar_deferidos: doGestor_(buscarDeferidos_), marcar_importados: doGestor_(marcarImportados_),
    coord_salvar: doGestor_(cadastroMudou_), coord_remover: doGestor_(cadastroMudou_), coord_listar: doGestor_(function () { return { coordenadores: [], cursos: [] }; })
  };
  return { ACOES: ACOES, painel: painel, contagem: contagem,
    preparar: function () { aba_(ABA.LANC, CAB_LANC); aba_(ABA.CAT, CAB_CAT); aba_(ABA.SALDO, CAB_SALDO); pastaAnexos_(); if (!props_().getProperty(SENHA)) abrirSenha_(); },
    esquecerSenha: function () { props_().deleteProperty(SENHA); abrirSenha_(); } };
})();
