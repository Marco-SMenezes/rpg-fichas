# Tomo

Site de fichas de D&D 5e (PHB 2014, em português do Brasil). React 19, TypeScript e Vite; Supabase (projeto `msvdwmrpzgyexjmcxsje`); publicado no GitHub Pages (https://marco-smenezes.github.io/rpg-fichas/, repositório `marco-smenezes/rpg-fichas`).

O estado do trabalho (status, pendências, decisões) fica no segundo cérebro, no Drive: `SegundoCerebro/Projetos/site-fichas/contexto.md` e `decisoes.md`; leia o `contexto.md` ao começar. O hook `orientacao` mostra só branch, commits e o que está sem commit. Para detalhes de produto, o `README.md` tem a estrutura de pastas e as etapas; leia só a seção que precisar. Os desenhos estão em `docs/superpowers/specs/`; os planos das etapas entregues foram removidos (histórico no git).

## Mapa

`src/regras/dnd5e/` motor de regras puro · `src/combate/` e `src/nuvem/` combate e Supabase · `src/app/paginas/` telas · `src/bestiario/` personagens do mestre · `supabase/` migrações e testes de acesso · `e2e/` testes no navegador. Para "onde isso é feito?", use o subagente `explorador-do-codigo`.

## Contexto (economize)

- Não leia inteiros `magias.ts`, `frases.json`, `monstros/srd/*.json`, `paginas.css` nem `Combate.tsx` (~1000 linhas): use Grep e leia por trecho (`offset` e `limit`). O hook `arquivo-grande` recusa a leitura inteira de arquivo com mais de 40 KB ou 700 linhas.
- Para conferir, use `/verificar` (saída de 3 linhas) em vez de rodar os testes soltos. No fim de uma etapa, peça para atualizar o `contexto.md` no Drive.

## Regras que valem sempre

- Responda em português.
- Publique direto em `main` e também na branch `ccr-2018480f-o7pb8z` (e na branch da sessão). Commits pequenos, em português, terminando com as linhas de atribuição que o lembrete da sessão pedir (`Co-Authored-By` e `Claude-Session`).
- Nunca peça nem commite a chave `service_role` ou secret do Supabase. Só vale a URL do projeto e a chave publicável (`sb_publishable_…`). O hook `guarda-vazamento` barra o commit se achar uma chave, um e-mail em `supabase/`, um PDF ou um `.env`.
- O repositório é público: só conteúdo SRD (nada do Livro dos Monstros), sem PDFs, sem e-mail do dono em migração ou código. Não use o e-mail do usuário em pedidos a serviços externos.
- Antes de criar algo novo, use a skill `superpowers:brainstorming`. Para o visual, a skill `site-sem-cara-de-ia` (com `web-interface-guidelines`).
- O visual segue `docs/padrao-visual.md` (tokens em `src/app/estilos/tokens.css`). Mudança global: edite o token e o documento. Exceção numa tela: sobrescreva tokens em `src/app/estilos/excecoes.css`, escopado pela classe da tela, e registre no documento. Não mude o visual sem o Marco pedir.

## Comandos

- `npx tsc -b` (tipos), `npx vitest run` (regras), `npm run e2e` (navegador, celular e computador), `npm run build`.
- Banco: `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` deve terminar em "RLS: tudo certo". Se o Postgres local não existe (máquina nova) ou caiu (processo reiniciado), suba com `mkdir -p /var/lib/postgresql && chown postgres:postgres /var/lib/postgresql`, depois `su postgres -c "/usr/lib/postgresql/16/bin/initdb -D /var/lib/postgresql/tomo -A trust"` e `su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /var/lib/postgresql/tomo -o '-p 5433 -k /var/lib/postgresql' -l /var/lib/postgresql/tomo/log start"`.
- Skills do projeto: `/verificar` (tipos, regras e navegador, saída enxuta), `/publicar` (verifica, commita e publica) e `/nova-migracao` (migração com testes de acesso).

## Formatação

O Prettier está configurado em `.prettierrc.json` e o hook formata o arquivo a cada edição. Os arquivos que já estavam fora do padrão ficam em `.prettierignore` e são pulados: não os formate no meio de outra mudança (o diff vira enorme), principalmente `Combate.tsx`, `Vitais.tsx` e os dados do jogo (`src/regras/dnd5e/dados/`).

## Banco (Supabase)

- Migrações numeradas em `supabase/migrations/`, idempotentes (rodam duas vezes), com testes em `supabase/testes/rls.sql`. Escreva o teste antes, veja falhar, depois a migração.
- Aplique no Supabase (`apply_migration`) só depois do `rodar.sh` passar e **antes** de publicar o código que depende dela.
- O segredo do combate vale: a vida, a CA e o bloco dos monstros ficam em `segredos_do_combate`, que só o mestre lê. A mesa lê `participantes`. Linha de monstro não tem vida pública.

## Testes no navegador (`e2e/`)

Usam uma nuvem simulada em memória (`e2e/nuvem-simulada.ts`: `ligarNuvem`, `participante`, `campanha`) e fichas prontas pelo motor (`e2e/fichas.ts`: `guerreiro`, `guardarFichas`, `personagemDoMestre`). Nada chega ao Supabase de verdade. Armadilhas que já custaram tempo:

- `getByLabel` e `getByRole({ name })` casam por pedaço do nome; use `exact: true` quando houver nomes parecidos ("Tema" e "Sistema", "Comum" e "Subcomum").
- `toBeEnabled` e `toBeVisible` esperam até ficarem verdadeiros. Para conferir um estado no meio de uma gravação lenta, use `isDisabled()` depois de um `waitForTimeout`.
- `addInitScript` roda a cada carregamento e sobrescreve o `localStorage`: monte a ficha já com o estado desejado em vez de editar o armazenamento depois.
- O texto de ajuda dentro de um `label` entra no nome do campo; localize pelo atributo `name` quando precisar.
- Dados de teste de monstro precisam estar completos (`personagemDoMestre` usa `normalizarMonstro`); um bloco pela metade derruba a tela.
