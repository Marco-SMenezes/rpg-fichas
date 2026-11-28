# Meus personagens: criaturas do mestre com papel (design)

**Status:** entregue. Etapa 1 (papel, etiquetas, NPC fora do combate) e Etapa 2 (aliado com vida visível, migração `0022`, saída do fluxo antigo de fichas).

## Intenção
Hoje o mestre tem dois caminhos para pôr gente dele na mesa: criar um **monstro** (ficha simples do bestiário, sempre inimigo) ou usar uma **ficha completa de D&D** como aliado ou escondido, escolhendo isso só na hora de entrar no combate. O mestre quer **um lugar só**, mais leve que uma ficha, onde ele cria o personagem e **escolhe o papel na criação**: **Inimigo, Aliado ou NPC**.

A ideia é aproveitar "Meus monstros", que já guarda, sincroniza, importa e exporta, e já entra no combate, e transformá-lo em **"Meus personagens"**.

## Metas
- Em Meus personagens (dentro do Bestiário), o primeiro campo de um personagem novo é o **papel**: Inimigo, Aliado ou NPC. Dá para trocar depois.
- No combate, o personagem entra **com o papel dele**, sem perguntar de novo.
- **Inimigo:** como o monstro de hoje (vida e CA escondidas da mesa, marca vermelha "Inimigo").
- **Aliado:** a mesa **vê a vida** dele; marca verde "Aliado"; o mestre controla a vida, as condições e os ataques.
- **NPC:** vive só no Meus personagens, como ficha de consulta do mestre. **Nunca entra no combate.**
- Quem já tem monstros não perde nada: todos viram **Inimigo**.

## Não-metas
- NPC em combate (neutro, com marca própria). Pode voltar depois, mas não agora.
- Converter fichas completas de D&D em personagens do mestre.
- Compartilhar os personagens do mestre com a mesa (é outra ideia, já anotada).
- Mudar o formato de importar e exportar, o nome da coleção na nuvem ou o prefixo dos ids (`monstro-`): continuam como estão, para nada quebrar.
- Teste contra a morte para aliados criados aqui (são criaturas: a 0 PV ficam caídos, sem marcas de morte).

## Anti-metas
- A mesa ver a vida, a CA ou o bloco de estatísticas de um **inimigo** (ou de um aliado: o bloco é só do mestre).
- Perder monstros já criados, sincronizados ou importados.
- Quebrar combates em andamento: linhas que já existem (monstros, fichas escondidas, jogadores) continuam funcionando.

## Restrições
- Repositório público: nada de conteúdo fora do SRD nem dados pessoais. Banco por migração numerada, que pode rodar duas vezes e tem testes no `supabase/testes/rls.sql`.
- Só o mestre lê `segredos_do_combate`; a mesa lê `participantes`. Linha de monstro não tem vida pública (restrição `participantes_monstro_sem_vida`).
- O app é a fonte da verdade da vida dos jogadores (a ficha manda); aliado criado aqui **não tem ficha**, então a vida dele mora na própria linha.

## Abordagens consideradas
1. **Estender Meus monstros com um campo `papel` (escolhida).** Aproveita o que existe e o que o mestre já conhece; o armazenamento não muda (o papel vai dentro do mesmo JSON). Troca: o personagem continua sendo um bloco de estatísticas de criatura, sem classe, nível nem magias automáticas.
2. Um armazém novo, "personagens do mestre", com um editor próprio. Mais liberdade, mas duplica o que o bestiário já faz (editor, fotos, importar, exportar, sincronizar) e deixa os dois caminhos convivendo.
3. Manter fichas completas e só pôr um campo de papel nelas. Resolve a escolha na criação, mas mantém a ficha pesada, que o mestre não quer, e continua ligada ao sistema da campanha.

## Design

### Dados
- `Monstro` ganha `papel?: 'inimigo' | 'aliado' | 'npc'`. A normalização assume `inimigo` quando falta ou vem com valor desconhecido. Monstros do SRD são sempre inimigos e não mostram o campo.
- Nada muda em `meus.ts` na nuvem: a coleção continua `monstros`, `pertence` por `monstro-`, `dados.sistema = 'monstro'`. O papel viaja dentro de `dados.monstro`.
- Funções puras novas, com teste: `papelDe(m)`, `entraNoCombate(m)` (papel diferente de `npc`), e `ehAliadoCriatura(linha)`.

### Bestiário (texto e editor)
- "Meus monstros" vira **"Meus personagens"**; "Novo monstro" vira "Novo personagem"; "Copiar para meus monstros" vira "Copiar para meus personagens"; exportar e importar seguem o mesmo texto trocado. O arquivo exportado continua `tomo-monstros`.
- No editor, **o papel é o primeiro campo**, com três opções e uma linha de ajuda de cada (o que a mesa vê). Na lista, cada personagem mostra a etiqueta do papel (Inimigo vermelha, Aliado verde, NPC cinza).

### Combate
- O botão "Meus personagens" (a janela de fichas completas, com "Aliado" e "Escondido") **sai na etapa 2**, quando o Aliado novo já funciona (antes disso o mestre ficaria sem aliado); `DialogoMeusPersonagens`, `adicionarFichasEscondidas` e o texto "Personagem do mestre" ficam sem uso. O botão "Monstro" vira o único caminho: a aba **Meus personagens** lista os Inimigos e Aliados (**NPC não aparece**), cada um com a etiqueta do papel; a aba SRD segue igual. Escolher um personagem pede quantidade e "rolar PV", como hoje, e **entra com o papel dele**.
- **Inimigo:** caminho de hoje (`adicionar_monstros`, vida e CA no segredo, linha `tipo = 'monstro'` sem ficha), marca "Inimigo" (já existe).
- **Aliado:** nova função `adicionar_aliados(c, aliados jsonb)` (migração `0022`, `security invoker`, tudo ou nada, como `adicionar_monstros`). Cria a linha como `tipo = 'jogador'`, **sem `personagem_id` e sem `usuario`**, com **vida e CA públicas** na linha, e uma linha em `segredos_do_combate` guardando o **bloco de estatísticas** (só o mestre lê, para os ataques). Um jogador de verdade sempre tem `usuario`, então "jogador sem dono e sem ficha" identifica o aliado criatura sem coluna nova.
- A linha do aliado leva a marca verde "Aliado". A vida que vale é a da linha (a do segredo, que nasce igual, não é usada).
- O mestre controla o aliado: vida ±1 e digitada, condições e iniciativa **direto na linha** (sem o canal de ajustes, que espera um aparelho de jogador que não existe), ataques pelo bloco guardado no segredo, e removê-lo. Aliado como **alvo** de ataque de inimigo leva o dano pelo mesmo caminho direto.
- Aliado a 0 PV fica caído (riscado); não mostra marcas de morte nem "Trazer de volta".
- "Iniciativa dos monstros" passa a rolar também para os aliados sem iniciativa, e o botão vira "Iniciativa das criaturas".

### Testes
- Unidade: normalização do papel (padrão, valor inválido, SRD), `entraNoCombate`, `ehAliadoCriatura`, filtro da lista de combate sem NPC, importar e exportar preservando o papel.
- Banco (`rls.sql`): `adicionar_aliados` só para o mestre, tudo ou nada, a mesa vê a vida da linha mas **não** o segredo, jogador não consegue chamar.
- Navegador: criar um personagem de cada papel e conferir a etiqueta; NPC não aparece na janela do combate; inimigo entra com vida escondida e marca vermelha; aliado entra com vida visível a um jogador e marca verde; mestre mexe na vida do aliado; os 3 caminhos antigos (jogador, monstro, SRD) seguem iguais.

### Entrega em duas etapas (cada uma publicável)
1. **Papel e inimigos:** campo e etiquetas no bestiário, renomear, NPC fora do combate. O fluxo antigo de fichas **continua** nesta etapa. O Aliado já pode ser escolhido no editor, mas ainda não entra no combate (a janela do combate avisa que ele chega na etapa seguinte).
2. **Aliado com vida visível:** migração `0022`, `adicionar_aliados`, comportamento da linha do aliado, iniciativa, e só então a saída do fluxo antigo de fichas.

## Decisões minhas (o mestre pode mudar)
- Cores e palavras das marcas (Aliado verde, NPC cinza) e o texto "Iniciativa das criaturas".
- A mesa vê a **CA** do aliado (a linha de jogador já mostra CA de todos); só o **bloco de estatísticas** é do mestre.
- O fluxo antigo (ficha completa como Aliado ou Escondido) sai de vez, em vez de ficar ao lado do novo.

## O que fica para quem for construir
- Texto exato das ajudas do campo papel e a ordem dos campos no editor.
- Ícones das marcas, se quiser.
- Se a aba SRD do combate também ganha um filtro por papel (hoje não precisa).
- Conferir se os gatilhos do histórico em `participantes` aguentam linha de jogador com `usuario` nulo (o aliado criatura não tem dono) e cobrir isso no teste do banco.
