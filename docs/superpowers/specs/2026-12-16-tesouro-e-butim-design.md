# Tesouro e butim (design)

Data: 2026-12-16 · Status: aprovado pelo Marco (prévias com a versão B, "distribuir por jogador")

Prévias: `/mnt/project-files/previas-tesouro/` (montagem, distribuição por item (A), distribuição por jogador (B), entregue).

## Intenção

Depois de um combate, o mestre monta o butim (moedas, gemas, itens mágicos e comuns), distribui entre as fichas vinculadas à campanha e tudo cai direto no inventário de cada uma, sem ninguém anotar.

## Objetivos

1. Aba **Tesouro** na campanha, só para o mestre (D&D 5e).
2. **Montar o butim** à mão: moedas (PC/PP/PE/PO/PL), gema ou arte (valor em PO), item mágico (raridade, sintonia, bônus, cargas), item do catálogo ou livre. Lista editável, guardada na campanha (sobrevive a recarregar e a trocar de aparelho).
3. **Distribuir por jogador** (versão B): uma coluna por ficha vinculada. No computador, arrasta o item para a coluna; no celular, toca no item e escolhe o jogador. Itens com quantidade > 1 podem ser divididos. Moedas: "dividir igualmente" (sobras ficam no butim) ou à mão por jogador.
4. **Entregar**: cada ficha recebe moedas e itens no inventário. O mestre vê "Aguardando" ou "Na ficha" por jogador.
5. **Sortear** pelas tabelas de tesouro por nível de desafio (etapa final, depende de dados privados).

## Não objetivos

- Montador de encontros (thread própria), XP (já existe), loja ou compra, tirar itens da ficha de alguém, tesouro em campanhas Personalizadas.
- Textos de ajuda óbvios na tela.

## Anti-objetivos

- Item duplicado ou perdido: o mesmo recado aplicado duas vezes, ou aplicado e não confirmado.
- O mestre escrever direto na ficha de alguém (o banco não permite e não passa a permitir).
- Conteúdo protegido (tabelas do Livro do Mestre) no repositório público.

## Restrições e decisões

- **Mesmo mecanismo do XP**: recado preso à campanha e ao membro; o aparelho do dono aplica na ficha, salva e só então confirma (como `ajustes_de_nivel`, migrações 0025/0026). Tabela nova `entregas_de_tesouro` (moedas e itens em `jsonb`), RLS igual à dos recados, sem exigir opção da campanha; vale para quem tem a ficha vinculada. Confirmar duas vezes não faz nada.
- **Butim da campanha**: tabela `butim_da_campanha` (uma linha por campanha, `dados jsonb`), só o mestre lê e escreve.
- **Motor puro** em `src/regras/dnd5e/motor/tesouro.ts` (testado): divisão de moedas, atribuição por jogador, conversão de item do butim em `ItemInventario`, aplicação numa `Personagem` (junta quantidades de itens iguais sem mágico/notas, soma moedas). Sem rede.
- Item mágico entra com `magico` preenchido (`sintonizado: false`); item de catálogo guarda `itemId`.
- Divisão de moedas: cada tipo dividido em separado; sobra fica no butim.
- Sorteio: tabelas fora do SRD ficam só no Supabase (`livros_dados`, livro privado), nunca no repositório. Sem os dados, a etapa 5 não entra; as outras funcionam sem ela.

## Abordagens consideradas

- A, por item (chips de jogadores em cada item): ótima no celular. Marco escolheu **B**, por jogador, que mostra de relance o que cada um leva.
- Escrever direto na ficha do jogador: descartado, o banco não deixa o mestre mexer na ficha dos outros.
- Guardar o butim só no aparelho do mestre: descartado, some ao trocar de aparelho.

## Etapas (um PR cada, com testes; cada mescla pede o ok do Marco)

1. Motor `tesouro.ts` + testes.
2. Migração (`butim_da_campanha`, `entregas_de_tesouro`, confirmação) + testes de acesso + camada `src/nuvem/tesouro.ts`.
3. Aba Tesouro: montar à mão, distribuir (B), entregar, status por jogador; e2e.
4. Lado do jogador: aplicar entregas na ficha (aviso curto "Você recebeu…") e confirmar.
5. Sortear por nível de desafio. Tabelas do Guia do Mestre 2014 (tesouro individual, pilha de tesouro, itens mágicos A–I, nomes de gemas) em `livros_dados`, livro `dmg14`, lidas por `src/nuvem/tabelasDeTesouro.ts`; o motor (`sorteioDeTesouro.ts`) só conhece o formato. Botão Sortear na aba Tesouro: tipo (pilha ou individual), nível de desafio (0–4, 5–10, 11–16, 17+), criaturas (no individual), resultado com "Sortear de novo" e "Pôr no butim". Sem a tabela na nuvem o botão não aparece. Edição 2024 do Livro do Mestre: segundo PR, mesmo formato (`dmg24`).
