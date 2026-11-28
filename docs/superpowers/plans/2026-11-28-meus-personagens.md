# Meus personagens (criaturas do mestre com papel) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Meus monstros" vira "Meus personagens", com papel Inimigo, Aliado ou NPC escolhido na criação; Inimigo e Aliado entram no combate com o papel, NPC nunca entra.

**Architecture:** O papel é um campo opcional dentro do JSON do `Monstro` (nada muda no armazenamento nem na sincronização). O Inimigo segue o caminho de monstro de hoje. O Aliado vira uma linha de jogador sem ficha e sem dono, com vida pública na linha e o bloco de estatísticas no segredo do mestre, criada por uma função nova do banco (`adicionar_aliados`, migração 0022).

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Playwright (`npm run e2e`, nuvem simulada em `e2e/nuvem-simulada.ts`), Supabase (projeto `msvdwmrpzgyexjmcxsje`), Postgres local para o RLS.

**Spec:** `docs/superpowers/specs/2026-11-28-meus-personagens-design.md`

## Global Constraints

- Repositório público: nada de conteúdo fora do SRD nem dados pessoais (e-mail do dono) em migração ou código. Nunca `service_role`.
- Banco: migração numerada (`0022`), que pode rodar duas vezes, com testes em `supabase/testes/rls.sql`.
- Só o mestre lê `segredos_do_combate`; a mesa lê `participantes`. Linha de monstro não tem vida pública (restrição `participantes_monstro_sem_vida`).
- Não mudar: formato de importar/exportar (`tomo-monstros`), coleção `monstros` na nuvem, prefixo de id `monstro-`, `dados.sistema = 'monstro'`.
- NPC nunca entra no combate. Monstros do SRD são sempre inimigos e não mostram o campo papel. Quem já tem monstros fica com papel Inimigo.
- Textos em português do Brasil. Papéis: **Inimigo** (marca vermelha, vida escondida), **Aliado** (marca verde, a mesa vê a vida), **NPC** (cinza, só consulta).
- Comandos: formatar com `npx prettier --write --no-semi --single-quote --print-width 150 <arquivos>` (**não** rodar em `Combate.tsx` nem em `Vitais.tsx`: já estão fora do padrão e o diff ficaria enorme). Verificar com `npx tsc -b`, `npx vitest run`, `npm run e2e` e, nas tarefas de banco, `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` (deve terminar em "RLS: tudo certo"; se o Postgres local não existir, criar com `initdb` como nesta sessão).
- Commits pequenos, em português, terminando com as duas linhas: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_011pEuG4jwz1TjYLUs1jTFdM`. Publicar com `git push origin HEAD:main`, `git push origin HEAD:ccr-2018480f-o7pb8z` e `git push origin claude/zen-clarke-ew8pv2`.

## Review Focus

Entradas que o desenho implica e nenhuma tarefa testaria por conta própria; cada uma tem seu teste na tarefa dona:

1. Arquivo ou monstro antigo **sem `papel`**, ou com papel inválido (`'chefe'`, número): vira Inimigo, nunca quebra nem some (Tarefa 1).
2. **NPC** nunca aparece na janela do combate, nem buscando pelo nome (Tarefas 3 e 6).
3. **Aliado a 0 PV**: sem marcas de morte, sem "Trazer de volta" e ainda removível (Tarefa 6).
4. **Aliado com quantidade 3**: três linhas numeradas, vida visível a quem não é mestre e bloco de estatísticas só do mestre, no banco (Tarefas 4 e 6).
5. **Mudar o papel** de um personagem que já está em combate não mexe na linha em andamento (Tarefa 6).
6. Linha de jogador **sem dono** não quebra os gatilhos do histórico, `atualizar_meu_participante` nem `trazer_de_volta` (Tarefa 4).

---

## ETAPA 1: papel e inimigos

### Task 1: O papel no dado e nas funções puras

**Files:**
- Modify: `src/regras/dnd5e/dados/monstros/tipos.ts` (tipo `Monstro`)
- Modify: `src/regras/dnd5e/dados/monstros/busca.ts` (`normalizarMonstro`, ~linha 61)
- Create: `src/bestiario/papeis.ts`, `src/bestiario/papeis.test.ts`
- Modify: `src/bestiario/meus.ts` (`novo`, `copiar`, mensagens de importar), `src/bestiario/meus.test.ts`

**Interfaces:**
- Produces:
  - `tipos.ts`: `export type PapelDePersonagem = 'inimigo' | 'aliado' | 'npc'` e `Monstro.papel?: PapelDePersonagem` (só em `origem: 'meu'`).
  - `papeis.ts`: `export const PAPEIS: readonly { id: PapelDePersonagem; nome: string; ajuda: string }[]` (nomes "Inimigo", "Aliado", "NPC"; ajudas: "Entra no combate com a vida escondida da mesa.", "Entra no combate e a mesa vê a vida dele.", "Só para consulta: não entra no combate."), `export function papelDe(m: { papel?: unknown }): PapelDePersonagem` (padrão `'inimigo'`), `export function entraNoCombate(m: { papel?: unknown }): boolean`.

- [ ] **Step 1: Escrever os testes que falham** em `papeis.test.ts`: `papelDe({})` e `papelDe({ papel: 'chefe' })` e `papelDe({ papel: 3 })` são `'inimigo'`; `papelDe({ papel: 'aliado' })` é `'aliado'`; `entraNoCombate` é `true` para inimigo e aliado e `false` para npc. Em `meus.test.ts`: `normalizarMonstro({ nome: 'X' }, 'meu').papel === 'inimigo'`; com `'npc'` fica `'npc'`; `normalizarMonstro({ nome: 'X', papel: 'aliado' }, 'srd').papel` é `undefined`; exportar e importar um personagem aliado preserva `'aliado'`; importar um arquivo `tomo-monstros` cujo monstro não tem `papel` dá `'inimigo'`; `meusMonstros.novo()` tem `nome === 'Novo personagem'` e `papel === 'inimigo'`; `meusMonstros.copiar(<monstro do SRD>).papel === 'inimigo'`.
- [ ] **Step 2: Rodar e ver falhar:** `npx vitest run src/bestiario` → falha (módulo e campo não existem).
- [ ] **Step 3: Implementar** o tipo, `papeis.ts` e o ajuste em `normalizarMonstro` (só quando `origem === 'meu'`, `papel: papelDe(d)`). `novo()` passa `nome: 'Novo personagem'`. Mensagens de `importarMonstros`: "Este arquivo não é uma lista de personagens do Tomo." e "Nenhum personagem encontrado no arquivo."; ajustar os testes que checam esses textos.
- [ ] **Step 4: Rodar:** `npx vitest run` e `npx tsc -b` → tudo passa.
- [ ] **Step 5: Commit** (`git add src/bestiario src/regras/dnd5e/dados/monstros`) com a mensagem "Personagens: papel Inimigo, Aliado ou NPC no dado, com padrão Inimigo".

### Task 2: Bestiário e editor com o papel

**Files:**
- Modify: `src/app/paginas/bestiario/Bestiario.tsx`, `src/app/paginas/bestiario/EditorMonstro.tsx`
- Modify: `src/app/estilos/componentes.css` (`.etiqueta--aliado`)
- Create: `e2e/meus-personagens.spec.ts`

**Interfaces:**
- Consumes: `PAPEIS`, `papelDe` (Tarefa 1).
- Produces: CSS `.etiqueta--aliado` (cor `var(--verde)` na borda e no texto); na lista, cada personagem `origem === 'meu'` mostra `<span className="etiqueta etiqueta--{papel}">{nome do papel}</span>` na linha de resumo (Inimigo usa `etiqueta--inimigo`, que já existe; NPC usa só `etiqueta`).

- [ ] **Step 1: Escrever os testes e2e que falham** em `e2e/meus-personagens.spec.ts` (sem conta: `ligarNuvem(page, { logado: false })`): (a) "criar um personagem: o papel é o primeiro campo e vem Inimigo": ir a `#/bestiario`, clicar "Novo personagem"; o primeiro controle da seção Identidade é o grupo "Papel" com "Inimigo" marcado (`aria-pressed`); escolher "Aliado" mostra a ajuda "a mesa vê a vida"; preencher "Nome" com "Capitã Lia"; voltar ao Bestiário e ver "Capitã Lia" com a etiqueta "Aliado" na aba "Meus personagens". (b) "os textos falam de personagens": a aba, o botão "Novo personagem", "Exportar meus personagens" e a mensagem vazia "Você ainda não tem personagens próprios." (c) "NPC mostra a etiqueta NPC e inimigo a etiqueta Inimigo" com fixtures. Para as fixtures, criar em `e2e/fichas.ts` a função `guardarPersonagensDoMestre(page, monstros: Monstro[])` que grava `tomo:monstros:v1` (usa `normalizarMonstro(..., 'meu')` do app para montar cada um).
- [ ] **Step 2: Rodar:** `npm run e2e -- e2e/meus-personagens.spec.ts` → falha.
- [ ] **Step 3: Implementar.** Textos a trocar em `Bestiario.tsx`: "Meus monstros (N)" → "Meus personagens (N)"; "Você ainda não tem monstros próprios. Crie um, importe um arquivo ou copie um do SRD." → "Você ainda não tem personagens próprios. Crie um, importe um arquivo ou copie um monstro do SRD."; "Novo monstro" → "Novo personagem"; "Exportar meus monstros" → "Exportar meus personagens" (arquivo `meus-personagens.json`); "Copiar para meus monstros" → "Copiar para meus personagens" (inclusive o `aria-label`); `aria-label="Arquivo de monstros"` → "Arquivo de personagens"; mensagem de importação → "N personagem importado" / "N personagens importados"; subtítulo → "Os monstros do SRD e os seus personagens (inimigos, aliados e NPCs). Os seus ficam na sua conta e só você vê."; `aria-label="Origem dos monstros"` → "Origem". Em `EditorMonstro.tsx`: "Excluir monstro" → "Excluir personagem" e os textos do diálogo de exclusão. No editor, **o primeiro campo da seção Identidade** é `<div className="segmentos" role="group" aria-label="Papel">` com um botão `aria-pressed` por papel (`PAPEIS`) e, abaixo, a `ajuda` do papel marcado; só aparece para `m.origem === 'meu'`.
- [ ] **Step 4: Rodar** `npm run e2e` e `npx tsc -b` → passam.
- [ ] **Step 5: Commit** "Bestiário: Meus personagens, com o papel como primeiro campo do editor".

### Task 3: Inimigos do Meus personagens no combate (publica a Etapa 1)

**Files:**
- Modify: `src/app/paginas/bestiario/Bestiario.tsx` (`SeletorDeMonstro` ganha `paraCombate?: boolean`)
- Modify: `src/app/paginas/campanhas/Combate.tsx` (`DialogoMonstro` passa `paraCombate`)
- Modify: `e2e/nuvem-simulada.ts` (RPC `adicionar_monstros`)
- Create: `e2e/combate-personagens.spec.ts`

**Interfaces:**
- Produces: com `paraCombate`, a aba "Meus personagens" lista só `papelDe(m) === 'inimigo'` nesta etapa (comentário no código: a Tarefa 6 troca por `entraNoCombate`), e o contador da aba conta a lista filtrada. Mock `adicionar_monstros` igual ao banco: para cada item cria uma linha `tipo: 'monstro'` sem vida pública (`pv`, `pv_max`, `pv_temp` nulos, `personagem_id` e `usuario` nulos) e uma linha em `segredos_do_combate` com `pv`, `pv_max`, `ca`, `condicoes: []` e `monstro`.

- [ ] **Step 1: Escrever os testes que falham** em `combate-personagens.spec.ts` (mestre da campanha `EU`, combate aberto, fixtures com um Inimigo "Orc Chefe", um Aliado "Capitã Lia" e um NPC "Mercador Bram" em `tomo:monstros:v1`): "a janela do combate lista só o inimigo e não o NPC nem, ainda, o aliado": abrir "Monstro"; a aba "Meus personagens" mostra "Orc Chefe" e **não** mostra "Mercador Bram" (nem ao buscar "Bram"); "o inimigo entra com a vida escondida e a marca vermelha": escolher "Orc Chefe" → "Adicionar ao combate"; a linha tem a etiqueta "Inimigo" e, na nuvem simulada, a linha de `participantes` tem `pv` nulo e o segredo tem o `pv` do personagem.
- [ ] **Step 2: Rodar:** `npm run e2e -- e2e/combate-personagens.spec.ts` → falha.
- [ ] **Step 3: Implementar** a prop, o filtro e o mock.
- [ ] **Step 4: Verificar tudo:** `npx tsc -b`, `npx vitest run`, `npm run e2e`.
- [ ] **Step 5: Commit** "Combate: a aba Meus personagens lista os inimigos (NPC fora)"; publicar nas três branches. **Etapa 1 entregue.**

---

## ETAPA 2: aliado com vida visível

### Task 4: Migração 0022 `adicionar_aliados` e testes do banco

**Files:**
- Create: `supabase/migrations/0022_adicionar_aliados.sql`
- Modify: `supabase/testes/rls.sql` (nova seção "Aliados criaturas (0022)" logo antes da linha que apaga o combate e confere "encerrar o combate apaga participantes…")

**Interfaces:**
- Produces: `public.adicionar_aliados(c uuid, aliados jsonb) returns void`, `security invoker`, `set search_path = ''`, `execute` só para `authenticated`. Cada item de `aliados`: `{ nome, resumo, foto, desempate, pv, pv_max, ca, monstro }`. Para cada item insere em `participantes` (`tipo 'jogador'`, `personagem_id` e `usuario` nulos, `pv`, `pv_max`, `pv_temp 0`, `ca`, `condicoes '{}'`) e, com o `id` devolvido, em `segredos_do_combate` (`participante_id`, `pv`, `pv_max`, `pv_temp 0`, `ca`, `monstro`). Tudo ou nada, como `adicionar_monstros` (0012/0013).

- [ ] **Step 1: Escrever os testes do banco** em `rls.sql`, no estilo da seção de `adicionar_monstros`: "mestre adiciona aliados criatura de uma vez" (2 linhas `tipo = 'jogador'` com `personagem_id` e `usuario` nulos e 2 segredos com `monstro` não vazio); "jogadora vê a vida do aliado mas não o segredo" (`pv` visível, `count(*)` de `segredos_do_combate` igual a 0 para ela); "jogadora não adiciona aliados" (`insufficient_privilege`); "aliado sem vida não entra e nada fica pela metade" (`not_null_violation`, contagem de `participantes` e `segredos_do_combate` inalterada); "mestre muda a vida do aliado e o histórico registra" (uma entrada `tipo = 'vida'` com o nome do aliado, `de` e `para` certos); "jogadora não mexe na vida do aliado" (`update` não altera nenhuma linha e `atualizar_meu_participante` no aliado dá `insufficient_privilege`); "não dá para trazer de volta um aliado criatura" (`trazer_de_volta` levanta exceção).
- [ ] **Step 2: Rodar** `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` → falha (função não existe).
- [ ] **Step 3: Escrever a migração** seguindo `0013_ficha_escondida_do_mestre.sql` (`create or replace`, `revoke … from public, anon`, `grant … to authenticated`) e um comentário de cabeçalho em português dizendo por que o aliado não tem coluna nova ("jogador sem dono e sem ficha é o aliado criado pelo mestre").
- [ ] **Step 4: Rodar** `rodar.sh` → termina em "RLS: tudo certo" (a migração roda duas vezes, como o script já faz).
- [ ] **Step 5: Commit** "Banco: adicionar_aliados (migração 0022)". Depois, **aplicar no Supabase** com a ferramenta `apply_migration` (projeto `msvdwmrpzgyexjmcxsje`, nome `adicionar_aliados`, o mesmo SQL) e conferir com `execute_sql` que a função existe, `anon` não executa e `authenticated` executa. Só então publicar (`git push` nas três branches).

### Task 5: Regras e chamadas do aliado no app

**Files:**
- Modify: `src/combate/regras.ts`, `src/combate/regras.test.ts`
- Modify: `src/nuvem/combate.ts`, `src/nuvem/combate.test.ts`

**Interfaces:**
- Produces:
  - `regras.ts`: `export function ehAliadoCriatura(p: { tipo: 'jogador' | 'monstro'; personagem_id: string | null; usuario: string | null }): boolean` — `true` só para `tipo === 'jogador'` sem ficha e sem dono.
  - `combate.ts`: `export function corpoDeCriatura(l: ReturnType<typeof linhasDeMonstros>[number]): { nome: string; resumo: string; foto: string | null; desempate: number; pv: number; pv_max: number; ca: number; monstro: Monstro }` (extraído do mapeamento que `adicionarMonstros` já faz, que passa a usá-lo) e `export async function adicionarAliados(combateId: string, m: Monstro, quantidade: number, rolar: boolean, existentes: string[]): Promise<void>` (chama a RPC `adicionar_aliados` com `{ c, aliados }`).

- [ ] **Step 1: Escrever os testes que falham:** `ehAliadoCriatura` é `true` para `{ tipo: 'jogador', personagem_id: null, usuario: null }` e `false` para jogador com ficha, jogador com dono e sem ficha, e monstro (com ou sem ficha); `corpoDeCriatura` de "Goblin" × 2 devolve nomes "Goblin 1" e "Goblin 2", `pv`/`pv_max` do segredo e `ca` do monstro.
- [ ] **Step 2: Rodar:** `npx vitest run src/combate src/nuvem` → falha.
- [ ] **Step 3: Implementar** as três funções, sem mudar o comportamento de `adicionarMonstros`.
- [ ] **Step 4: Rodar** `npx vitest run` e `npx tsc -b` → passam.
- [ ] **Step 5: Commit** "Combate: regra do aliado criatura e chamada de adicionar_aliados".

### Task 6: A linha do aliado e a entrada por papel

**Files:**
- Modify: `src/app/paginas/campanhas/Combate.tsx` (`Linha`, `danoComoMestre`, `rolarIniciativaDosMonstros`, `aoAdicionar` de `DialogoMonstro`)
- Modify: `src/app/paginas/bestiario/Bestiario.tsx` (o filtro de `paraCombate` passa a `entraNoCombate`)
- Modify: `e2e/nuvem-simulada.ts` (RPC `adicionar_aliados`), `e2e/combate-personagens.spec.ts`

**Interfaces:**
- Consumes: `ehAliadoCriatura`, `adicionarAliados`, `entraNoCombate`, `papelDe`, `alterarVidaDoJogador`, `alterarParticipante`, `ajustarVidaSimples`.
- Produces: comportamento do aliado no combate, descrito nos passos. Mock `adicionar_aliados` igual ao banco (linha `tipo: 'jogador'`, `personagem_id` e `usuario` nulos, vida e CA públicas, mais o segredo com o bloco).

- [ ] **Step 1: Escrever os testes e2e que falham** (acrescentar a `combate-personagens.spec.ts`, mesmas fixtures da Tarefa 3): "o aliado entra com vida visível, marca verde e bloco só no segredo"; "aliado com quantidade 3 vira três linhas numeradas" ("Capitã Lia 1" a "3"); "o mestre mexe na vida do aliado direto: − e + mudam a linha e não criam ajuste" (`ajustes_de_vida` continua vazia); "a condição do aliado vai direto para a linha"; "aliado a 0 PV: sem testes contra a morte nem Trazer de volta, e dá para tirar do combate"; "o NPC não aparece na janela do combate, nem buscando pelo nome"; "Iniciativa das criaturas rola para inimigos e aliados sem iniciativa"; "uma pessoa que não é o mestre vê o aliado com a vida e sem botões de mexer" (campanha em que `EU` é jogador e há uma linha de aliado); "trocar o papel depois não muda a linha em andamento" (entrar como Inimigo, mudar o papel para Aliado no armazenamento e recarregar: a linha continua `tipo: 'monstro'`).
- [ ] **Step 2: Rodar:** `npm run e2e -- e2e/combate-personagens.spec.ts` → falham os novos.
- [ ] **Step 3: Implementar** em `Combate.tsx`: (a) `aoAdicionar` escolhe a chamada pelo `papelDe(m)` (`inimigo` → `adicionarMonstros`, `aliado` → `adicionarAliados`); (b) em `Linha`, com `const aliado = ehAliadoCriatura(p)`: marca `etiqueta etiqueta--aliado` "Aliado" ao lado do resumo (como a do inimigo); `mexer` do mestre usa `alterarVidaDoJogador` com `ajustarVidaSimples` sobre `p.pv`, `p.pv_max`, `p.pv_temp` e **não** chama `pedirAjuste`; `marcarCondicao` usa `alterarParticipante(p.id, { condicoes })`; `TestesDeMorte` não aparece para aliado; (c) `danoComoMestre` trata `ehAliadoCriatura(alvo)` antes do ramo de jogador, direto na linha; (d) `rolarIniciativaDosMonstros` inclui `ehAliadoCriatura(p)` entre os sem iniciativa, o botão passa a "Iniciativa das criaturas" e o aviso usa "criatura/criaturas". Em `Bestiario.tsx`, trocar o filtro da Tarefa 3 por `entraNoCombate`.
- [ ] **Step 4: Verificar tudo:** `npx tsc -b`, `npx vitest run`, `npm run e2e`.
- [ ] **Step 5: Commit** "Combate: aliados criatura entram com vida visível e o mestre os controla".

### Task 7: Tirar o fluxo antigo de fichas, documentar e publicar a Etapa 2

**Files:**
- Modify: `src/app/paginas/campanhas/Combate.tsx` (remover `DialogoMeusPersonagens`, o estado `meus`, o botão "Meus personagens" da barra e o `aoEscolher` dele; manter `linhaDaFicha`, que "Jogadores da mesa" usa)
- Modify: `src/nuvem/combate.ts` (remover `adicionarFichasEscondidas` e `LinhaEscondida`)
- Modify: `README.md` (seção do combate e do Bestiário), `docs/superpowers/specs/2026-11-28-meus-personagens-design.md` (marcar as duas etapas como entregues)
- Test: `e2e/combate-personagens.spec.ts`

- [ ] **Step 1: Escrever o teste que falha:** "o botão Meus personagens das fichas completas não existe mais": a barra do mestre não tem o botão "Meus personagens" nem os botões "Aliado" e "Escondido".
- [ ] **Step 2: Rodar:** `npm run e2e -- e2e/combate-personagens.spec.ts` → falha.
- [ ] **Step 3: Implementar** a remoção; o `tsc` (com `noUnusedLocals`) aponta o que sobrar sem uso. Linhas de combates em andamento que vieram de fichas escondidas continuam sendo desenhadas como hoje (nenhuma regra de leitura muda).
- [ ] **Step 4: Verificar tudo:** `npx tsc -b`, `npx vitest run`, `npm run e2e`, `rodar.sh`.
- [ ] **Step 5: Commit** "Combate: sai o fluxo de fichas como Aliado ou Escondido; Meus personagens é o caminho" e publicar nas três branches. **Etapa 2 entregue.**
