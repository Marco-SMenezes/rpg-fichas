# Agentes no papel de pessoas

Depois do robô, três agentes usam o site como gente, um de cada vez ou juntos. O robô só sabe quebrar regra; eles dizem o
que é confuso, feio, trabalhoso ou errado de regra.

## Os papéis

- **mestre**: monta a mesa numa noite de jogo. Cria campanha, encontro e combate, mexe no Elenco, no Bestiário, no tesouro,
  nos mapas, nas trilhas, no escudo e nas anotações. No computador e no celular.
- **novato**: nunca jogou RPG e está só com o celular. Cria o primeiro personagem, tenta entender a ficha, atacar, lançar magia,
  descansar, subir de nível, guardar um item. Anota todo ponto em que não soube o que fazer.
- **quebrador**: tenta estragar. Toque duplo, voltar no meio de um assistente, campos vazios, números negativos ou enormes,
  textos gigantes, emoji, duas abas, recarregar no meio, importar arquivo errado, endereço inventado.

## Instruções (iguais para os três)

- Use o site local (`http://localhost:4174/rpg-fichas/`) com a nuvem simulada. Nunca o site publicado nem o banco de verdade.
- Escreva roteiros Playwright em `robo/saida/agentes/<papel>/*.spec.ts`. Prepare a tela com
  `import { base } from '../../../telas'` (`await base(page, true)` é mestre logado; o terceiro argumento `false` é jogador).
  Rode com `npx playwright test -c robo/agentes.config.ts <papel> --trace off`. Tire prints e OLHE os prints.
- Não edite nada em `src/`, `e2e/` ou no banco.
- Leia o que já se sabe em `robo/saida/achados.md` e não repita.
- Entregue em `robo/saida/agentes/<papel>.md` no máximo 15 achados, do mais grave ao menos. Para cada um: o que aconteceu,
  como repetir, o print e o tipo: **erro** (está quebrado, qualquer um concordaria), **gosto** (confuso, feio, trabalhoso)
  ou **regra** (dúvida de regra de D&D). Só o que você viu acontecer, com o passo a passo repetido pelo menos uma vez.
