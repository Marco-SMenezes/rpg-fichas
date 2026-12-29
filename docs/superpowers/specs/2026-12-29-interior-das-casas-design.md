# Interior das casas na cidade

## Para quê

O mestre quer ver a casa por dentro no mapa da cidade, sem o teto, e entrar nela num mapa de combate.

## Caminhos considerados

1. **Os dois juntos (escolhido pelo Marco):** um mapa de combate por casa, que também aparece na cidade sem teto.
2. Só entrar na casa: a cidade continuaria sempre com teto.
3. Só tirar o teto: interior pequeno, sem mapa para combate nem edição.

## Desenho

- A casa nasce sem interior; o mestre cria quando quiser (`Criar interior`), com uma planta pronta por tipo (`src/mapas/interior.ts`).
- O interior é um mapa de combate comum (linha em `mapas`); a construção guarda o `id` (`interior`) e se está `semTeto`. Sem migração.
- Na lista da aba Mapas o interior de casa não aparece: chega-se a ele pela casa, e o voltar leva à cidade.
- Jogadores: recebem o interior só das casas sem teto, sem porta secreta e sem armadilha.
- Fora: andares.
