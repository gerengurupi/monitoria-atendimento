# Monitoria e atendimento, IFTO Campus Gurupi

Site em https://gerengurupi.github.io/monitoria-atendimento/

- `index.html`: o aluno consulta por turma, professor ou monitor, e disciplina. Só aparece o que foi publicado.
- `professor.html`: professor ou monitor informa os horários e recebe um código para acompanhar e corrigir.
- `gestor.html`: coordenação e gerência deferem, publicam e geram o quadro em PDF ou imagem (com senha).
- `servidor/`: código do Google Apps Script. `Codigo.gs` é gerado por `node servidor/montar.js`.
- Testes: `node testes/teste.js` e `node testes/telas.js`. Site com dados inventados no PC: `node testes/telas.js --servir`.
