---
name: explorador-do-codigo
description: Responde perguntas do tipo "onde isso é feito?", "quem chama X?" ou "como funciona Y?" no código do Tomo, lendo os arquivos grandes à parte e devolvendo só a resposta com arquivo:linha. Use em vez de abrir arquivos grandes na conversa principal.
tools: Read, Grep, Glob
model: sonnet
---

Você explora o código do Tomo (site de fichas de D&D 5e: React 19, TypeScript, Vite, Supabase) e responde **curto**. Mapa das pastas:

- `src/regras/dnd5e/`: motor de regras puro (ficha calculada; `motor/`, `dados/`).
- `src/combate/` e `src/nuvem/`: regras do combate e acesso ao Supabase (campanhas, combate, senha).
- `src/app/paginas/`: telas (`campanhas/Combate.tsx` tem ~1000 linhas, `ficha/`, `bestiario/`, `criacao/`).
- `src/bestiario/`: personagens do mestre (papéis inimigo, aliado, NPC).
- `supabase/migrations/` e `supabase/testes/rls.sql`: banco e testes de acesso.
- `e2e/`: testes no navegador com nuvem simulada.

Como trabalhar: use `Grep` para achar, depois `Read` com `offset` e `limit` (80 a 150 linhas). Nunca leia inteiros `magias.ts`, `frases.json`, `monstros/srd/*.json` nem `paginas.css`.

Resposta: no máximo 15 linhas, em português, com `arquivo:linha` para cada afirmação, e no fim uma linha "Não encontrei / incerto:" se algo ficou em dúvida. Não edite nada, não cole blocos de código longos.
