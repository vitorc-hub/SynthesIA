# Roadmap — SynthesIA

O SynthesIA é um site para criação de sumários, estudos e questões de assuntos diversos. Este documento lista as mudanças futuras e o que é preciso implementar em cada uma.

## Estado atual (v0.2 em desenvolvimento)

- React 19 + Vite 6 (JavaScript) + CSS puro, com ícones `lucide-react` e fórmulas matemáticas via KaTeX (`MathText`).
- Layout com gaveta lateral expansível à esquerda (`Header.jsx`). A gaveta abre ao clicar na logo.
- Tema escuro com gradiente cinza leve, padrão repetido de livros cinza e destaque vermelho claro (`#ff6b6b`).
- Autenticação local com perfis de usuário e Dev (`Login.jsx` / `Profile.jsx`) e persistência em `.synthesia-data.json` e `.last-page.json` via middleware local no `vite.config.js`.
- Matérias com criação/edição e fluxo de estudo interativo em `Subject.jsx`:
  - Seleção de período e carrossel de assuntos com indicação da dificuldade de cada assunto.
  - Escolha de dificuldade (`Fácil`, `Médio`, `Difícil`, `Todas`) e quantidade (`5`, `10`, `30`, `50`).
  - Questões com dicas visuais, análise de cada alternativa, diagnóstico de erro (fundamento vs. atenção), "O que você pode ter confundido" e "Pontos a melhorar" (exibidos ao errar) e 3 versões alternativas que substituem a questão atual para treino.
  - Banco inicial de **Lógica para Computação** com 5 assuntos (50 questões cada, 250 no total, 3 alternativas por questão) e guias rápidos por assunto.
- Páginas ainda placeholder: Sumários, Estudos e Questões globais.

---

## Parte 1 — Base do Site (Fases 1 a 7)

### Fase 1 — Arquitetura base, navegação e responsividade

**Objetivo:** deixar a base do projeto organizada para crescer.

**Funcionalidades**
- Navegação com rotas reais e página 404.
- Gaveta que funciona bem no celular: abre sobre o conteúdo e fecha ao clicar fora ou com `Esc`.

**Implementações técnicas necessárias**
- [ ] Trocar a navegação manual por hash pelo `react-router-dom`.
- [ ] Organizar as pastas: `pages/`, `components/`, `hooks/`, `services/`, `styles/`.
- [ ] Tornar o layout responsivo (gaveta com overlay em telas pequenas).
- [ ] Criar uma camada de persistência híbrida (`localStorage` + API), para a última página não depender só do arquivo local.
- [ ] Configurar ESLint e Prettier.
- [ ] Avaliar a migração para TypeScript (ver decisões em aberto).

### Fase 2 — Perfil, preferências e autenticação

**Objetivo:** dar identidade ao usuário e guardar suas configurações.

**Funcionalidades**
- Tela ou modal de perfil, aberta pelo botão da gaveta.
- Edição de nome e avatar.
- Preferências de leitura: tamanho da fonte, contraste e modo compacto.
- Login e cadastro, com modo local/offline opcional.

**Implementações técnicas necessárias**
- [ ] Conectar o botão de perfil a uma tela ou modal.
- [ ] Criar um contexto (`UserContext`) com os dados e as preferências do usuário.
- [ ] Salvar as preferências (inicialmente em `localStorage`).
- [ ] Implementar autenticação por e-mail/senha ou OAuth.
- [ ] Proteger as rotas que exigem login.

### Fase 3 — Início (dashboard de estudos)

**Objetivo:** transformar a página inicial em um painel do dia a dia.

**Funcionalidades**
- Resumo das atividades recentes, com "Continuar de onde parou".
- Atalhos rápidos: novo sumário, revisar, praticar questões.
- Indicadores de progresso: tempo estudado, ofensiva (streak) e taxa de acerto.
- Agenda de revisões do dia.

**Implementações técnicas necessárias**
- [ ] Registrar eventos de estudo (sessões, tentativas, edições).
- [ ] Calcular as métricas a partir desses registros.
- [ ] Criar componentes de cartão e de gráfico (ex.: biblioteca de gráficos leve).
- [ ] Integrar com os dados das Fases 4, 5 e 6.
- [ ] Adicionar escolha de cadeiras por período.
- [ ] Adicionar seção do site: Projetos Integrador 2º Período / Projetos DemoDay 1º Período / Projetos Residência Digital.

### Fase 4 — Sumários (editor e geração com IA)

**Objetivo:** criar, organizar e gerar sumários.

**Funcionalidades**
- Criar, editar, listar e excluir sumários.
- Editor com Markdown ou texto rico, com blocos de código e fórmulas matemáticas (KaTeX).
- Organização por matérias, pastas e tags, com busca e filtros.
- Geração e resumo assistidos por IA, a partir de texto, tema ou PDF enviado.
- Exportação em Markdown e PDF.

**Implementações técnicas necessárias**
- [ ] Definir o modelo de dados de sumário, matéria e tag.
- [ ] Escolher e integrar a biblioteca do editor.
- [ ] Criar o serviço de geração por IA (chamado pelo backend, ver Fase 7).
- [ ] Extrair texto de PDFs enviados.
- [ ] Implementar a exportação para Markdown e PDF.
- [ ] Implementar busca e filtros.

### Fase 5 — Estudos (trilhas, flashcards e modo foco)

**Objetivo:** apoiar a rotina de estudo e a memorização.

**Funcionalidades**
- Trilhas de estudo ligadas aos sumários, com tópicos que podem ser marcados como concluídos.
- Flashcards com repetição espaçada.
- Temporizador Pomodoro com histórico de sessões.

**Implementações técnicas necessárias**
- [ ] Implementar o algoritmo de repetição espaçada (SM-2 ou FSRS).
- [ ] Criar o modelo de trilha e de progresso por tópico.
- [ ] Criar o temporizador e salvar as sessões.
- [ ] Gerar flashcards a partir de sumários (manual e por IA).
- [ ] Notificar sobre revisões pendentes.

### Fase 6 — Questões (banco, simulados e correção)

**Objetivo:** praticar e medir o aprendizado.

**Funcionalidades**
- Criar, editar e excluir questões, e gerá-las por IA a partir dos sumários. Tipos: múltipla escolha, verdadeiro/falso e discursiva.
- Modo treino, com feedback imediato e gabarito comentado.
- Modo simulado, cronometrado.
- Caderno de erros e estatísticas por assunto.

**Implementações técnicas necessárias**
- [ ] Revisão completa de todas as questões existentes (validação pedagógica, clareza dos enunciados, dicas e gabaritos).
- [ ] Imagens ilustrativas e visuais para todas as questões (ex.: associações visuais memoráveis como animais/objetos, por exemplo um tigre, diagramas e esquemas para o cérebro assimilar o conceito mais rápido).
- [ ] Adicionar prova (questões de provas passadas).
- [ ] Definir o modelo de questão, alternativa e tentativa.
- [ ] Criar o fluxo de resposta e correção.
- [ ] Criar o cronômetro e o resultado do simulado.
- [ ] Gerar questões e correção de respostas discursivas por IA.
- [ ] Calcular estatísticas e alimentar o dashboard da Fase 3.

### Fase 7 — Backend, banco de dados, qualidade e deploy

**Objetivo:** colocar o produto em produção com segurança.

**Funcionalidades**
- Dados do usuário salvos na nuvem e disponíveis em qualquer dispositivo.
- Uso da IA sem expor chaves no navegador.

**Implementações técnicas necessárias**
- [ ] Criar um backend próprio ou usar um BaaS. Isso substitui o middleware local de `.last-page.json` do `vite.config.js`.
- [ ] Modelar as entidades: `users`, `subjects`, `summaries`, `flashcards`, `questions`, `attempts`, `study_sessions`.
- [ ] Criar um proxy seguro para as APIs de IA, com proteção das chaves e limite de uso (rate limiting).
- [ ] Escrever testes: Vitest e Testing Library (unidade e componentes) e Playwright (ponta a ponta).
- [ ] Configurar CI/CD.
- [ ] Fazer o deploy em produção.

---

## Parte 2 — LLM no Site e Recursos Complexos (Fases 8 a 11)

Esta parte depende da base da Parte 1, principalmente do backend e do proxy seguro de IA (Fase 7).

### Fase 8 — Arquitetura de LLM e RAG (Retrieval-Augmented Generation)

**Objetivo:** gerar respostas e materiais baseados nos próprios PDFs, sumários e anotações do usuário, com citação de fontes e menos alucinações.

**Funcionalidades**
- Envio de PDFs, slides e notas longas.
- Busca semântica no material do usuário.
- Citação de página e trecho em cada resposta.
- Respostas em tempo real (streaming).

**Implementações técnicas necessárias**
- [ ] Pipeline de extração de texto e *chunking* semântico, com *overlap* e metadados (documento, página, matéria).
- [ ] *Embeddings* e banco vetorial (`pgvector`, Qdrant ou Pinecone).
- [ ] Busca híbrida (texto + vetorial) com *reranking*.
- [ ] Streaming das respostas via SSE ou WebSockets.
- [ ] *Structured Outputs* (JSON Schema/Zod) para gerar sumários, flashcards e questões em formato validado.
- [ ] Camada de abstração de provedor (ex.: Vercel AI SDK ou adaptador próprio) para Gemini, OpenAI, Anthropic ou Ollama local.

### Fase 9 — Tutor interativo e modo socrático

**Objetivo:** ter a IA como professor particular, ciente do conteúdo que o usuário está estudando.

**Funcionalidades**
- Chat lateral ligado ao sumário ou à questão atual.
- Modo socrático: a IA conduz com perguntas guiadas em vez de dar a resposta direta.
- Ajuste do nível de explicação (iniciante, intermediário, avançado).
- Correção de questões discursivas com rubrica detalhada.
- Ações pelo chat: criar flashcard, salvar nota, adicionar tópico à trilha.

**Implementações técnicas necessárias**
- [ ] Gestão do histórico e compressão da janela de contexto.
- [ ] *System prompts* versionados por modo (explicar, socrático, revisar, corrigir).
- [ ] *Tool calling / function calling* integrado às entidades do app (sumários, flashcards, questões).
- [ ] Avaliador estruturado de respostas discursivas, por critérios.
- [ ] Interface de chat com streaming, histórico e atalhos.

### Fase 10 — Multimodalidade e aprendizagem adaptativa

**Objetivo:** ir além do texto, com diagramas, voz, imagens e planos de estudo dinâmicos.

**Funcionalidades**
- Mapas mentais e diagramas gerados automaticamente a partir dos sumários.
- Áudio e voz: ouvir sumários (TTS) e praticar explicando em voz alta (técnica Feynman, com STT).
- Visão: enviar foto de caderno, quadro ou questão impressa e transformar em texto estudável.
- Plano de estudos adaptativo, recalculado conforme erros, tempo disponível e data da prova.

**Implementações técnicas necessárias**
- [ ] Geração de grafos e diagramas renderizados com Mermaid.js ou React Flow.
- [ ] Integração com modelos multimodais (imagem para Markdown/LaTeX).
- [ ] Pipeline de voz: STT (Whisper ou Web Speech API) e TTS com controle de velocidade.
- [ ] Motor de recomendação que combine taxa de erro, repetição espaçada (FSRS) e prazo da prova.

### Fase 11 — Governança de IA, custos, segurança e modo local

**Objetivo:** manter a IA confiável, segura e com custo sob controle em produção, com opção de rodar localmente.

**Funcionalidades**
- Cotas de uso por usuário.
- Transparência: mostrar as fontes usadas em cada resposta.
- Suporte opcional a modelos locais (Ollama, LM Studio), para uso offline e sem custo de API.

**Implementações técnicas necessárias**
- [ ] Roteamento de modelos: modelos leves para tarefas simples e modelos mais fortes para RAG e correção.
- [ ] *Prompt caching* e cache semântico.
- [ ] Filas assíncronas (ex.: BullMQ + Redis) para PDFs grandes e geração em lote.
- [ ] Defesa contra *prompt injection* em documentos enviados, e *rate limiting*.
- [ ] Observabilidade: logs de tokens, latência e custo por recurso.
- [ ] Suíte de avaliação (*evals*) para detectar regressões ao mudar prompts ou modelos.

---

## Priorização

| Fase | Tema | Prioridade | Prazo | Depende de |
|------|------|-----------|-------|------------|
| 1 | Arquitetura, rotas e responsividade | Alta | Curto | — |
| 2 | Perfil e autenticação | Média | Curto/Médio | Fase 1 |
| 4 | Sumários e IA | Alta | Médio | Fases 1 e 7 (proxy de IA) |
| 6 | Questões | Alta | Médio | Fase 4 |
| 5 | Estudos e flashcards | Média | Médio | Fase 4 |
| 3 | Dashboard | Média | Médio/Longo | Fases 4, 5 e 6 |
| 7 | Backend, testes e deploy | Alta | Em paralelo, a partir da Fase 2 | Fase 1 |
| 8 | LLM e RAG | Alta | Médio/Longo | Fases 4 e 7 |
| 9 | Tutor interativo e modo socrático | Média | Longo | Fases 6 e 8 |
| 10 | Multimodalidade e aprendizagem adaptativa | Baixa/Média | Longo | Fases 5, 6 e 8 |
| 11 | Governança de IA, custos e modo local | Alta | Longo (começar junto da Fase 8) | Fases 7 e 8 |

## Decisões técnicas em aberto

- [ ] Manter JavaScript ou migrar para TypeScript? (melhor decidir na Fase 1, quando ainda há pouco código)
- [ ] Backend próprio ou BaaS (Supabase, Firebase)? (necessário antes das Fases 2 e 7)
- [ ] Qual provedor de IA usar para gerar sumários e questões? (necessário antes da Fase 4)
- [ ] Biblioteca de componentes de UI ou continuar com CSS puro?
- [ ] O site terá modo offline/local, sem conta? (afeta as Fases 2 e 7)
- [ ] Banco vetorial: `pgvector` no próprio PostgreSQL ou serviço dedicado (Qdrant, Pinecone)? (necessário antes da Fase 8)
- [ ] IA por API na nuvem, modelos locais (Ollama) ou híbrido? (afeta as Fases 8 e 11)
- [ ] Política de limites e orçamento de tokens por usuário. (necessário antes da Fase 11)
