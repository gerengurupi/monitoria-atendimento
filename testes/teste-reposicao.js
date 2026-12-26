// Teste de ponta a ponta da parte da reposição de aulas (servidor/reposicao.js) num Google simulado. Tudo passa pela API, como o site faz.
// Dados 100% fictícios. Uso: node testes/teste-reposicao.js
const path = require('path'), assert = require('assert');
const { criarAmbiente, carregar } = require('./gas_mock.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const amb = criarAmbiente(), arquivos = amb.arquivos;
const crypto = require('crypto'), tmp = path.join(require('os').tmpdir(), 'mon_rep_' + process.pid + '.gs'); require('fs').writeFileSync(tmp, require('../servidor/montar.js'));
const G = carregar(tmp, amb), api = (acao, d) => amb.api(G, acao, d);
// acessos de verdade: um login só para a monitoria e a reposição
const K = c => crypto.createHash('sha256').update(c).digest('hex'); api('estado');
const gg = api('primeiroAcesso', { codigo: amb.props.CODIGO, login: 'gerente', nome: 'Gil Gerente', chave: K('g') }).token;
const conta = (login, nome, cursos) => { const r = api('acessoSalvar', { token: gg, novo: true, conta: { login, nome, cursos }, chave: K('p') }); assert.ok(!r.erro, r.erro); return api('trocarSenha', { token: api('entrar', { login, chave: K('p') }).token, atual: K('p'), chave: K('n') }).token; };
const rep = token => { const r = api('painel', { token }); return r.reposicao || r; };
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const dia = k => new Date(Date.parse(hoje + 'T12:00:00Z') + k * 86400000).toISOString().slice(0, 10);

// ---- instalação
ok(G.doGet().conteudo.includes('no ar'), 'doGet');
ok(JSON.parse(G.doPost({ postData: { contents: 'lixo' } }).conteudo).erro, 'json inválido');
ok(api('ninguem').erro, 'ação desconhecida');
ok(api('publicar_catalogo', { linhas: [] }).sair, 'publicar exige sessão');
ok(api('login_gestor', { senha: 'x' }).criar, 'sem senha ainda');
ok(/Senha nova para o IF Conecta/.test(api('criar_senha_gestor', { senha: 'senha-de-estranho' }).erro), 'antes do autorizar ninguém cria a senha'); G.autorizar(); amb.agora.t += 1;
ok(api('criar_senha_gestor', { senha: 'curta' }).erro, 'senha fraca');
const gt = api('criar_senha_gestor', { senha: 'senha-do-gestor' }).token;
ok(gt, 'gestor criado');
ok(api('criar_senha_gestor', { senha: 'outra-senha-1' }).erro, 'não recria a senha');
ok(api('login_gestor', { senha: 'errada123' }).erro, 'senha errada');
ok(api('login_gestor', { senha: 'senha-do-gestor' }).token, 'login gestor');

// ---- catálogo
const L = (ref, docente, curso, turma, disciplina) => ({ ref, docente, curso, turma, disciplina, turma_nome: turma === '1A' ? '1º Ano Agropecuária' : '' });
const CAT = [L('dA', 'Ana Souza', 'Agropecuária', '1A', 'Física I'), L('dA', 'Ana Souza', 'Edificações', '2B', 'Física II'),
  L('dB', 'Bruno Alves', 'Agropecuária', '1A', 'Matemática I'), L('dC', 'Carla Dias', 'Edificações', '2B', 'Química II')];
ok(api('publicar_catalogo', { token: gt, linhas: [L('', 'x', 'y', 'z', 'w')] }).erro, 'linha incompleta');
eq(api('publicar_catalogo', { token: gt, linhas: CAT }).linhas, 4, 'publicou 4');
const cat = api('catalogo');
eq(cat.docentes.length, 3, 'três docentes'); ok(!/"(token|saldo|status)"/.test(JSON.stringify(cat)), 'catálogo só com a lista');
eq(cat.docentes[0].cursos, ['Agropecuária', 'Edificações'], 'cursos de Ana');
ok(!JSON.stringify(cat).includes('@'), 'catálogo público sem e-mail');

ok(cat.docentes[0].turmas.some(x => x.nome === '1º Ano Agropecuária') && cat.docentes[0].turmas.some(x => x.nome === '2B'), 'nome amigável da turma, com o código como reserva');

// ---- quem entra pela área única
const ca = conta('agro', 'Coord Agro', ['agropecuaria']), ce = conta('edif', 'Coord Edif', ['edificacoes']), N = require('../nucleo.js');
eq([N.cursoId('Técnico em Teatro Integrado ao Ensino Médio'), N.cursoId('Licenciatura em Teatro'), N.cursoId('Bacharelado em Engenharia Civil'), N.cursoId('Curso Superior de Tecnologia em Produção de Grãos'), N.cursoId('Pós Graduação Lato Sensu em Linguagens ')],
  ['teatro', 'licenciatura-em-teatro', 'engenharia-civil', 'producao-de-graos', 'pos-graduacao-lato-sensu-em-linguagens'], 'curso em forma curta');
ok(api('painel', { token: 'lixo' }).sair && api('painel', {}).sair && api('anexo', {}).sair && api('decidirLancamento', {}).sair, 'sem sessão não abre nada');
eq(rep(ca).cursos.map(c => c.id), ['agropecuaria', 'edificacoes'], 'cursos do catálogo');
ok(api('painel', { token: ca }).itens && api('painel', { token: gt }).sair, 'um pedido traz as duas partes; a senha do IF Conecta não abre a área');
ok(api('buscar_deferidos', { token: ca }).sair && api('buscar_deferidos', { token: gg }).sair, 'só a senha do gestor (IF Conecta) busca deferidos');
ok(/gestor\.html/.test(api('coord_salvar', { token: gt, email: 'a@b.c', nome: 'Zé', cursos: ['Agropecuária'], senha: 'senhaboa1' }).erro), 'cadastro antigo aponta para a área única');
eq(api('coord_listar', { token: gt }).coordenadores, [], 'lista antiga vazia');
ok(['login', 'fila', 'todos', 'saldos', 'contagem', 'quemSou'].every(a => /desconhecido/.test(api(a, { token: gt }).erro)), 'ações da versão antiga saíram');
const pend = t => rep(t).lancamentos.filter(l => l.status === 'pendente'), dec = t => rep(t).lancamentos.filter(l => l.status !== 'pendente');

// ---- lançar (sem senha)
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHgHgmQAAAABJRU5ErkJggg==';
const base = { anexo: { nome: 'lista.png', tipo: 'image/png', dados: PNG }, tipo: 'reposicao', ref_docente: 'dA', turma: '1A', disciplina: 'Física I', data: dia(-2), quantidade: 2, motivo: 'Reposição do atestado', nome: 'Rita Representante', papel: 'representante' };
ok(api('lancar', Object.assign({}, base, { tipo: 'sorteio' })).erro, 'tipo inválido');
ok(api('lancar', Object.assign({}, base, { papel: 'aluno' })).erro, 'papel inválido');
ok(api('lancar', Object.assign({}, base, { nome: 'Ri' })).erro, 'nome curto');
ok(api('lancar', Object.assign({}, base, { quantidade: 0 })).erro, 'quantidade 0');
ok(api('lancar', Object.assign({}, base, { quantidade: 41 })).erro, 'quantidade 41');
ok(api('lancar', Object.assign({}, base, { quantidade: 1.5 })).erro, 'quantidade fracionada');
ok(api('lancar', Object.assign({}, base, { data: dia(1) })).erro, 'data futura');
ok(api('lancar', Object.assign({}, base, { data: '2026-02-30' })).erro, 'data impossível');
ok(api('lancar', Object.assign({}, base, { data: dia(-300) })).erro, 'data antiga');
ok(api('lancar', Object.assign({}, base, { turma: '9Z' })).erro, 'turma que o docente não tem');
ok(api('lancar', Object.assign({}, base, { ref_docente: 'dX' })).erro, 'docente inexistente');
ok(api('lancar', Object.assign({}, base, { tipo: 'permuta' })).erro, 'permuta sem colega');
ok(api('lancar', Object.assign({}, base, { tipo: 'permuta', ref_com: 'dA' })).erro, 'permuta consigo mesmo');
ok(api('lancar', Object.assign({}, base, { tipo: 'permuta', ref_com: 'dX' })).erro, 'colega inexistente');
ok(api('lancar', Object.assign({}, base, { anexo: null, nome: 'Bia Anexos' })).erro, 'reposição sem anexo');
ok(api('lancar', Object.assign({}, base, { anexo: { tipo: 'application/x-msdownload', dados: PNG }, nome: 'Bia Anexos' })).erro, 'tipo de anexo inválido');
ok(api('lancar', Object.assign({}, base, { anexo: { tipo: 'image/png', dados: 'A'.repeat(6000001) }, nome: 'Bia Anexos' })).erro, 'anexo grande demais');
ok(api('lancar', Object.assign({}, base, { anexo: { tipo: 'image/png', dados: '!!!' }, nome: 'Bia Anexos' })).erro, 'anexo corrompido');
eq(Object.keys(arquivos).length, 0, 'anexo recusado não grava arquivo');
const r1 = api('lancar', base);
ok(r1.ok && r1.id && r1.curso === 'Agropecuária', 'lançou; o curso vem do catálogo');
eq(pend(ca)[0].turma_nome, '1º Ano Agropecuária', 'o lançamento guarda o nome amigável');
ok(api('lancar', base).erro, 'duplicado barrado');
const r2 = api('lancar', Object.assign({}, base, { tipo: 'permuta', ref_com: 'dB', quantidade: 1, motivo: '=cmd()' }));
ok(r2.ok, 'permuta');
const r3 = api('lancar', { tipo: 'falta', ref_docente: 'dC', turma: '2B', disciplina: 'Química II', data: dia(-1), quantidade: 3, nome: 'Paulo Professor', papel: 'professor' });
ok(r3.ok && r3.curso === 'Edificações', 'falta de outro curso');
const linhas = amb.ss.getSheetByName('Lancamentos').getLastRow();
eq(linhas, 4, 'três lançamentos gravados mais o cabeçalho');
ok(amb.ss.getSheetByName('Lancamentos').getRange(3, 13).getValue() === '=cmd()', 'texto com = não vira fórmula');

eq(Object.keys(arquivos).length, 1, 'um arquivo guardado');
ok(r2.ok && !/"(anexo_id|email|envio)"/.test(JSON.stringify(pend(ca))), 'o id do arquivo nunca sai do servidor');
// ---- fila e deferimento: cada coordenador só vê e decide o seu curso
eq(pend(ca).length, 2, 'agro vê 2');
eq(pend(ce).length, 1, 'edif vê 1');
eq(pend(gg).length, 3, 'gerente vê todos');
eq(pend(ca)[0].curso_id, 'agropecuaria', 'curso em forma curta no lançamento');
ok(api('decidirLancamento', { token: ca, id: r3.id, decisao: 'deferido' }).erro, 'não defere curso alheio');
ok(api('decidirLancamento', { token: ca, id: r1.id, decisao: 'talvez' }).erro, 'decisão inválida');
ok(api('decidirLancamento', { token: ca, id: r1.id, decisao: 'recusado' }).erro, 'recusa exige motivo');
ok(api('decidirLancamento', { token: ca, id: 'rinexistente', decisao: 'deferido' }).erro, 'id inexistente');
ok(api('decidirLancamento', { token: ca, id: r1.id, decisao: 'deferido' }).ok, 'defere');
ok(api('decidirLancamento', { token: ca, id: r1.id, decisao: 'recusado', motivo: 'engano' }).erro, 'não decide duas vezes');
ok(api('decidirLancamento', { token: ca, id: r2.id, decisao: 'recusado', motivo: 'Não houve a troca' }).ok, 'recusa com motivo');
ok(api('decidirLancamento', { token: ce, id: r3.id, decisao: 'deferido' }).ok, 'edif defere o dele');
eq(pend(ca).length, 0, 'fila do agro esvaziou');
eq(dec(ca).length, 2, 'decididos do agro');
eq(dec(ca)[0].decidido_por, 'Coord Agro', 'registra quem decidiu');
ok(api('lancar', base).erro, 'o deferido continua barrando um lançamento igual');
ok(api('lancar', Object.assign({}, base, { tipo: 'permuta', ref_com: 'dB', quantidade: 1, motivo: 'de novo' })).ok, 'o recusado pode ser lançado de novo');

eq(api('anexo', { token: ca, id: r1.id }).tipo, 'image/png', 'coordenador do curso abre o anexo');
ok(api('anexo', { token: ca, id: r2.id }).erro, 'permuta não tem anexo');
ok(api('anexo', { token: ce, id: r1.id }).erro, 'outro curso não abre o anexo');
ok(api('anexo', { token: gg, id: r1.id }).dados, 'gerente abre o anexo');
ok(api('anexo', { token: 'lixo', id: r1.id }).sair, 'sem sessão não abre');
// ---- saldos publicados pelo IF Conecta: cada coordenador só vê docentes do seu curso
ok(api('publicar_saldos', { token: ca, linhas: [] }).sair, 'coordenador não publica saldos');
ok(api('publicar_saldos', { token: gt, linhas: [{ ref: 'dA', docente: 'Ana Souza', saldo: 1.5 }] }).erro, 'saldo fracionado');
eq(api('publicar_saldos', { token: gt, linhas: [{ ref: 'dA', docente: 'Ana Souza', saldo: -4 }, { ref: 'dB', docente: 'Bruno Alves', saldo: 3 }, { ref: 'dC', docente: 'Carla Dias', saldo: -2 }, { ref: 'dD', docente: 'Zero', saldo: 0 }] }).linhas, 3, 'zero não entra');
const sg = rep(gg).saldos;
eq(sg.devendo.map(x => x.nome), ['Ana Souza', 'Carla Dias'], 'gestor vê todos os que devem, do maior débito ao menor');
eq(sg.credito.map(x => x.nome), ['Bruno Alves'], 'e quem tem crédito');
const sa = rep(ca).saldos;
eq(sa.devendo.map(x => x.nome), ['Ana Souza'], 'agro vê só quem tem turma no seu curso');
ok(sa.atualizado_em, 'mostra quando foi atualizado');
// ---- o gestor também defere, de qualquer curso
const rg = api('lancar', { tipo: 'falta', ref_docente: 'dC', turma: '2B', disciplina: 'Química II', data: dia(-3), quantidade: 1, nome: 'Paulo Professor', papel: 'professor' });
ok(api('decidirLancamento', { token: gg, id: rg.id, decisao: 'deferido' }).ok, 'gerente defere de qualquer curso');
eq(rep(gg).lancamentos.find(x => x.id === rg.id).decidido_por, 'Gil Gerente (Gerência de Ensino)', 'decidido_por mostra a Gerência');
// ---- IF Conecta: só deferidos, sem repetir
const dfd = api('buscar_deferidos', { token: gt }).lancamentos;
eq(dfd.map(x => x.id).sort(), [r1.id, r3.id, rg.id].sort(), 'só os deferidos');
ok(dfd[0].quantidade === 2 || dfd[0].quantidade === 3, 'quantidade numérica');
eq(api('marcar_importados', { token: gt, ids: [r1.id, 'rzz'] }).marcados, 1, 'marcou 1');
eq(api('buscar_deferidos', { token: gt }).lancamentos.map(x => x.id).sort(), [r3.id, rg.id].sort(), 'não repete o já importado');

// ---- reenvio, e-mails e consulta
const cx = amb.correio.enviados; cx.length = 0;
const nArq = Object.keys(arquivos).length, nLin = amb.ss.getSheetByName('Lancamentos').getLastRow();
const novo = Object.assign({}, base, { data: dia(-20), nome: 'Rita Digitada', email: ' Rita@X.com ', envio: 'envio-abc-12345', motivo: 'texto digitado' });
const e1 = api('lancar', novo), e2 = api('lancar', novo);
ok(e1.ok && e1.email === true && e1.id === e2.id && e2.ok, 'reenvio devolve o mesmo código');
eq([Object.keys(arquivos).length - nArq, amb.ss.getSheetByName('Lancamentos').getLastRow() - nLin, cx.length], [1, 1, 1], 'um arquivo, uma linha, um e-mail');
ok(/^r\d{8}-[0-9a-f]{10}$/.test(e1.id), 'código mais comprido');
ok(cx[0].to === 'rita@x.com' && cx[0].body.includes('/reposicao-aulas/#' + e1.id) && /Ana Souza/.test(cx[0].body) && !/Digitada|digitado/.test(cx[0].body), 'e-mail leva código e link, sem o que foi digitado');
ok(api('lancar', Object.assign({}, novo, { envio: 'envio-abc-99999', email: 'ruim', data: dia(-21) })).erro, 'e-mail ruim é recusado');
let c1 = api('consultarLancamento', { codigo: ' ' + e1.id.toUpperCase() });
eq([c1.status, c1.docente, c1.quantidade, c1.turma], ['pendente', 'Ana Souza', 2, '1º Ano Agropecuária'], 'consulta pelo código');
ok(!/Rita|rita@|anexo|digitado/.test(JSON.stringify(c1)), 'consulta sem dados de quem lançou nem anexo');
cx.length = 0; api('decidirLancamento', { token: ca, id: e1.id, decisao: 'recusado', motivo: 'Faltou assinar a lista' });
ok(cx.length === 1 && /indeferido/.test(cx[0].subject) && /Faltou assinar a lista/.test(cx[0].body), 'e-mail do indeferimento com o motivo');
c1 = api('consultarLancamento', { codigo: e1.id }); eq([c1.status, c1.motivo], ['recusado', 'Faltou assinar a lista'], 'consulta mostra o motivo');
const e3 = api('lancar', Object.assign({}, novo, { envio: 'envio-abc-3', data: dia(-22) })); cx.length = 0; api('decidirLancamento', { token: gg, id: e3.id, decisao: 'deferido' }); ok(cx.length === 1 && /deferido/.test(cx[0].subject) && !/indeferido/.test(cx[0].subject), 'e-mail do deferimento');
amb.correio.cota = 0; const e4 = api('lancar', Object.assign({}, novo, { envio: 'envio-abc-4', data: dia(-23), nome: 'Outra Pessoa' })); ok(e4.ok && e4.email === false, 'sem cota de e-mail ainda recebe, e avisa'); amb.correio.cota = 100;
const e5 = api('lancar', Object.assign({}, base, { data: dia(-24), nome: 'Pagina Antiga' })); ok(e5.ok && e5.email === false, 'página antiga, sem e-mail, ainda lança');

// ---- curso que saiu da lista e pendente antigo não somem
const aba = amb.ss.getSheetByName('Lancamentos'), cab = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0], poe = o => { const r = aba.getLastRow() + 1; if (r > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 50); aba.getRange(r, 1, 1, cab.length).setNumberFormat('@').setValues([cab.map(k => o[k] || '')]); };
for (let i = 0; i < 305; i++) poe({ id: 'x' + i, tipo: 'falta', docente: 'D', curso: 'Agropecuária', turma: '1A', disciplina: 'Z', data: '2026-01-01', quantidade: '1', status: 'deferido', decidido_em: '2026-02-01T00:00:00Z', importado: '2026-02-02' });
ok(pend(ca).some(l => l.id === e4.id) && dec(ca).length === 300, 'pendente antigo continua na fila com mais de 300 decididos');
eq(dec(ca)[0].id, e3.id, 'decididos do mais recente para o mais antigo');
const quantos = pend(ca).length; eq(api('publicar_catalogo', { token: gt, linhas: CAT.filter(l => l.curso !== 'Agropecuária') }).linhas, 2, 'curso saiu da lista');
ok(quantos > 0 && pend(ca).length === quantos && pend(gg).length === quantos, 'lançamento de curso que saiu continua na fila'); api('publicar_catalogo', { token: gt, linhas: CAT });

// ---- códigos errados
for (let i = 0; i < 60; i++) api('consultarLancamento', { codigo: 'r20260101-' + i }); ok(/Aguarde/.test(api('consultarLancamento', { codigo: e1.id }).erro), 'trava depois de 60 códigos errados');
// ---- lista menor substitui a maior por inteiro
api('publicar_catalogo', { token: gt, linhas: CAT.slice(0, 1) }); eq(api('catalogo').docentes.length, 1, 'lista menor não deixa sobra'); api('publicar_catalogo', { token: gt, linhas: CAT }); eq(api('catalogo').docentes.length, 3, 'e volta');
api('publicar_saldos', { token: gt, linhas: [] }); eq([rep(gg).saldos.devendo.length, rep(gg).saldos.credito.length], [0, 0], 'sem saldo, lista vazia');
// ---- se a parte da reposição quebrar, a monitoria continua
const leAntes = amb.ss.getSheetByName; amb.ss.getSheetByName = function (x) { if (x === 'Lancamentos') throw new Error('aba com problema'); return leAntes.call(this, x); };
const meio = api('painel', { token: ca }); ok(Array.isArray(meio.itens) && meio.reposicao.falha && !/aba com problema/.test(meio.reposicao.falha), 'reposição com defeito não derruba a monitoria'); amb.ss.getSheetByName = leAntes;
G.autorizar(); G.autorizar(); eq(amb.preso, false, 'nenhuma trava esquecida');
// ---- bloqueio de login: só erros contam
for (let i = 0; i < 20; i++) ok(api('login_gestor', { senha: 'senha-do-gestor' }).token, 'entrar certo nunca bloqueia (' + i + ')');
for (let i = 0; i < 8; i++) api('login_gestor', { senha: 'errada-' + i });
ok(/Muitas tentativas/.test(api('login_gestor', { senha: 'senha-do-gestor' }).erro), 'depois de 8 erros, bloqueia até a certa');
// ---- senha nova do IF Conecta, pelo menu da planilha
amb.agora.t += 700000; G.autorizar(); ok(api('criar_senha_gestor', { senha: 'senha-de-estranho' }).erro, 'com senha criada, autorizar não reabre'); G.novaSenhaIfConecta(); ok(api('buscar_deferidos', { token: gt }).sair && api('login_gestor', { senha: 'senha-do-gestor' }).criar, 'senha velha e sessão velha deixam de valer'); ok(api('criar_senha_gestor', { senha: 'senha-nova-1' }).token && pend(ca), 'e a nova é aceita');
G.novaSenhaIfConecta(); amb.props.IFCONECTA_ABERTA = String(Date.now() - 1); ok(/Senha nova para o IF Conecta/.test(api('criar_senha_gestor', { senha: 'senha-de-estranho' }).erro), 'depois de 24 horas fecha sozinha');
// ---- limite de envios por pessoa
let barrou = false;
for (let i = 0; i < 14; i++) { const r = api('lancar', Object.assign({}, base, { nome: 'Spam Bot', quantidade: 1 + (i % 40), data: dia(-1 - i) })); if (r.erro && /Muitos envios/.test(r.erro)) barrou = true; }
ok(barrou, 'limite de envios por nome');
console.log('OK: ' + n + ' verificações');
