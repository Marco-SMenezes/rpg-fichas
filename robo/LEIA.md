# Robô do Tomo

Usa o site inteiro e procura erro onde ninguém pediu. Roda **uma vez por semana** (não faz parte de `npm run e2e`).

```
npm run robo                 # tudo (leva mais de uma hora); TOMO_TRABALHADORES=4 acelera
node robo/relatorio.mjs      # junta achados.md e mapa.md em robo/saida/
```

- `personagens.spec.ts`: as 25 classes, do nível 1 ao 20, clicando. A cada semana escolhe outras opções.
- `telas.spec.ts`: cada tela de `telas.ts` (o mapa do site), cada botão e o que abrir a partir dele. Tela nova entra ali.
- `regras.ts`: o que nunca pode falhar (tela quebrada, "undefined", texto cortado ou fora da tela, nome repetido, controle
  sem nome...). Todo erro achado vira teste em `e2e/` e, se der, regra aqui.
- `conta.spec.ts`: entra no site publicado com a conta só de teste (`TOMO_TESTE_EMAIL` e `TOMO_TESTE_SENHA`, variáveis do
  ambiente, nunca no repositório). Para se a conta enxergar algo que não é do robô. Ensaio sem conta: `TOMO_ENSAIO=1`.
- `AGENTES.md`: os três agentes (mestre, novato, quebrador) que rodam depois do robô.

Livros além do SRD: `TOMO_LIVROS` aponta para uma pasta com um `.json` por livro (tabela `livros_dados`, maior versão de
cada um), **fora do repositório**. Padrão: `/mnt/project-files/conferencia/nuvem`. Atualize essa pasta antes da rodada.
`robo/saida/` tem conteúdo desses livros nos prints: nunca vai para o repositório nem para artefato público.

`botao-sem-efeito` e `texto-com-reticencias` são avisos para olhar, não erros certos.
