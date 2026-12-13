---
name: publicar
description: Verifica (tipos, testes de regras, testes no navegador), commita em português com as linhas de atribuição da sessão e publica em main, na branch ccr e na branch da sessão. Use quando o trabalho estiver pronto para ir ao ar.
disable-model-invocation: true
argument-hint: <resumo curto do que foi feito>
---

# Publicar

1. **Estado.** `git status -s` e `git log --oneline -3`. Se houver arquivo que não deveria entrar (rascunho, PDF, `.env`), pare e avise.
2. **Verificar, lendo a saída de cada comando** (não diga que passou sem ver):
   - `npx tsc -b`
   - `npx vitest run`
   - `npm run e2e`
   - se mudou algo em `supabase/`: `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` ("RLS: tudo certo"). Migração nova já tem de estar aplicada no Supabase (veja `/nova-migracao`).
3. **Commit.** `git add` só do que mudou de propósito. Mensagem curta em português (título + uma ou duas linhas do porquê), terminando com as linhas de atribuição que o lembrete da sessão pede (`Co-Authored-By` e `Claude-Session`). Não invente a URL da sessão. O hook `guarda-vazamento` roda sozinho antes do commit.
4. **Publicar** nas três branches:
   - `git push origin HEAD:main`
   - `git push origin HEAD:ccr-2018480f-o7pb8z`
   - `git push -u origin <branch-da-sessão>`
   Se um push for recusado, não use `--force`: busque e junte (`git fetch origin <branch> && git merge --no-edit FETCH_HEAD`) e avise.
5. **Conferir.** `git ls-remote origin main ccr-2018480f-o7pb8z`: os dois hashes devem ser o do `HEAD`.
6. **Relatar** em português, curto: o que foi publicado, quantos testes passaram (os números reais) e qualquer coisa que ficou de fora.
