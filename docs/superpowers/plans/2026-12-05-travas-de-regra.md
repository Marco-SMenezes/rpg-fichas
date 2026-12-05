# Travas de regra (magias e evolução) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Impor as regras do PHB 2014 para escolha de magias e evolução, no motor e nas telas, com liberações do mestre.

**Architecture:** Um módulo novo `motor/travas.ts` responde "por que não pode?" comparando a ficha com as magias de referência num contexto (criação, ficha, subida). `magias.ts` e `progressao.ts` chamam esse módulo; as telas só mostram o motivo. Liberações do mestre e opções de campanha são chaves genéricas (`ajustes_de_nivel.liberacao`, `campanhas.opcoes`); cada sistema declara as suas em uma lista.

**Tech Stack:** React 19, TypeScript, Vitest, Playwright, Supabase (migração 0026).

**Spec:** `docs/superpowers/specs/2026-12-05-travas-de-regra-design.md`

## Global Constraints

- Haverá mais sistemas: nada em `src/regras/liberacoes.ts`, `src/regras/sistemas.ts`, no banco ou nas telas de liberação e opção presume `dnd5e`. Não criar sistema novo.
- Textos em português do Brasil; botão desabilitado sempre com motivo em texto visível.
- Nunca apagar magia sozinho. `Personagem.versao` continua 1; campos novos são opcionais.
- Não formatar arquivos de `.prettierignore`. Ler `magias.ts` de dados, `Combate.tsx` e `paginas.css` só por trecho.
- Repositório público: sem chave, e-mail ou PDF. Commits pequenos em português. Push e aplicação no Supabase só com autorização do Marco.
- `getByRole` por nome com `exact: true` quando houver nomes parecidos.

## Review Focus

- Ficha acima do limite sobe de nível: nada some, a subida conclui, o aviso continua (Tarefa 4).
- Desmarcar e marcar de novo na mesma janela, na troca da subida: não pode virar duas trocas (Tarefas 3 e 4).
- Recado de liberação aplicado duas vezes (dois focos seguidos): conta uma cópia só (Tarefa 5).
- Cavaleiro Arcano 3º nível já com 1 magia fora de abjuração/evocação: a segunda é recusada com motivo (Tarefa 2).
- Celular sem internet com resposta antiga guardada: vale a guardada, sem ficar em "Conferindo" (Tarefa 9).

## Auxiliar dos testes de motor

Em `travas.test.ts`: `em(classeId, nivel, subclasseId = null, magias: string[] = []) : Personagem`, feito de `{ ...criarPersonagem(base(classeId)), nivel, subclasseId, magias: magias.map(id => ({ id, preparada: false })) }`, com `base` igual ao de `magias.test.ts` ("escolha de magias na criação e ao subir de nível").

---

### Tarefa 0: Linha de base

- [ ] Criar a branch `travas-de-regra` no clone.
- [ ] `npm ci` e `npx playwright install chromium`.
- [ ] `npx tsc -b`, `npx vitest run`, `npm run e2e`. Esperado: tipos ok, 534 de regras, 340 no navegador (6 pulados). Anotar qualquer falha anterior à mudança.

### Tarefa 1: Quantidades, grimório e Arcana Mística

**Files:** Create `src/regras/dnd5e/motor/travas.ts`, `travas.test.ts`. Modify `motor/magias.ts`, `tipos.ts` (`magias: { id; preparada; copiada?: boolean }[]`).

**Interfaces (Produces):**
- `limiteDoGrimorio(p: Personagem): number | null` (só mago)
- `circulosDeArcana(p: Personagem): number[]` (só bruxo)
- `contagemDeMagias(p)` ganha `grimorio: number` (nível ≥ 1 sem `copiada`) e `arcana: number`; `conhecidas` deixa de incluir arcana
- `excessos(p: Personagem): string[]` (frases, vazia se tudo certo)

- [ ] Testes que falham:

```ts
it('grimório: 6 no 1º e +2 por nível', () => {
  expect(limiteDoGrimorio(em('mago', 1))).toBe(6)
  expect(limiteDoGrimorio(em('mago', 5, 'evocacao'))).toBe(14)
  expect(limiteDoGrimorio(em('clerigo', 5, 'vida'))).toBeNull()
})
it('Arcana Mística: um círculo no 11º, quatro no 17º', () => {
  expect(circulosDeArcana(em('bruxo', 10, 'corruptor'))).toEqual([])
  expect(circulosDeArcana(em('bruxo', 11, 'corruptor'))).toEqual([6])
  expect(circulosDeArcana(em('bruxo', 17, 'corruptor'))).toEqual([6, 7, 8, 9])
})
it('arcana não conta como conhecida', () => {
  const c = contagemDeMagias(em('bruxo', 11, 'corruptor', ['bruxaria', 'circulo-da-morte']))
  expect(c).toMatchObject({ conhecidas: 1, arcana: 1 })
})
it('excessos aponta a categoria', () => {
  const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar', 'amizade'])
  expect(excessos(p)).toEqual([expect.stringMatching(/Truques 4\/3/)])
})
```

- [ ] `npx vitest run src/regras/dnd5e/motor/travas` → FAIL.
- [ ] Implementar. `magiasDisponiveis` passa a oferecer, acima do maior espaço, só os círculos de `circulosDeArcana`.
- [ ] Rodar de novo e a suíte inteira → PASS. Commit.

### Tarefa 2: Restrição de escola

**Files:** `motor/travas.ts`, `travas.test.ts`, `motor/progressao.ts` (`magiasTravadas`).

**Interfaces:** `regraDeEscola(p): { escolas: string[]; livres: number } | null`; `foraDaEscola(p): number`. Valores de `escolas` iguais a `Magia.escola` (`'abjuração' | 'evocação'`, `'encantamento' | 'ilusão'`).

- [ ] Testes:

```ts
it('livres por nível', () => {
  const livres = (n: number) => regraDeEscola(em('guerreiro', n, 'cavaleiro-arcano'))!.livres
  expect([3, 7, 8, 14, 20].map(livres)).toEqual([1, 1, 2, 3, 4])
})
it('truque não conta na escola', () => {
  expect(foraDaEscola(em('guerreiro', 3, 'cavaleiro-arcano', ['luz', 'mensagem']))).toBe(0)
})
it('segunda magia fora da escola é recusada', () => {
  const p = em('guerreiro', 3, 'cavaleiro-arcano', ['sono'])
  expect(motivoParaMarcar(p, 'queda-suave', { tipo: 'criacao' })).toMatch(/abjuração/i)
  expect(motivoParaMarcar(p, 'escudo-arcano', { tipo: 'criacao' })).toBeNull()
})
it('Trapaceiro Arcano não desmarca Mãos Mágicas', () => {
  expect(magiasTravadas('ladino', 'trapaceiro-arcano', 3, {})).toEqual({ 'maos-magicas': 'Trapaceiro Arcano' })
})
```

- [ ] FAIL → implementar (`motivoParaMarcar` pode nascer aqui só com a escola) → PASS. Com Mãos Mágicas ausente, o último truque livre fica reservado para ela. Commit.

### Tarefa 3: Marcar, desmarcar e preparar por contexto

**Também cria** `src/regras/liberacoes.ts` (+ teste) e `liberacoes?: Record<string, number>` em `Personagem`: `temLiberacao(f, chave): boolean`, `somarLiberacao<T>(f: T, chave): T`, `gastarLiberacao<T>(f: T, chave): T`, `encerrarLiberacao<T>(f: T, chave): T`, com `T extends { liberacoes?: Record<string, number> }`. Teste: somar duas e gastar uma deixa uma; encerrar zera; gastar sem saldo não fica negativo.

**Files:** `motor/travas.ts`, `motor/magias.ts`, testes.

**Interfaces (Produces):**
```ts
type ContextoDeMagias = { tipo: 'criacao' } | { tipo: 'ficha'; base: Personagem['magias'] } | { tipo: 'nivel'; base: Personagem['magias']; trocaDeTruque?: boolean }
motivoParaMarcar(p: Personagem, id: string, ctx: ContextoDeMagias): string | null
motivoParaDesmarcar(p: Personagem, id: string, ctx: ContextoDeMagias): string | null
motivoParaPreparar(p: Personagem, id: string): string | null   // desligar é sempre null
alternarMagia(p, id, ctx = { tipo: 'criacao' }): Personagem     // devolve p se houver motivo
alternarPreparada(p, id): Personagem                            // idem
```
`base` são as magias de quando a janela abriu. `temLiberacao(p, 'editar-magias')` faz `ficha` e `nivel` se comportarem como `criacao`.

- [ ] Testes (um `it` por linha da tabela "O que sai e quando" do spec, mais):

```ts
const ficha = (p: Personagem) => ({ tipo: 'ficha' as const, base: p.magias })
it('truque não passa do limite', () => {
  const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar'])
  expect(alternarMagia(p, 'amizade').magias).toHaveLength(3)
  expect(motivoParaMarcar(p, 'amizade', { tipo: 'criacao' })).toMatch(/3 truques/)
})
it('na ficha não desmarca magia conhecida, mas desfaz a que acabou de marcar', () => {
  const p = em('bardo', 3, 'conhecimento', ['enfeiticar-pessoa'])
  expect(motivoParaDesmarcar(p, 'enfeiticar-pessoa', ficha(p))).toMatch(/subir de nível/i)
  const mais = alternarMagia(p, 'sono', ficha(p))
  expect(motivoParaDesmarcar(mais, 'sono', ficha(p))).toBeNull()
})
it('subida troca uma conhecida, não duas, e nenhum truque', () => {
  const p = em('bardo', 4, 'conhecimento', ['luz', 'enfeiticar-pessoa', 'sono'])
  const ctx = { tipo: 'nivel' as const, base: p.magias }
  const uma = alternarMagia(p, 'sono', ctx)
  expect(motivoParaDesmarcar(uma, 'enfeiticar-pessoa', ctx)).toMatch(/uma troca/i)
  expect(motivoParaDesmarcar(p, 'luz', ctx)).toMatch(/truque/i)
  const volta = alternarMagia(uma, 'sono', ctx)
  expect(motivoParaDesmarcar(volta, 'enfeiticar-pessoa', ctx)).toBeNull()
})
it('excesso pode ser desmarcado só até o limite', () => {
  const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar', 'amizade'])
  const menos = alternarMagia(p, 'amizade', ficha(p))
  expect(menos.magias).toHaveLength(3)
  expect(motivoParaDesmarcar(menos, 'luz', ficha(menos))).not.toBeNull()
})
it('com a opção da campanha, a subida troca um truque, não dois', () => {
  const p = em('bardo', 4, 'conhecimento', ['luz', 'mensagem'])
  const ctx = { tipo: 'nivel' as const, base: p.magias, trocaDeTruque: true }
  const uma = alternarMagia(p, 'luz', ctx)
  expect(uma.magias).toHaveLength(1)
  expect(motivoParaDesmarcar(uma, 'mensagem', ctx)).toMatch(/um truque/i)
})
it('preparar para no limite e desligar é livre', () => { /* clérigo com limite N: N+1ª recusada; desligar uma libera */ })
it('uma arcana por círculo', () => {
  const p = em('bruxo', 11, 'corruptor', ['circulo-da-morte'])
  expect(motivoParaMarcar(p, 'portal-arcano', { tipo: 'criacao' })).toMatch(/Arcana Mística/)
})
it('Segredos Mágicos não passam do total', () => { /* bardo conhecimento 6º: 3ª magia fora da lista recusada */ })
```

- [ ] FAIL → implementar → PASS. Conferir que os testes antigos de `magias.test.ts` e `classes-conjuradoras.test.ts` seguem verdes. Commit.

### Tarefa 4: Subida de nível no motor

**Files:** `motor/progressao.ts`, `motor/travas.ts`, testes.

**Interfaces:** `EscolhasDeNivel` ganha `novasMagias?: Personagem['magias']` e `trocaDeTruque?: boolean`; `problemaNasMagiasDoNivel(depois: Personagem, antes: Personagem['magias'], novas: Personagem['magias'], trocaDeTruque = false): string | null`. `subirDeNivel` aplica `novasMagias` depois de validar; sem o campo, mantém as magias.

- [ ] Testes: truque trocado sem `trocaDeTruque` lança; com ele, um passa e dois lançam; truque exigido não sai; duas trocas de magia lançam erro `/uma troca/i`; troca por magia de círculo sem espaço lança; ficha acima do limite sobe sem `novasMagias` e mantém todas; ficha acima do limite não ganha magia nova na categoria; subclasse de outra classe lança; especialização repetida lança; incremento que leva atributo a 21 lança.
- [ ] FAIL → implementar → PASS (inclui `criarEmNivel` e `e2e/fichas.ts`). Commit.

**Círculo por nível e escola na troca.** `excessoDeCirculo(p): { circulo: number; tem: number; maximo: number }[]` em `motor/travas.ts`; entra em `motivoParaMarcar`, `excessos` e `problemaNasMagiasDoNivel`. `Personagem.magias` ganha `aprendidaNo?: number`, preenchido por `alternarMagia` com `p.nivel`.

- [ ] Testes: mago 3º aceita 2 magias de 2º círculo no grimório e recusa a 3ª (`/2º círculo/`); bardo 3º idem (1 nova + 1 troca); mago 1º→ sem restrição de 1º círculo; cópia não conta; magia marcada guarda `aprendidaNo`; Cavaleiro Arcano na subida não troca magia de abjuração só por uma de outra escola.

### Tarefa 5: Cópia no grimório e recados (motor)

**Files:** `motor/travas.ts`, `motor/xp.ts`, Create `src/regras/dnd5e/campanha.ts`, `src/regras/sistemas.ts` (+ teste).

**Interfaces:**
```ts
// src/regras/sistemas.ts (genérico)
interface OpcaoDeCampanha { chave: string; rotulo: string; ajuda: string }          // nasce desligada
interface LiberacaoDoMestre { chave: string; rotulo: string; valePara: (ficha: { classe: string | null }) => boolean }
interface RegrasDeCampanha { opcoes: OpcaoDeCampanha[]; liberacoes: LiberacaoDoMestre[] }
regrasDeCampanha(sistema: string): RegrasDeCampanha                                 // sem lista: tudo vazio
```
`dnd5e/campanha.ts` exporta a lista do 5e: opção `troca-de-truques`; liberações `editar-magias` e `copiar-magia` (só `classe === 'mago'`). No motor: `custoDaCopia(p, magiaId): { po: number; horas: number }`; `motivoParaCopiar(p, magiaId): string | null`; `copiarParaGrimorio(p, magiaId): Personagem`; `aplicarRecadoDeNivel` aceita `liberacao?: string | null` e devolve `{ ficha, mudou, reconhecido }`.

- [ ] Testes:

```ts
it('sistema sem lista não tem opção nem liberação', () => {
  expect(regrasDeCampanha('outro')).toEqual({ opcoes: [], liberacoes: [] })
})
it('custo: 50 po e 2 h por círculo, metade na escola', () => {
  expect(custoDaCopia(em('mago', 5, 'abjuracao'), 'bola-de-fogo')).toEqual({ po: 150, horas: 6 })
  expect(custoDaCopia(em('mago', 5, 'evocacao'), 'bola-de-fogo')).toEqual({ po: 75, horas: 3 })
})
it('copiar gasta ouro e uma liberação, e não conta no grimório', () => {
  const p = { ...em('mago', 5, 'abjuracao'), liberacoes: { 'copiar-magia': 1 }, moedas: { pc: 0, pp: 0, pe: 0, po: 200, pl: 0 } }
  const c = copiarParaGrimorio(p, 'bola-de-fogo')
  expect(c.moedas.po).toBe(50)
  expect(temLiberacao(c, 'copiar-magia')).toBe(false)
  expect(contagemDeMagias(c).grimorio).toBe(0)
})
it('recusa sem liberação, sem ouro, círculo alto ou repetida', () => { /* quatro expects em motivoParaCopiar */ })
it('o mesmo recado de cópia conta uma vez', () => {
  const r = { id: 7, xp: null, liberar: null, liberacao: 'copiar-magia' }
  const um = aplicarRecadoDeNivel(em('mago', 5), r).ficha
  expect(aplicarRecadoDeNivel(um, r).ficha.liberacoes).toEqual({ 'copiar-magia': 1 })
})
it('chave desconhecida não muda a ficha nem é reconhecida', () => {
  const r = { id: 8, xp: null, liberar: null, liberacao: 'coisa-nova' }
  expect(aplicarRecadoDeNivel(em('mago', 5), r)).toMatchObject({ mudou: false, reconhecido: false })
})
```

- [ ] FAIL → implementar → PASS. Commit.

### Tarefa 6: Telas de magia

**Files:** `ficha/blocos/Magias.tsx`, `ficha/Dialogos.tsx`, `criacao/Criacao.tsx`, `e2e/travas-magias.spec.ts`.

**Interfaces:** `SeletorDeMagias` ganha `contexto: 'criacao' | 'ficha' | 'nivel'` e `base?: Personagem['magias']`. `DialogoMagias` tira a `base` ao abrir. `DialogoNivel` usa `p.magias` como base, recebe `trocaDeTruque: boolean` (falso até a Tarefa 9 ligar) e envia os dois.

- [ ] E2E que falham: criação de mago não deixa marcar o 4º truque e mostra o motivo; na ficha do bardo a magia antiga vem desabilitada e a recém-marcada se desfaz; reabrir a janela trava a recém-marcada; subida de bardo troca uma só; checkbox "preparada" para no limite; ficha com excesso mostra aviso; com a liberação `editar-magias`, troca livre e "Concluir edição" trava de novo; com uma `copiar-magia`, "Copiar para o grimório" mostra custo, confirma e desconta o ouro.
- [ ] FAIL → implementar → PASS nos dois projetos (celular e computador). Texto da criação "Dá para mudar tudo depois" passa a dizer o que muda depois. Commit.

### Tarefa 7: Banco (0026)

**Files:** Create `supabase/migrations/0026_liberacoes_e_opcoes.sql`; modify `supabase/testes/rls.sql`.

**Colunas:** `campanhas.opcoes jsonb not null default '{}'`, restrita a objeto; `ajustes_de_nivel.liberacao text`, no formato `^[a-z0-9-]{1,40}$`. Nenhuma chave de sistema no SQL.

- [ ] Testes de RLS antes: mestre muda `opcoes`; jogador não muda; `opcoes` que não é objeto é recusado; mestre insere `liberacao` em campanha sem XP automático, também numa personalizada; `xp` continua recusado nelas; jogador e intruso não inserem; ficha não vinculada é recusada; dois tipos no mesmo recado violam a restrição; formato inválido é recusado; dona confirma.
- [ ] Migração idempotente: colunas `if not exists`, restrições `ajustes_de_nivel_um_tipo` e a das novas colunas recriadas, política de insert separando XP de liberação.
- [ ] Esta máquina não tem Postgres: os testes rodam no job "banco" do `verificar.yml` ao abrir um PR (pedir autorização para o push). Esperado: "RLS: tudo certo". Commit.

### Tarefa 8: Opções da campanha e liberações na mesa

**Files:** `nuvem/campanhas.ts` (campo `opcoes: Record<string, boolean>`), `campanhas/Campanhas.tsx`, `campanhas/Campanha.tsx`, `campanhas/OpcoesDeRegra.tsx` e `campanhas/AcoesDeLiberacao.tsx` (novos, desenhados a partir de `regrasDeCampanha(c.sistema)`), `nuvem/nivel.ts` (+ `nivel.test.ts`), `combate/ponte.ts` (só confirma recado `reconhecido`), `e2e/nuvem-simulada.ts`, `e2e/travas-mesa.spec.ts`.

**Interfaces:** `enviarLiberacaoDoMestre(campanhaId, usuario, personagemId, chave)`; `RecadoDeNivel` ganha `liberacao: string | null`.

- [ ] Testes: em D&D 5e a caixa "Trocar um truque ao subir de nível" nasce desmarcada e o mestre liga e desliga; campanha personalizada não mostra caixa nem botão; mestre vê "Liberar editar magias" sem XP automático; "Liberar cópia" só em mago; dois cliques dão duas cópias; a ficha do jogador ganha o botão; "aguardando" aparece também sem XP automático; chave desconhecida fica pendente; a simulação espelha a política nova.
- [ ] FAIL → implementar → PASS. Commit.

### Tarefa 9: Regras da campanha na ficha, subida e importação

**Files:** `nuvem/nivel.ts`, `ficha/useSobXp.ts`, `ficha/Ficha.tsx`, `ficha/Dialogos.tsx`, `ficha/blocos/Evolucao.tsx`, `ficha/contexto.ts`, `armazenamento/personagens.ts` (+ teste), `e2e/xp-ficha.spec.ts`.

**Interfaces:** `perguntarRegrasDaCampanha(fichaId): Promise<{ sobXp: boolean; opcoes: Record<string, boolean> } | null>` substitui `perguntarSobXp` (uma opção vale se alguma campanha da ficha a tiver); `useRegrasDaCampanha(fichaId, perguntar): { sobXp: boolean; opcoes: Record<string, boolean>; conferencia: 'ok' | 'conferindo' | 'falhou' }` substitui `useSobXp`.

- [ ] Testes: em campanha com a opção, a subida troca um truque; sem campanha ou sem resposta guardada, não troca; com resposta guardada e sem internet, vale a guardada. Importar e duplicar removem `subidaLiberada` e `liberacoes`; logado, sem guardado e nuvem lenta → botão desabilitado com "Conferindo a campanha…"; falha → mensagem de internet e nova tentativa em `focus`/`online`; guardado sem XP e nuvem fora → botão livre; sem conta → livre. Status `iniciando` conta como conferindo.
- [ ] FAIL → implementar → PASS. Commit.

### Tarefa 10: Confirmações

**Files:** `componentes/Confirmar.tsx` (novo, sobre `Dialogo`), `blocos/Vitais.tsx`, `blocos/Magias.tsx`, `blocos/Classe.tsx`, `e2e/travas-confirmar.spec.ts`.

- [ ] Testes: "Encher vida", devolver espaço e devolver recurso pedem confirmação; cancelar não muda; gastar segue em um toque.
- [ ] FAIL → implementar (sem reformatar `Vitais.tsx`) → PASS. Commit.

### Tarefa 11: Conferência e entrega

- [ ] `npx tsc -b`, `npx vitest run`, `npm run e2e`, `npm run build`: tudo verde, com os números anotados.
- [ ] Revisão da branch inteira contra o spec.
- [ ] Com autorização do Marco, nesta ordem: push e PR (roda o RLS), aplicar a 0026 no Supabase, publicar em `main` e `ccr-2018480f-o7pb8z`.
- [ ] Passar o resumo para a sessão que coordena atualizar o `contexto.md` e o `decisoes.md`.
