# Formato das questões de uma matéria

As questões de cada matéria ficam em `uploads/<id-da-matéria>/questoes.json`.
O `<id-da-matéria>` é a pasta criada automaticamente ao criar a matéria
(ex.: `uploads/logica-para-computacao/questoes.json`).

A cada abertura da matéria (ou clique em "Novas questões") o site sorteia até 10
questões do nível escolhido (`facil`, `medio`, `dificil`) e embaralha as alternativas.

## Campos de cada questão

| Campo | Obrigatório | Descrição |
|-------|-------------|-----------|
| `nivel` | sim | `"facil"`, `"medio"` ou `"dificil"` |
| `enunciado` | sim | Texto da pergunta |
| `opcoes` | sim | Lista com 2 ou mais alternativas (texto) |
| `resposta` | sim | Posição da alternativa correta em `opcoes` (começa em 0) |
| `explicacao` | não | Mostrada depois que o aluno responde |
| `errosPorOpcao` | não | Objeto `{ "0": "Por que a opção 0 está errada...", ... }` |
| `alternativas` | não | Lista com 3 versões alternativas da questão caso o aluno erre |
| `tabela` | não | `{ "colunas": [...], "linhas": [[...], ...] }`, exibida acima das alternativas |
| `fixarOrdem` | não | `true` mantém a ordem das alternativas |
