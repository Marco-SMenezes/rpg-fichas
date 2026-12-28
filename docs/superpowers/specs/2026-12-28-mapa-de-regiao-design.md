# Mapa de região

Pedido do Marco em 28/12/2026. Estilo escolhido nas prévias: os três (pergaminho, pintado, hexágonos), um por mapa.
Casas, forte, torre e navio são modelos 3D renderizados, porque os desenhados pareceram feitos por IA.

## O que é
- Na aba **Mapas** (só o mestre), o botão **Nova região**.
- O mestre pinta o terreno, traça rios e estradas com o dedo e põe lugares com nome, descrição, anotação e mapa de batalha.
- O estilo se troca a qualquer hora: o desenho sai dos mesmos dados.

## Caminhos considerados
1. **Terreno pintado numa grade fina e desenhado pelo site (escolhido):** dado pequeno, editável no celular, serve aos três estilos.
2. Só hexágonos: mais rápido de montar, menos natural (ficou como um dos estilos).
3. Imagem pronta enviada pelo mestre: bonito sem trabalho, mas pede armazenamento de arquivos e não muda de estilo.

## Dados
Mesma tabela `mapas`, com `dados.regiao = 1` (sem migração): `estilo`, `terreno` (40 × 52, uma letra por célula),
`rios`, `estradas` (linhas em células) e `lugares`. Motor puro em `src/mapas/regiao.ts`; desenho em `src/mapas/desenhoRegiao.ts`.
Imagens em `public/mapas/regiao/` (Blender, texturas CC0 da Poly Haven).

## Falta decidir
Se os jogadores veem o mapa de região. Até lá, só o mestre.
