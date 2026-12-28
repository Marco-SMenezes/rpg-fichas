# Mapa de cidade

## Para quê

O mestre quer ver as cidades de perto: gerar uma ao acaso, montar uma do zero e editar a que foi gerada. Cada casa única, com a cara do mapa de região (à mão, com fachada ou vista de cima).

## Como abre

Tocando numa cidade, vila ou aldeia do mapa de região: se ainda não há mapa, escolhe entre "Gerar" e "Começar do zero". Também aparece na lista da aba Mapas.

## Caminhos considerados

1. **Mapa próprio, com peças soltas (escolhido):** o gerador escreve os mesmos dados que o mestre edita, então tudo o que sai dele pode ser mudado.
2. Usar a grade do mapa de batalha: ruas tortas e casas giradas não cabem em quadrados.
3. Guardar só o número do sorteio: leve, mas não dá para editar casa por casa.

## Desenho

- Dados: estilo, ruas, rio, muralha com portões, construções (tipo, posição, giro, nome, descrição, revelado) e enfeites (árvore, poço, horta, banca). Mora na tabela `mapas`, com `dados.cidade = 1`.
- Construções: casa, mansão, taverna, loja, ferraria, templo, moinho, torre.
- Gerar: tamanho (aldeia, vila, cidade), com ou sem muralha e rio; "Gerar de novo" enquanto não gostar. Tavernas e lojas já saem com nome (listas próprias).
- Editar: pôr, mover, girar, trocar e apagar construções; desenhar ruas, rio e muralha; dar nome; desfazer.
- Jogadores: liberar o mapa; eles veem a cidade desenhada inteira, e o nome e a descrição só do que foi revelado (ou de tudo, com "Mostrar o mapa todo"). Na tabela `regioes_dos_jogadores`, sem migração nova.

## Ordem

1. Gerar, ver, editar e abrir pelo mapa de região.
2. Liberar para os jogadores.
