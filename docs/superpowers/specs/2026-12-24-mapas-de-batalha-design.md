# Mapas de batalha e masmorra

Aprovado pelo Marco em 24/12/2026 pelas prévias A (mapa no combate) e B (editor). A aparência será melhorada depois.
O mapa de região fica para outra etapa.

## O que é
- Aba **Mapas** na campanha (só o mestre): lista de mapas e editor em grade (até 40 × 40; 1 casa = 1,5 m).
- No combate, o mestre coloca um mapa. Todos veem as fichas ao vivo; o jogador move a própria, o mestre move qualquer uma.
- Áreas escondidas: o mestre revela e esconde; o que está escondido não chega ao aparelho do jogador.

## Caminhos considerados
1. **Grade própria desenhada em SVG (escolhido):** dado pequeno (texto), editável no celular, sabe onde há parede e piso.
2. Imagem pronta como fundo: rápido de ter bonito, mas sem paredes nem alcance, e pede armazenamento de arquivos. Fica para depois.
3. Biblioteca de tabuleiro em canvas: mais peso no site para recursos que não são necessários agora.

## Dados
- `mapas` (só o mestre): `dados` = `{largura, altura, chao, bordas, objetos}`. `chao` é um texto com uma letra por casa.
- `mapas_na_mesa` (um por combate; a mesa lê): a vista já filtrada. Casa escondida vira `?`, sem objetos nem portas.
- `posicoes_no_mapa`: casa de cada participante. O jogador só lê as de casas reveladas e só move a própria.

## Fora desta etapa
Imagem de fundo, linha de visão automática, medir área de magia, mapa de região.
