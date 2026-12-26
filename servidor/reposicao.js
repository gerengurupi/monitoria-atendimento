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
