# Criador rápido de personagens e aba "Meus personagens"

**Por quê:** o mestre cria NPCs, inimigos e aliados toda sessão; o "Novo personagem" atual entrega um bloco vazio.

**Aprovado pelo Marco (14/12/2026):** página própria "Meus personagens" no menu; Bestiário fica só com o SRD; "Criar rápido" com modelo-base e sorteio.

## Desenho
- Rota `#/meus-personagens`, aba no topo. Lista = a que já existia (busca, tipo, ordem), mais filtro por papel, importar, exportar, "Criar rápido" e "Em branco".
- Bestiário: só SRD; "Copiar para meus personagens" continua.
- Criar rápido (diálogo): papel (inimigo/aliado/NPC) + modelo (Plebeu, Guarda, Bandido, Capanga/Brutamontes, Cultista, Batedor, Espião, Nobre, Acólito, Sacerdote, Mago, Veterano, Cavaleiro...) tirados do SRD já carregado. O modelo vira cópia do usuário com nome sorteado, e abre no editor.
- Sorteio (`src/bestiario/gerador.ts`, puro, com gerador aleatório injetável): nome por origem, personalidade, aparência, objetivo, e pequena variação de PV (±15%) e atributos (±1). Vira texto em traços ("Personalidade", "Aparência", "Objetivo"), editável. Botão "Sortear" ao lado do nome no editor.
- Sem migração: mesma coleção `monstros`. Combate inalterado (decide pelo papel).

## Não-metas
Sem texto de ajuda extra; sem conteúdo fora do SRD (nomes e traços são originais); sem mudar o visual.

## Alternativas
Manter dentro do Bestiário (menos mudança, mas escondido); modelos próprios em vez de SRD (mais trabalho, risco de erro de regras). Escolhido o acima.
