// Testes das regras e do servidor num Google simulado. Uso: node testes/teste.js
const fs = require('fs'), path = require('path'), N = require('../nucleo.js'), M = require('./gas_mock.js');
let n = 0, ruins = 0; const ok = (nome, v, x) => { n++; if (!v) { ruins++; console.log('FALHOU', nome, x === undefined ? '' : JSON.stringify(x)); } };
const igual = (nome, a, b) => ok(nome, JSON.stringify(a) === JSON.stringify(b), a);
const T = 'administracao|1º ano', T2 = 'teatro|3º ano';
const base = (x) => Object.assign({ tipo: 'Professor', nome: 'Ana Lima', email: 'ana@ifto.edu.br', disciplina: 'Física', sala: 'Sala 04', turmas: [T], sessoes: [{ dia: 0, ini: '13:30', fim: '15:00' }], obs: '' }, x);

/* ---- regras ---- */
igual('blocos junta seguidos', N.blocos(['0|13:30', '0|14:00', '0|15:00', '2|17:30']), [{ dia: 0, ini: '13:30', fim: '14:30' }, { dia: 0, ini: '15:00', fim: '15:30' }, { dia: 2, ini: '17:30', fim: '18:00' }]);
igual('células desfaz blocos', N.celulas([{ dia: 0, ini: '13:30', fim: '14:30' }]), ['0|13:30', '0|14:00']);
igual('pedido bom', N.validar(base(), N.CFG_PADRAO).erros, []);
ok('sem horário', N.validar(base({ sessoes: [] }), N.CFG_PADRAO).erros.length);
ok('fora da faixa', N.validar(base({ sessoes: [{ dia: 0, ini: '08:00', fim: '09:00' }] }), N.CFG_PADRAO).erros.length);
ok('fim antes do início', N.validar(base({ sessoes: [{ dia: 0, ini: '15:00', fim: '14:00' }] }), N.CFG_PADRAO).erros.length);
ok('dia inválido', N.validar(base({ sessoes: [{ dia: 6, ini: '14:00', fim: '15:00' }] }), N.CFG_PADRAO).erros.length);
ok('turma inexistente', N.validar(base({ turmas: ['x|9'] }), N.CFG_PADRAO).erros.length);
ok('e-mail ruim', N.validar(base({ email: 'ana' }), N.CFG_PADRAO).erros.length);
ok('monitor precisa do responsável', N.validar(base({ tipo: 'Monitor' }), N.CFG_PADRAO).erros.length);
ok('lixo não quebra', N.validar(null, N.CFG_PADRAO).erros.length && N.validar({ turmas: 'a', sessoes: [null] }, N.CFG_PADRAO).erros.length);
igual('sobrepostos se juntam', N.validar(base({ sessoes: [{ dia: 0, ini: '13:30', fim: '15:00' }, { dia: 0, ini: '14:00', fim: '15:30' }] }), N.CFG_PADRAO).dados.sessoes, [{ dia: 0, ini: '13:30', fim: '15:30' }]);
const outro = base({ nome: 'Bia', disciplina: 'Química', sala: 'sala 4', sessoes: [{ dia: 0, ini: '14:30', fim: '16:00' }] });
ok('conflito de sala (04 = 4)', N.conflitos(base(), [outro]).length === 1);
ok('encostados não conflitam', !N.conflitos(base(), [Object.assign({}, outro, { sessoes: [{ dia: 0, ini: '15:00', fim: '16:00' }] })]).length);
ok('mesma pessoa em dois lugares', /Ana/.test(N.conflitos(base(), [base({ sala: 'Lab 2', disciplina: 'Matemática' })])[0]));
ok('semestre ruim', N.validarCfg(Object.assign({}, N.CFG_PADRAO, { semestre: '2027' })).erros.length);
ok('faixa ruim', N.validarCfg(Object.assign({}, N.CFG_PADRAO, { inicio: '18:00', fim: '13:30' })).erros.length);
igual('turmas por extenso', [[T], ['administracao|1º ano', 'administracao|2º ano', 'edificacoes|1º ano', 'edificacoes|2º ano'], N.turmas(N.CFG_PADRAO).filter(x => x.serie === '3º ano').map(x => x.id), N.turmas(N.CFG_PADRAO).map(x => x.id), ['teatro|1º ano', 'teatro|2º ano', 'teatro|3º ano', T]].map(x => N.textoTurmas(x, N.CFG_PADRAO)), ['1º ano de Administração', '1º e 2º ano de Administração e Edificações', '3º ano, todos os cursos', 'Todas as turmas', '1º ano de Administração; Teatro']);
igual('curso novo casa com o da reposição', N.validarCfg(Object.assign({}, N.CFG_PADRAO, { cursos: ['Técnico em Informática Integrado ao Ensino Médio', 'Bacharelado em Engenharia Civil', 'Licenciatura em Teatro', 'Teatro'].map(nome => ({ nome, series: ['1º ano'] })) })).dados.cursos.map(c => c.id), ['informatica', 'engenharia-civil', 'licenciatura-em-teatro', 'teatro']);
igual('config padrão é válida', N.validarCfg(N.CFG_PADRAO).erros, []);
igual('manhã cabe', N.validarCfg(Object.assign({}, N.CFG_PADRAO, { inicio: '07:30', fim: '22:00' })).erros, []);

/* ---- servidor ---- */
const amb = M.criarAmbiente(), src = require('../servidor/montar.js'), tmp = path.join(require('os').tmpdir(), 'mon_codigo.gs'); fs.writeFileSync(tmp, src);
const G = M.carregar(tmp, amb), api = (a, d) => amb.api(G, a, d), pub = () => JSON.parse(G.doGet({ parameter: { acao: 'publico' } }).conteudo);
const K = c => c.repeat(64); let e = 0; const envia = (d, id) => api('enviar', { envio: id || 'envio-' + (++e) + '-abcdefgh', dados: d });
ok('público vazio antes de tudo', pub().horarios.length === 0);
ok('estado inicial', api('estado').iniciada === false);
const cod = amb.props.CODIGO; ok('código errado', api('primeiroAcesso', { codigo: 'X', login: 'gerente', nome: 'Gerente', chave: K('a') }).erro);
const ger = api('primeiroAcesso', { codigo: cod, login: 'gerente', nome: 'Gerente', chave: K('a') }).token; ok('gerente criado', ger);
ok('não cria segundo gerente', api('primeiroAcesso', { codigo: cod, login: 'g2', nome: 'x', chave: K('a') }).erro);
ok('coordenador criado', api('acessoSalvar', { token: ger, novo: true, conta: { login: 'coord', nome: 'Carla', cursos: ['administracao'] }, chave: K('b') }).contas.length === 2);
let co = api('entrar', { login: 'coord', chave: K('b') }); ok('senha provisória avisada', co.conta.provisoria === true);
ok('provisória não abre o painel', api('painel', { token: co.token }).erro);
co = api('trocarSenha', { token: co.token, atual: K('b'), chave: K('c') }).token; ok('painel abre depois da troca', api('painel', { token: co }).itens);
ok('senha igual à provisória é recusada', (() => { const t = api('trocarSenha', { token: co, atual: K('c'), chave: K('c') }); return t.erro; })());
['acessos', 'acessoSalvar', 'acessoExcluir', 'configurar'].forEach(a => ok('coordenador não faz ' + a, api(a, { token: co, conta: {}, login: 'gerente', cfg: N.CFG_PADRAO }).erro));
['painel', 'decidir', 'publicar', 'retirar', 'configurar', 'acessos'].forEach(a => ok('sem senha não faz ' + a, api(a, {}).sair));

const r1 = envia(base(), 'mesmo-envio-123'), r2 = envia(base(), 'mesmo-envio-123'); ok('recebe código', /^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(r1.codigo), r1);
ok('reenvio não duplica', r1.codigo === r2.codigo && api('painel', { token: ger }).itens.length === 1);
ok('e-mail com o código', amb.correio.enviados.length === 1 && amb.correio.enviados[0].body.includes(r1.codigo));
ok('pendente não é público', pub().horarios.length === 0);
ok('publicar sem deferir é barrado', api('publicar', { token: ger, itens: [{ codigo: r1.codigo, versao: 1 }] }).erro);
ok('devolver exige recado', api('decidir', { token: co, codigo: r1.codigo, versao: 1, decisao: 'Devolvido' }).erro);
ok('devolve', api('decidir', { token: co, codigo: r1.codigo, versao: 1, decisao: 'Devolvido', recado: 'SEGREDO: ver sala' }).itens);
let q = api('consultar', { codigo: r1.codigo.toLowerCase().replace('-', ' ') }); ok('professor vê o recado', q.situacao === 'Devolvido' && /ver sala/.test(q.recado) && q.dados.email === 'ana@ifto.edu.br', q);
igual('horário volta como texto', q.dados.sessoes, [{ dia: 0, ini: '13:30', fim: '15:00' }]);
ok('corrige', api('corrigir', { codigo: r1.codigo, versao: q.versao, dados: base({ sala: 'Lab 1' }) }).situacao === 'Em análise');
ok('decisão sobre versão velha é recusada', /mudou/.test(api('decidir', { token: co, codigo: r1.codigo, versao: q.versao, decisao: 'Deferido' }).erro));
let v = api('consultar', { codigo: r1.codigo }).versao; ok('defere', api('decidir', { token: co, codigo: r1.codigo, versao: v, decisao: 'Deferido' }).itens[0].por === 'Carla');
ok('deferido ainda não é público', pub().horarios.length === 0);
v = api('consultar', { codigo: r1.codigo }).versao; ok('publica', api('publicar', { token: co, itens: [{ codigo: r1.codigo, versao: v }] }).itens);
ok('público vê', pub().horarios.length === 1 && pub().horarios[0].sala === 'Lab 1');
const txt = JSON.stringify(pub()); ok('público sem dados internos', !/ana@|SEGREDO|Carla/.test(txt) && !txt.includes(r1.codigo), txt);
v = api('consultar', { codigo: r1.codigo }).versao; api('corrigir', { codigo: r1.codigo, versao: v, dados: base({ sala: 'Sala 9' }) }); ok('alteração mantém o antigo no ar', pub().horarios[0].sala === 'Lab 1');
v = api('consultar', { codigo: r1.codigo }).versao; api('decidir', { token: ger, codigo: r1.codigo, versao: v, decisao: 'Indeferido', recado: 'não' }); ok('indeferir alteração mantém o antigo', pub().horarios[0].sala === 'Lab 1');
api('encerrar', { codigo: r1.codigo }); ok('pedido de encerrar não tira do ar sozinho', pub().horarios.length === 1);
v = api('consultar', { codigo: r1.codigo }).versao; api('decidir', { token: ger, codigo: r1.codigo, versao: v, decisao: 'Deferido' }); v = api('consultar', { codigo: r1.codigo }).versao; api('publicar', { token: ger, itens: [{ codigo: r1.codigo, versao: v }] });
ok('encerrado sai do ar', pub().horarios.length === 0 && api('consultar', { codigo: r1.codigo }).situacao === 'Retirado');
const r3 = envia(base({ nome: '=Bia', tipo: 'Monitor', responsavel: 'Ana', email: 'bia@x.com', turmas: [T, T2] })); ok('nome com = não vira fórmula', api('consultar', { codigo: r3.codigo }).dados.nome === '=Bia');
ok('cancela o que nunca foi publicado', api('encerrar', { codigo: r3.codigo }).situacao === 'Cancelado'); ok('cancelado não é deferido', api('decidir', { token: ger, codigo: r3.codigo, versao: 2, decisao: 'Deferido' }).erro);
const r4 = envia(base({ nome: 'Bia', email: 'bia@x.com' })); api('decidir', { token: ger, codigo: r4.codigo, versao: 1, decisao: 'Deferido' }); api('publicar', { token: ger, itens: [{ codigo: r4.codigo, versao: 2 }] }); ok('segundo no ar', pub().horarios.length === 1);
const r5 = envia(base({ nome: 'Caio', email: 'caio@x.com' })); ok('lote com um inválido não publica nada', api('publicar', { token: ger, itens: [{ codigo: r5.codigo, versao: 1 }] }).erro && pub().horarios.length === 1);
api('retirar', { token: co, codigo: r4.codigo }); ok('retirar tira do ar', pub().horarios.length === 0);
api('decidir', { token: ger, codigo: r5.codigo, versao: 1, decisao: 'Deferido' }); api('publicar', { token: ger, itens: [{ codigo: r5.codigo, versao: 2 }] });
for (let i = 0; i < 6; i++) envia(base({ email: 'muito@x.com' })); ok('limite por e-mail', envia(base({ email: 'muito@x.com' })).erro);
ok('servidor valida de novo', envia(base({ sessoes: [] })).erro); ok('dados ausentes', api('enviar', {}).erro);
api('configurar', { token: ger, cfg: Object.assign({}, N.CFG_PADRAO, { recebendo: false }) }); ok('fechado não recebe', envia(base({ email: 'z@x.com' })).erro); ok('público sabe que fechou', pub().cfg.recebendo === false);
ok('fechado ainda corrige', !api('corrigir', { codigo: r5.codigo, versao: 3, dados: base({ email: 'caio@x.com' }) }).erro);
ok('troca de semestre', !api('configurar', { token: ger, cfg: Object.assign({}, N.CFG_PADRAO, { semestre: '2027/2' }) }).erro && pub().horarios.length === 0 && pub().cfg.semestre === '2027/2');
ok('código antigo serve de modelo', api('consultar', { codigo: r5.codigo }).antigo === true); ok('código antigo não corrige', api('corrigir', { codigo: r5.codigo, versao: 4, dados: base() }).erro);
ok('painel só do semestre', api('painel', { token: ger }).itens.length === 0);
ok('código inexistente', api('consultar', { codigo: 'AAAAA-AAAAA' }).erro); ok('ação herdada não existe', api('constructor').erro);
ok('exclui coordenador e derruba sessão', !api('acessoExcluir', { token: ger, login: 'coord' }).erro && api('painel', { token: co }).sair); ok('gerente não se exclui', api('acessoExcluir', { token: ger, login: 'gerente' }).erro);
for (let i = 0; i < 8; i++) api('entrar', { login: 'gerente', chave: K('f') }); ok('trava após erros', /15 minutos/.test(api('entrar', { login: 'gerente', chave: K('a') }).erro));
amb.correio.cota = 0; { const s = envia(base({ email: 'semcota@x.com' })); ok('sem cota de e-mail ainda recebe, e avisa', s.codigo && s.email === false && r1.email === true); }
amb.correio.cota = 100;

/* ---- cada coordenador no seu curso ---- */
{
  const amb = M.criarAmbiente(), G = M.carregar(tmp, amb), api = (a, d) => amb.api(G, a, d); let k = 0;
  const envia = d => api('enviar', { envio: 'curso-' + (++k) + '-abcdefgh', dados: base(Object.assign({ email: 'p' + k + '@x.com' }, d)) }).codigo, vers = c => api('consultar', { codigo: c }).versao;
  api('estado'); const ger = api('primeiroAcesso', { codigo: amb.props.CODIGO, login: 'gerente', nome: 'Gerente', chave: K('a') }).token;
  const cria = (login, cursos, email) => { const r = api('acessoSalvar', { token: ger, novo: true, conta: { login, nome: 'Pessoa ' + login, cursos, email }, chave: K('b') }); return r.erro ? r : api('trocarSenha', { token: api('entrar', { login, chave: K('b') }).token, atual: K('b'), chave: K('c') }).token; };
  ok('acesso sem curso é recusado', /curso/.test(cria('x01', []).erro)); ok('curso inválido é recusado', cria('x02', ['Não é curso!']).erro); ok('e-mail inválido é recusado', /e-mail/.test(cria('x03', ['teatro'], 'abc').erro));
  const adm = cria('adm', ['administracao'], 'adm@x.com'), tea = cria('tea', ['teatro', 'licenciatura-em-teatro'], 'Tea@X.com'), civ = cria('civ', ['engenharia-civil']);
  igual('conta que a tela recebe', api('painel', { token: adm }).conta, { login: 'adm', nome: 'Pessoa adm', geral: false, email: 'adm@x.com', cursos: ['administracao'], provisoria: false }); ok('sem sessão', api('painel', { token: 'x' }).sair);
  { const p = api('acessoSalvar', { token: ger, novo: true, conta: { login: 'prov', nome: 'Pro', cursos: ['teatro'] }, chave: K('b') }), t = api('entrar', { login: 'prov', chave: K('b') }).token; ok('provisória não abre o painel nem decide lançamento', p.contas && api('painel', { token: t }).erro && api('decidirLancamento', { token: t, id: 'x', decisao: 'deferido' }).erro); api('acessoExcluir', { token: ger, login: 'prov' }); ok('excluído perde a sessão', api('painel', { token: t }).sair && api('anexo', { token: t, id: 'x' }).sair); }
  const soAdm = envia({ turmas: [T], sala: 'Sala 1', nome: 'Una' }), dois = envia({ turmas: [T, T2], sala: 'Sala 1', nome: 'Dois' }), vê = t => api('painel', { token: t }).itens.map(o => o.codigo);
  igual('cada um vê o seu curso', [vê(adm), vê(tea), vê(civ), vê(ger)], [[soAdm, dois], [dois], [], [soAdm, dois]]);
  ok('conflito com pedido de outro curso aparece', /Sala 1 também é usada por Una/.test(api('painel', { token: tea }).itens[0].conflitos.join())); ok('gerente vê os dois conflitos', api('painel', { token: ger }).itens.every(o => o.conflitos.length === 1));
  ok('não decide o de outro curso', /outro curso/.test(api('decidir', { token: tea, codigo: soAdm, versao: 1, decisao: 'Deferido' }).erro)); ok('nem quem não tem curso aqui', /outro curso/.test(api('decidir', { token: civ, codigo: dois, versao: 1, decisao: 'Deferido' }).erro));
  ok('um dos coordenadores basta', api('decidir', { token: tea, codigo: dois, versao: 1, decisao: 'Deferido' }).itens[0].por === 'Pessoa tea'); ok('o segundo é avisado', /mudou/.test(api('decidir', { token: adm, codigo: dois, versao: 1, decisao: 'Indeferido', recado: 'x' }).erro));
  api('decidir', { token: adm, codigo: soAdm, versao: 1, decisao: 'Deferido' }); ok('não publica o de outro curso', /outro curso/.test(api('publicar', { token: tea, itens: [{ codigo: dois, versao: 2 }, { codigo: soAdm, versao: 2 }] }).erro) && vers(dois) === 2);
  ok('publica o seu', !api('publicar', { token: tea, itens: [{ codigo: dois, versao: 2 }] }).erro); api('publicar', { token: adm, itens: [{ codigo: soAdm, versao: 2 }] }); ok('não tira do ar o de outro curso', /outro curso/.test(api('retirar', { token: tea, codigo: soAdm }).erro));
  api('corrigir', { codigo: dois, versao: vers(dois), dados: base({ email: 'p2@x.com', nome: 'Dois', turmas: [T2] }) }); ok('mudança que tira o curso ainda aparece para ele', vê(adm).includes(dois));
  // conta e edição
  ok('troca o próprio e-mail', api('minhaConta', { token: civ, email: ' Civ@X.com ' }).conta.email === 'civ@x.com' && api('minhaConta', { token: civ, email: 'ruim' }).erro); ok('gerente põe e-mail', api('minhaConta', { token: ger, email: 'ger@x.com' }).conta.geral);
  ok('editar mantém a senha', api('acessoSalvar', { token: ger, conta: { login: 'civ', nome: 'Civ Novo', email: 'civ@x.com', cursos: ['engenharia-civil', 'edificacoes'] } }).contas.find(c => c.login === 'civ').cursos.length === 2 && api('painel', { token: civ }).conta.nome === 'Civ Novo');
  // e-mail da manhã: 04/01/2027 é segunda, 02/01/2027 é sábado
  const seg = new Date('2027-01-04T10:00:00Z'), sab = new Date('2027-01-02T10:00:00Z'), cx = amb.correio.enviados; cx.length = 0;
  G.autorizar();
  { const gt = api('criar_senha_gestor', { senha: 'senha-ifc-1' }).token, C = [['da', 'Técnico em Administração Integrado ao Ensino Médio'], ['dc', 'Bacharelado em Engenharia Civil']]; api('publicar_catalogo', { token: gt, linhas: C.map(x => ({ ref: x[0], docente: 'Docente ' + x[0], curso: x[1], turma: 'T' + x[0], disciplina: 'D' })) });
    const ontem = new Date(Date.now() - 86400000).toISOString().slice(0, 10), rs = [['da', 1], ['da', 2], ['da', 3], ['dc', 1]].map(x => api('lancar', { tipo: 'falta', ref_docente: x[0], turma: 'T' + x[0], disciplina: 'D', data: ontem, quantidade: x[1], nome: 'Pessoa ' + x.join(''), papel: 'professor' })); ok('quatro lançamentos para o aviso', rs.every(r => r.ok), rs); }
  cx.length = 0;
  G.avisoDiario(sab); ok('sábado não manda', cx.length === 0); G.avisoDiario(seg); const de = p => cx.filter(m => m.to === p).map(m => m.body).join('|');
  igual('um e-mail para cada um', cx.map(m => m.to).sort(), ['adm@x.com', 'civ@x.com', 'ger@x.com', 'tea@x.com']);
  ok('totais dos dois sites', /3 lançamentos para analisar/.test(de('adm@x.com')) && /1 horário para analisar/.test(de('adm@x.com')) && /gestor\.html/.test(de('adm@x.com')), de('adm@x.com')); ok('teatro só tem monitoria', !/Reposição/.test(de('tea@x.com')) && /1 horário/.test(de('tea@x.com'))); ok('gerente recebe tudo', /4 lançamentos/.test(de('ger@x.com')));
  cx.length = 0; const inteira = amb.ss.getSheetByName; amb.ss.getSheetByName = function (x) { if (x === 'Lancamentos') throw new Error('defeito'); return inteira.call(this, x); }; G.avisoDiario(seg); amb.ss.getSheetByName = inteira; igual('defeito na reposição não impede', cx.map(m => m.to).sort(), ['adm@x.com', 'ger@x.com', 'tea@x.com']);
  api('decidir', { token: ger, codigo: dois, versao: vers(dois), decisao: 'Deferido' }); cx.length = 0; G.avisoDiario(seg); ok('deferido lembra de publicar', /1 horário para publicar/.test(de('tea@x.com')), de('tea@x.com')); api('publicar', { token: ger, itens: [{ codigo: dois, versao: vers(dois) }] }); cx.length = 0; G.avisoDiario(seg); ok('sem pendência não manda', !cx.some(m => m.to === 'tea@x.com') && cx.length === 3);
  G.autorizar(); G.autorizar(); ok('um acionador só, às 7h', amb.acionadores.length === 1 && amb.acionadores[0].hora === 7);
}
G.esqueciSenha(); ok('esqueci a senha gera código', amb.props.CODIGO && api('estado').iniciada === false && api('painel', { token: ger }).sair);
console.log(`${n - ruins} de ${n} testes passaram`); process.exit(ruins ? 1 : 0);
