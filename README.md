# Sistema de Monitoria e Atendimento — Cursos Técnicos

Site estático pronto para hospedagem gratuita no **GitHub Pages**, desenvolvido para organizar os horários de **Monitoria e Atendimento ao Estudante** (segunda a sexta, das 13:30 às 18:00) para as turmas de **1º, 2º e 3º ano** dos cursos técnicos em:

- **Administração**
- **Agropecuária**
- **Edificações**
- **Teatro**

## Como funciona

1. **Professor (aba "Preencher Horário")**:
   - Informa nome, disciplina, local/sala e tipo (Monitoria, Atendimento ou Plantão).
   - Seleciona facilmente os **anos** (1º, 2º, 3º) e os **cursos técnicos**.
   - Clica ou arrasta na grade visual (13:30 às 18:00, blocos de 30 min) para marcar os horários.
   - Envia para a coordenação com 1 clique: **Link direto (WhatsApp)**, **código copiável** ou **arquivo `.json`**.

2. **Coordenador (aba "Coordenação & Divulgação")**:
   - Recebe e consolida os horários dos professores (ao abrir o link enviado pelo professor, o horário é importado automaticamente).
   - Detecta automaticamente conflitos de sala no mesmo horário.
   - Filtra o quadro por **Curso Técnico**, **Ano** ou **Professor**.
   - Personaliza cabeçalho (nome da escola, período, observações).
   - Gera arquivos prontos para divulgação:
     - **PDF / Impressão (A4 Paisagem)**
     - **Imagem PNG em alta resolução** (WhatsApp / Mural digital / Redes sociais)
     - **Planilha CSV (Excel)**

## Como publicar no GitHub Pages (passo a passo)

1. Crie um repositório público no GitHub (ex: `monitoria-escola`).
2. Faça upload dos arquivos desta pasta (`index.html`, `styles.css`, `app.js`, `README.md`).
3. No repositório, vá em **Settings → Pages**.
4. Em **Source**, selecione **Deploy from a branch**, escolha `main` e pasta `/ (root)`, e clique em **Save**.
5. Em cerca de 1 minuto o site estará no ar em `https://SEU-USUARIO.github.io/monitoria-escola/`.

> **Dica:** Os professores podem acessar pelo celular ou computador e enviar o link gerado diretamente no WhatsApp da coordenação. Ao abrir cada link, o painel da coordenação adiciona o horário automaticamente ao quadro consolidado!
