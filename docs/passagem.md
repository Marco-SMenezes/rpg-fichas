# Passagem (2026-11-28)

## Estado
- Branch de trabalho publicada em `main` e `ccr-2018480f-o7pb8z`; último commit de código: 84fccaf (erro de ação no combate não some).
- Testes: tipos ok, 442 de regras, 176 no navegador (`/verificar`). Banco: "RLS: tudo certo".

## Entregue
- Árvore de evolução em trilha, com galho da subclasse.
- Morte: 3º sucesso estabiliza com 1 PV; caído não ataca; "Trazer de volta" para todos.
- Meus personagens (Inimigo, Aliado, NPC); NPC nunca entra no combate; aliado com vida visível (migração 0022).
- Página da campanha reorganizada; combate sem piscar e com vida na hora.
- Automações: CLAUDE.md, hooks (formatar, guarda-vazamento, orientacao, arquivo-grande), skills, subagentes, CI.

## Pendente
- Conferir o workflow Verificar no GitHub depois do commit 84fccaf (`.github/workflows/verificar.yml`).

## Depende do usuário
- Testar em dois aparelhos: aliado e inimigo na mesa, "Trazer de volta".
- Proteção contra senhas vazadas no Supabase exige plano Pro (fica de fora).
- Desligar conectores sem uso (Canva, Notion, Drive, Docs) nas configurações do claude.ai.

## Armadilhas
- Postgres local cai quando a máquina reinicia: comandos de subida no `CLAUDE.md`.
- Não formate `Combate.tsx` nem os dados do jogo (`.prettierignore`).
