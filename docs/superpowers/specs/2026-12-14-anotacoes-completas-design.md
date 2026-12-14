# Anotações mais completas

Marco escolheu sete melhorias para as anotações (pessoais e de campanha). Decisões minhas, para ele corrigir: um PR por etapa, mergeado com testes verdes, sem dependência nova (o texto da anotação continua sendo texto puro; a formatação é lida por um interpretador pequeno que devolve elementos React, sem HTML cru).

Etapas, na ordem de entrega (as que mexem no banco ficam por último, para pedir o sim do Marco uma vez só):

1. Formatação simples: `**negrito**`, `*itálico*`, `#`/`##`/`###`, listas com `-` e `1.`, caixas `- [ ]`/`- [x]`. A anotação abre lida (com as caixas clicáveis para quem pode editar) e tem botão Editar, com barra de formatação. No celular a barra rola de lado.
2. Busca no título e no texto de todas as anotações (pessoais e de todas as campanhas a que a pessoa tem acesso).
3. Menções: `@Nome` vira link para a ficha do personagem; `[[Título]]` vira link para outra anotação.
4. Diário de sessão: botão que cria anotação com modelo (data, nº da sessão, resumo, presentes) escrito no próprio texto.
5. Termos do jogo clicáveis: magias, condições e monstros reconhecidos no texto abrem um resumo do livro.
6. Etiquetas e cores (NPC, Local, Missão, Item) com filtro. Precisa de coluna nova no banco (migração).
7. Imagem ou mapa na anotação. Precisa de armazenamento no Supabase (migração).

Fora do escopo: fixar/ordenar e segredos do mestre.
