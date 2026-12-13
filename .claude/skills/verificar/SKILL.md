---
name: verificar
description: Roda tipos, testes de regras e testes no navegador com saída enxuta (só o resumo ou a lista do que falhou), sem despejar centenas de linhas no contexto. Use antes de commitar ou para conferir uma mudança.
disable-model-invocation: true
argument-hint: [rapido]
---

# Verificar

1. Rode `scripts/verificar.sh $ARGUMENTS` (com `rapido` pula o navegador; o navegador leva alguns minutos).
2. Relate em português só as linhas que o script imprimiu: os números reais por etapa, e "TUDO CERTO" ou a lista de falhas.
3. Se algo falhou, leia **só o trecho** do log em `/tmp/tomo-verificar/` (`grep -n` do nome do teste, depois `Read` com `offset` e `limit`). Ache a causa real antes de mexer; nunca pule nem apague teste para ficar verde.
4. Se mudou algo em `supabase/`, rode também `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh` e confirme "RLS: tudo certo".
