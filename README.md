# Kanban Individual

Aplicação web simples e rápida para gerenciamento de atividades operacionais de uma equipe pequena (Rafael, Ricardo, Sergio, Vinicius e "Outros"). Minimalista de propósito: sem sprints, pontos, horas, aprovações, papéis ou relatórios.

## Stack

- **Next.js 15** (App Router, Server Actions, React 19)
- **TypeScript** estrito
- **Neon PostgreSQL** + **Drizzle ORM** (driver HTTP serverless)
- **Tailwind CSS v4** + **Radix UI** (Dialog, Dropdown, Select)
- **@dnd-kit** para drag & drop acessível
- **react-hook-form + zod** para validação compartilhada client/server
- **nuqs** para estado de filtros/visão na URL
- **next-themes** (light/dark)
- **sonner** para notificações

## Como rodar

```bash
pnpm install
pnpm db:push      # cria tabelas no Neon a partir do schema
pnpm dev          # http://localhost:3000
```

> A `DATABASE_URL` já está em `.env.local`. Caso clone este repo, copie `.env.example` para `.env.local` e cole sua string do Neon.

## Funcionalidades

### Modo equipe

O responsável é o eixo da interface: as duas perguntas são "o que é meu?" e "onde travou?".

- **Você é** (topo): quem está usando o app. Sem login — é um cookie (`kb_me`) que define o filtro "Minhas" e assina as alterações
- **Um ou mais responsáveis** por atividade, todos com o mesmo peso: o item aparece no grupo/raia de cada um e conta na carga de cada um
- **Minhas / Da equipe** (barra de ferramentas): "Minhas" = você é um dos responsáveis **ou** o item está bloqueado esperando por você
- **Filtro de status** (barra de ferramentas): esconde as etapas que você não quer ver — some com os itens delas e com a coluna no Quadro. Útil ao agrupar por Jornada ou Responsável, onde os concluídos lotariam cada grupo. Fica na URL (`?hide=`)
- **Atribuir em 1 clique**: os avatares na linha/cartão abrem o menu da equipe — clicar no nome troca (handoff: fica só essa pessoa); **+** soma alguém, **✓** remove
- **Bloqueado por**: alguém da equipe ou um externo em texto livre (ex.: "Fornecedor (externo)"). Selo "bloq. <nome>" na linha e borda vermelha no cartão; pelo menu "…" da linha, pelo selo ou pelo detalhe do item
- **Faixa de carga**: itens em "Em Andamento" por pessoa, com mini-barra; âmbar acima de 3
- **Sem atualização há X dias**: "há Xd" em âmbar a partir de 5 dias e vermelho a partir de 10 (fora de Backlog e Concluído). Reordenar na mesma coluna não conta como atualização
- **Concluído nas últimas 24h**: grupo aberto na Lista (por status) com o que acabou de ser concluído ("concluído há 3 h"); o resto de "Concluído" segue recolhido. Nas raias, a coluna recolhida mostra só esses. Usa `completed_at`, carimbado ao entrar em "Concluído" e limpo ao sair
- **Raias por pessoa** no Quadro: arrastar na horizontal muda a etapa; na vertical, a pessoa da raia de origem sai e a de destino entra (vale também para a Lista agrupada por Responsável)
- **Comentários** no detalhe do item (autor, texto, data), assinados por quem está no "Você é"; cada um apaga só os próprios
- **Disciplina visual**: cor só por exceção — âmbar para itens parados e carga acima do limite, vermelho para bloqueio e parados há 10+ dias. Cada pessoa tem um matiz fixo em `assignees.hue` (mesma luminosidade/croma, OKLCH) usado **só** no avatar — entrar ou sair alguém da equipe não muda a cor de quem já estava. A prioridade é a exceção assumida: alta vermelha, média amarela, baixa azul

### Geral

- Criar, editar, duplicar, excluir e visualizar atividades
- Campos: nome, descrição, data, **uma ou mais jornadas**, responsáveis, status, prioridade
- Etapas configuráveis em tabela (padrão: Backlog / Em Análise / Concluído)
- Visualizações **Lista** (agrupada) e **Quadro** (Kanban) — alternância sem recarregar
- Agrupar por **Status**, **Jornada** ou **Responsável**. Como um item pode
  ter várias jornadas (e vários responsáveis), ele aparece no grupo de cada
  uma; arrastar de um grupo para outro troca só aquela jornada/pessoa e deixa
  as demais onde estavam
- **Drag-and-drop** entre colunas no Quadro
- **Mover para…** rápido no menu de cada linha da Lista (também acessível por teclado)
- Busca instantânea (debounced, client-side)
- Filtros e visão persistem na URL (shareable)
- **Atalhos**: `N` nova atividade, `/` focar busca, `Esc` fechar modal
- Optimistic UI no DnD com rollback em falha
- **Banco de Conhecimento** (`/conhecimento`): espaço da equipe para o que se
  aprende das jornadas. Cada item tem título, texto com formatação básica
  (markdown mínimo renderizado sem `dangerouslySetInnerHTML`), **uma ou mais
  jornadas** (nenhuma = Geral) e tipo
  (Procedimento, Erro conhecido, Regra/Combinado, Contato). Lista agrupada por
  jornada à esquerda e leitura/edição à direita; busca, filtros de jornada e
  tipo, e o item aberto vai para a URL (link compartilhável). Qualquer um
  edita; o app assina quem criou e quem atualizou, pelo "Você é"
- **Kanban OM** (`/om`): quadro dos erros do OM, em aba própria. Colunas
  **Backlog · Em análise · Pendente Terceiros · Pendente N3 · Defeito criado**,
  arrastar move e reordena (fractional indexing, como as atividades). Cartão
  com sintoma, **um ou mais responsáveis** e **uma ou mais jornadas** —
  trocados no próprio cartão, sem abrir nada, no mesmo padrão do Kanban —,
  quem trata do lado de fora (DXC, MOBILE…), número do defeito
  (DFT/INC) e "há X dias" parado — exceto em "Defeito criado". Clicar abre a
  ficha, com causa e contexto em markdown. Alterna **Lista/Quadro** (na URL,
  como no Kanban): a lista agrupa por status, mostra o sintoma inteiro e vem
  com "Defeito criado" recolhido; arrastar funciona nas duas. Barra de
  registro rápido (sintoma + Enter põe no Backlog) e busca por erro, defeito
  ou responsável
- **Queries** (`/queries`): salvar queries de banco com título, copiar com um clique, buscar e **reordenar por drag-and-drop** (fractional indexing) — CRUD com optimistic UI

## Arquitetura

### Modelagem

```
stages     (id, name, color, position)          ← etapas configuráveis
journeys   (id, name, color)
assignees  (id, name, initials, color, hue?)   ← hue: matiz do avatar
activities (id, name, description, due_date,
            stage_id, journey_id,
            priority, position numeric,
            blocked_by?, completed_at?,
            created_at, updated_at, updated_by?)
activity_assignees (activity_id, assignee_id)   ← um ou mais responsáveis
activity_comments  (id, activity_id, author_id?, content, created_at)

saved_queries(id, title, query, position, created_at, updated_at)
knowledge    (id, title, content, kind,
              created_at, created_by?, updated_at, updated_by?)
activity_journeys  (activity_id, journey_id)    ← uma ou mais jornadas
knowledge_journeys (knowledge_id, journey_id)   ← uma ou mais jornadas
om_errors    (id, symptom, detail?, status, position numeric,
              handled_by?, defect_id?, fixed_at?,
              created_at, created_by?, updated_at, updated_by?)
om_error_assignees (om_error_id, assignee_id)   ← um ou mais responsáveis
om_error_journeys  (om_error_id, journey_id)    ← uma ou mais jornadas
```

- `stages` em tabela própria → novas etapas sem migration
- `activities.position` usa **fractional indexing** (numeric) — reordenar sem reescrever vizinhos. Inserções entre A e B usam `(posA + posB) / 2`.
- `journey` e `assignee` em tabelas (não enum) → editáveis pelo usuário no futuro
- `activities.assignee_id` é legado (congelado desde a migração para `activity_assignees`); segue no schema como `@deprecated` só para poder desfazer
- `activities.journey_id` e `knowledge.journey_id` idem, desde a migração para `activity_journeys` / `knowledge_journeys` (08/12/2026): as colunas ficam no banco porque o app publicado ainda as lê até o deploy seguinte
- As telas **Notas & Lembretes** e **Foco do dia** saíram em 02/10/2026. As tabelas (`notes`, `reminders`, `links`, `board_items`, `board_checkins`) continuam no schema com os dados: tirá-las de lá faria um `db:push` futuro apagar tudo

### Camadas

```
src/
  app/
    page.tsx               -- server: carrega tudo via Promise.all e passa para o shell
    conhecimento/page.tsx        -- server: conhecimento + jornadas
    om/page.tsx                  -- server: erros OM + jornadas (quadro)
    actions/
      activities.ts        -- create/update/delete/duplicate/move (com zod + revalidate)
      meta.ts              -- create stage/journey/assignee
      knowledge.ts         -- CRUD do conhecimento (zod + revalidate)
      om-errors.ts         -- CRUD dos erros OM + mover no quadro
    layout.tsx, globals.css
  components/
    app-shell.tsx          -- estado client (busca/view/group/dialog)
    knowledge/             -- KnowledgeShell (useOptimistic), lista, painel e editor
    om/                    -- OmShell, quadro e lista (dnd-kit compartilhado em
                              om-move.ts), cartão, diálogo e editor; os
                              seletores de jornada e de pessoa são os mesmos
                              do Kanban (journeys.tsx e TeamPicker)
    journeys.tsx           -- seletores de jornada (chips, dropdown e toggle),
                              compartilhados pelo Kanban, OM e Conhecimento
    toolbar.tsx            -- busca, agrupar, alternar visão, novo
    list-view.tsx          -- agrupamento dinâmico
    board-view.tsx         -- DnD com @dnd-kit
    activity/
      activity-dialog.tsx  -- form (react-hook-form + zod)
      activity-card.tsx    -- card sortable
      activity-row.tsx     -- linha com menu de ações
    ui/                    -- primitives (Button, Dialog, Select, Dropdown, Input, Badge)
  db/
    schema.ts              -- drizzle schema
    client.ts              -- neon-http drizzle client
    queries.ts             -- leituras tipadas
  lib/
    validators.ts          -- schemas zod compartilhados
    types.ts, utils.ts
```

### Decisões-chave

1. **Server Actions** em vez de API routes → menos código, type-safe, `revalidatePath` automático.
2. **Página única** com modal para criar/editar → "maior parte das ações sem troca de página".
3. **Busca client-side** com filtro instantâneo (sem hit no banco a cada tecla). Para escalas >1k itens, basta promover para uma query com índice GIN trigram em `activities.name` — schema já preparado.
4. **Fractional indexing** evita rewrites em massa ao reordenar — fundamental para DnD performante.
5. **Filtros/view na URL** via `nuqs` → estado compartilhável e persistente em refresh.
6. **Sem auth**: a identidade é um cookie escolhido em "Você é" (`src/lib/current-user.ts` valida contra a equipe). Serve para assinar, não para proteger.
7. **Migrações no banco atual**: não use `drizzle-kit push` — ele tem a coluna legada `activities.description`, fora do schema, que o push apagaria. Aplique SQL aditivo e idempotente (`add column if not exists`…) por script avulso em `scripts/`. Num banco novo, `pnpm db:push` funciona normalmente.

## Acessibilidade

- Primitives Radix (foco gerenciado, ARIA, navegação por teclado nativa)
- `KeyboardSensor` do dnd-kit para mover por teclado
- Botões com `aria-label`, foco visível, `focus-visible` global
- Contraste adequado em ambos os temas

## Próximos passos sugeridos

- CRUD de Stages/Journeys/Assignees na UI (server actions já existem em `meta.ts`)
- Visão "Jornada" (timeline) — extensão natural do `ListView` agrupado por jornada
- Filtros adicionais (responsável, jornada) na URL via `nuqs`
- Auth + multi-tenant (`user_id` em todas as tabelas)
- Histórico/auditoria via `activity_log` table
