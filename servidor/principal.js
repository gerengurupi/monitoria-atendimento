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
