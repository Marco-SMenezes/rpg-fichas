---
name: publicar
description: Verifica a área que mudou, commita em português com as linhas de atribuição da sessão e abre um PR por área. Use quando o trabalho estiver pronto.
disable-model-invocation: true
argument-hint: <resumo curto do que foi feito>
---

# Publicar

1. **Estado.** `git status -s` e `git log --oneline -3`. Se houver arquivo que não deveria entrar (rascunho, PDF, `.env`), pare e avise.
2. **Verificar, lendo a saída de cada comando** (não diga que passou sem ver):
   - `npx tsc -b`
   - `npx vitest run <pastas da área>`
   - `npm run e2e -- <specs da área>` (o `MAPA.md` diz quais arquivos são de cada área)
   - se mudou algo em `supabase/`: `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` ("RLS: tudo certo"). Migração nova já tem de estar aplicada no Supabase (veja `/nova-migracao`).
3. **Commit.** `git add` só do que mudou de propósito. Mensagem curta em português (título + uma ou duas linhas do porquê), terminando com as linhas de atribuição que o lembrete da sessão pede (`Co-Authored-By` e `Claude-Session`). Não invente a URL da sessão. O hook `guarda-vazamento` roda sozinho antes do commit.
4. **Abrir o PR.** `git push -u origin <branch-da-sessão>` e um PR para `main` por área (mudança em duas áreas fica num PR só). Se o push for recusado, não use `--force`: busque e junte (`git fetch origin <branch> && git merge --no-edit FETCH_HEAD`) e avise.
5. **Conferir.** O site sai da `main`: a mudança só vai ao ar depois que o PR é mesclado.
6. **Relatar** em português, curto: o link do PR, quantos testes passaram (os números reais) e qualquer coisa que ficou de fora.
