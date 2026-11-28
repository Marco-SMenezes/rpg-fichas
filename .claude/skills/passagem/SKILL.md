---
name: passagem
description: Escreve docs/passagem.md, um resumo curto do que foi entregue, do que ficou pendente e do que depende do usuário testar, para a próxima sessão abrir já orientada (o hook SessionStart lê esse arquivo). Use no fim de uma etapa de trabalho.
disable-model-invocation: true
---

# Passagem

Escreva (ou reescreva) `docs/passagem.md` com **no máximo 40 linhas**, em português, para quem abrir a próxima sessão sem memória nenhuma. Substitua o conteúdo antigo: o arquivo mostra só o estado de agora, não um histórico.

1. Levante os fatos, sem inventar: `git log --oneline -15`, `git status -s`, e o que foi feito nesta conversa. Confira com `git ls-remote origin main` se o último commit está publicado.
2. Use exatamente estas seções:
   - `# Passagem (data de hoje)`
   - `## Estado`: branch, último commit publicado, testes (números reais da última verificação, ou "não rodei nesta sessão").
   - `## Entregue`: 3 a 8 itens curtos, um por mudança que o usuário percebe.
   - `## Pendente`: o que falta, em ordem de importância, cada item com o arquivo ou a tela onde mexer.
   - `## Depende do usuário`: o que só ele pode testar ou decidir (aparelhos, Supabase, planos pagos).
   - `## Armadilhas`: só o que custou tempo e pode se repetir (1 a 5 itens). Nada que já está no `CLAUDE.md`.
3. Nada de segredo, e-mail ou chave. Nada de trecho de código longo: aponte `arquivo:linha`.
4. Commite só esse arquivo, mensagem "Passagem: estado do projeto", com as linhas de atribuição da sessão. Não publique sem o usuário pedir (use `/publicar`).
5. Responda com 3 linhas: o que ficou no arquivo, o que está pendente, e lembre que o hook o mostrará na próxima sessão.
