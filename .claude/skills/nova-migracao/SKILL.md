---
name: nova-migracao
description: Cria uma migração numerada do Supabase com testes de acesso (RLS) escritos antes, roda os testes no Postgres local e, com a confirmação do usuário, aplica no projeto e confere. Use quando o pedido for mexer no banco (tabela, função, regra de acesso).
disable-model-invocation: true
argument-hint: <o que a migração faz>
---

# Nova migração do Supabase

O argumento diz o que a migração faz. Siga a ordem, sem pular o teste que falha.

1. **Número.** Veja a última em `supabase/migrations/` e use a seguinte (`00NN_nome_curto.sql`). Leia a migração mais parecida (por exemplo `0013`, `0021` ou `0022`) para seguir o estilo.
2. **Teste primeiro.** Acrescente uma seção `-- Nome (NNNN)` em `supabase/testes/rls.sql`, **logo antes** do bloco que apaga o combate e confere "encerrar o combate apaga participantes…". Use `pg_temp.como('<uuid>')` para virar o usuário (mestre `…0a`, jogadora `…0b`, intruso `…0c`) e `pg_temp.esperar(condição, 'mensagem')`. Cubra: quem pode, quem não pode (`insufficient_privilege`), tudo ou nada, e linha sem dono (`usuario` nulo) quando houver.
3. **Veja falhar.** Rode `PGHOST=/var/lib/postgresql PGPORT=5433 PGUSER=postgres supabase/testes/rodar.sh`. Deve falhar porque a função ou a tabela ainda não existe. Se o Postgres local não existe ou caiu, suba como o `CLAUDE.md` explica.
4. **Migração.** Idempotente (`create or replace`, `if not exists`), com comentário de cabeçalho em português dizendo o porquê. Funções: `revoke execute … from public, anon; grant execute … to authenticated`. Prefira `security invoker`; `security definer` só com `set search_path = ''` e uma razão escrita. Nunca e-mail, chave ou dado pessoal (o repositório é público).
5. **Passar.** Rode `rodar.sh` de novo: deve terminar em "RLS: tudo certo" (o script já roda cada migração duas vezes).
6. **Commit** pequeno, em português (veja `/publicar` para o rodapé).
7. **Aplicar no Supabase, só com a confirmação do usuário.** Use `apply_migration` com o mesmo SQL (nome sem o número, por exemplo `adicionar_aliados`), no projeto `msvdwmrpzgyexjmcxsje`. Precisa da conexão com escrita (o conector `Supabase`), e não do `supabase-leitura` do `.mcp.json`, que é só leitura. Depois confira com `execute_sql` que a função existe, que `anon` não executa e `authenticated` executa, e rode `get_advisors` (security): nada novo além do esperado.
8. **Só então** publique o código que depende da migração (`/publicar`). Aplicar antes de publicar evita o app novo chamar uma função que ainda não existe.
