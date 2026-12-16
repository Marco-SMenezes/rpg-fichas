# Montador de encontros dentro do combate (design)

Aprovado pelo Marco em 16/12/2026 (prévias em `/mnt/project-files/previas-encontros/`), com um ajuste: **não é aba nova, fica dentro do combate**.

## Intenção
Antes ou durante a sessão, o mestre monta encontros (jogadores presentes + monstros), vê a dificuldade e o XP, salva e leva tudo ao combate com um toque.

## Fora do escopo
Tesouro e butim (thread própria). Dificuldade pela regra 2024 (só a 2014 por enquanto). Textos de ajuda: o Marco não quer.

## Onde fica
- Botão **Encontros** na barra do mestre do combate (e no estado vazio "Adicione os jogadores…"), abrindo um diálogo largo (folha de baixo no celular) com a lista de encontros salvos e o editor.
- Editor: presentes (pílulas, com nível), monstros (busca no SRD, Bestiário e Elenco, reaproveitando `SeletorDeMonstro`, com − e +), medidor de dificuldade e XP, Salvar e **Levar ao combate**.
- Levar ao combate: confirma e executa o que o botão "Jogadores da mesa" e "Monstro" já fazem (só os presentes; PV rolados; iniciativa dos monstros rolada em segredo). Se há combate em andamento, soma a ele.

## Dificuldade (motor puro, `src/combate/dificuldade.ts`)
Regra do LdJ/GM 2014: limiares por nível (fácil, médio, difícil, mortal) somados dos presentes; XP base dos monstros × multiplicador pela quantidade (ajustado por grupo menor que 3 ou maior que 5); abaixo de fácil = "Trivial".

## Dados
Tabela `encontros` (migração 0036): `id`, `campanha_id`, `nome`, `criaturas jsonb` (`[{monstro, quantidade}]`, só conteúdo SRD ou do mestre), `presentes jsonb` (ids de usuário), `criado_em`. RLS: só o mestre da campanha lê e escreve (jogadores não veem nem a lista de monstros).

## Entrega (PRs pequenos, cada mescla pede o ok do Marco)
1. Motor de dificuldade + testes.
2. Migração `encontros` + testes de acesso (RLS) + camada `src/nuvem/encontros.ts`.
3. Diálogo no combate (lista, editor, medidor) + testes no navegador.
4. Levar ao combate.
