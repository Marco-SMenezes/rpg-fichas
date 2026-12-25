# Mapas detalhados (como as referências do Marco)

Objetivo: montar no editor casas e tavernas com o nível de detalhe das referências, com desenhos próprios. As referências são arte de terceiros e servem só de estilo.

Caminhos considerados: desenhos nossos em SVG (escolhido pelo Marco em 25/12/2026); peças de arte com licença livre (reserva, peça por peça, se um desenho nosso não agradar); subir o mapa como imagem (não permite montar). Onde fizer sentido, a peça tem mais de uma opção, e o que já existe não muda de aparência.

## Etapas
1. A casa: pisos "Tábuas corridas" e "Ladrilho"; parede "Pedra com pilares"; janelas; cantos na diagonal.
2. Móveis: girar, e peças novas (cadeira, mesa redonda, banco, balcão, lareira, tapete, estante).
3. Lado de fora e luz: calçamento, árvores, arbustos, luz quente.

## Etapa 1, regras
- Janela é uma borda (`bordas[k] = 'janela'`): bloqueia o passo como parede e pode ficar voltada para fora. Entra na lista da ferramenta Porta.
- Canto na diagonal (`cantos: ["x,y"]`): só em casa de piso com dois lados vizinhos vazios; a orientação sai dos vizinhos. Com a ferramenta Parede, tocar no meio da casa liga e desliga. O canto some se deixar de ser canto. Não muda o alcance, porque a metade cortada dá para o vazio.
- Sem migração: o banco só confere o `chao`.

## Etapa 2, regras
- `objetos[].giro` (1 a 3 quartos de volta). Tocar de novo no mesmo móvel gira; "Tirar objeto", na lista, remove.
- O tapete fica numa camada de baixo: os outros móveis podem ficar em cima.
- Com muitos móveis, a lista de objetos tem três colunas.
