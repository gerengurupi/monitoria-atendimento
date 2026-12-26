// Junta as regras (nucleo.js), a reposição (reposicao.js) e o servidor (principal.js) em Codigo.gs, o arquivo que vai para o Apps Script. Uso: node montar.js
const fs = require('fs'), path = require('path'), le = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
const t = '/* GERADO por servidor/montar.js. Não edite aqui: edite servidor/principal.js, servidor/reposicao.js ou nucleo.js e rode de novo. */\n' +
  'var Nucleo = (function () { var module = { exports: {} };\n' + le('../nucleo.js') + '\nreturn module.exports; })();\n\n' + le('principal.js') + '\n' + le('reposicao.js');
if (require.main === module) { fs.writeFileSync(path.join(__dirname, 'Codigo.gs'), t); console.log('Codigo.gs pronto'); }
module.exports = t;
