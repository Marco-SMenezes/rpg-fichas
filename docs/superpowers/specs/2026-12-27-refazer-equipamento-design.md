# Refazer equipamento na edição da ficha

Pedido: trocar, ao editar, as armas e o equipamento escolhidos na criação. Aprovado em 27/12.

## Abordagens
- Substituir sempre o inventário e as moedas: simples, mas apaga o que foi ganho jogando.
- Guardar o que veio da criação e trocar só isso (escolhida). Ficha antiga não tem o registro, então nela troca tudo, com confirmação.

## Desenho
- `Personagem.daCriacao`: quantidade por `uid` de cada item inicial e as moedas iniciais.
- Edição ganha o passo Equipamento com "Manter o atual" (padrão) e "Refazer" (mesmas opções da criação, inclusive compra com ouro).
- Com registro: saem os itens da criação; fica o que passar da quantidade inicial (o butim empilha na mesma linha); moedas = atuais + novas − antigas, sem ficar negativo. Armadura ou escudo ganho e vestido continua vestido e o novo entra sem vestir.
- Sem registro: troca inventário e moedas inteiros, confirmando antes de salvar.
