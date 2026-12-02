# Tomo

Fichas de D&D 5e (Livro do Jogador, 2014) que se calculam sozinhas: criação guiada, ficha interativa, rolador de dados e
fichas salvas no aparelho. Para uso pessoal entre amigos.

As regras entram no código só como **mecânica** (números, tabelas, fórmulas). As descrições são resumos curtos com
palavras próprias, sempre com a página do livro (ex.: “LdJ p. 91”). Cada habilidade tem um campo “Meu texto” para você
colar o texto completo do seu livro.

> As páginas seguem o PDF “Livro do Jogador – Biblioteca Élfica”. Se a sua mesa usa o livro impresso da Galápagos, a
> numeração pode ser diferente.

## Como rodar

Precisa do Node 20 ou mais novo.

```bash
npm install
npm run dev      # abre em http://localhost:5173/rpg-fichas/
npm test         # testes do motor de regras (Vitest)
npm run build    # gera o site em dist/
npm run e2e      # testes no navegador (Playwright), no computador e no celular
```

### Testes no navegador (`e2e/`)

`npm run e2e` constrói o site, sobe o `vite preview` na porta 4173 e usa o site como uma pessoa: cria personagem do
começo ao fim, cria campanha, entra com código, confere a regra da senha e abre cada tela procurando erros e rolagem
para o lado. Cada teste roda duas vezes: tela de computador e de celular (Pixel 7).

- **Nada chega ao Supabase de verdade.** `e2e/nuvem-simulada.ts` responde às chamadas de login, tabelas e `rpc` em
  memória. `ligarNuvem(page, { logado, aprovado, campanhas, membros })` monta o cenário de cada teste.
- O `@playwright/test` está fixo na 1.63.0. Fora do ambiente da nuvem, rode uma vez `npx playwright install chromium`.
- Quando um teste falha, o print da tela fica em `test-results/` (fora do git).
- Para olhar um teste com calma: `npx playwright test e2e/campanhas.spec.ts --project=celular --headed`.

## Publicação

- **GitHub Pages (agora):** a cada push na `main`, a automação em `.github/workflows/pages.yml` roda os testes, gera o
  site e publica em `https://<usuário>.github.io/rpg-fichas/`. Na primeira vez, ative em *Settings → Pages → Source:
  GitHub Actions*.
- **Vercel (depois):** importe o repositório na Vercel e crie a variável de ambiente `BASE_PATH=/`. Nada mais muda: as
  rotas usam `#` (ex.: `#/p/abc`), que funcionam igual nos dois lugares.

As fichas ficam no navegador de cada endereço. Ao trocar de endereço (Pages → Vercel), use **Exportar** no site antigo e
**Importar** no novo.

## Conta e nuvem (Etapa 2, Supabase)

A nuvem está **ligada** no projeto Supabase `tomo` (região São Paulo); URL e chave pública ficam em `src/nuvem/config.ts`.
As migrações `0001` a `0008` já foram aplicadas (rode todas em ordem num projeto novo). Para montar outro projeto do zero:

1. Crie um projeto grátis em [supabase.com](https://supabase.com) (região São Paulo, se houver).
2. **SQL Editor → New query**: cole `supabase/migrations/0001_personagens.sql` e clique em *Run*. Depois, numa nova
   query, `0002_campanhas.sql`. Isso cria as tabelas com RLS (cada pessoa só vê as próprias fichas; o mestre só lê as
   fichas vinculadas à campanha dele) e liga as rolagens ao vivo.
3. **Authentication → URL Configuration**: em *Site URL* e *Redirect URLs*, coloque
   `https://marco-smenezes.github.io/rpg-fichas/`.
4. **Authentication → Emails → Magic Link**: no corpo do e-mail, acrescente `Seu código: {{ .Token }}` para o código
   de 6 dígitos aparecer junto do link.
5. **Project Settings → API**: copie a *Project URL* e a chave *anon public* (ou *publishable*) para
   `src/nuvem/config.ts`. **Nunca** use a chave `service_role`/`secret`: ela ignora o RLS.

Como funciona:

- Login por e-mail e senha (em Authentication → Sign In / Providers → Email, deixe **Confirm email** desligado). O login por código no e-mail existe no código, mas fica escondido (`codigoPorEmail` em `src/nuvem/config.ts`) até haver um servidor de e-mail próprio (SMTP), porque o padrão do Supabase só entrega para membros da organização.
- A ficha é salva no aparelho na hora e sobe ~1,5 s depois; também sincroniza ao abrir, ao voltar para a aba e quando
  a internet volta. Para cada ficha, **a versão mais nova vence**.
- O layout da ficha (Organizar) vai dentro da ficha, então também sincroniza.
- Exclusões viram `excluido = true` na nuvem, para sumirem dos outros aparelhos.
- No primeiro login, as fichas do aparelho sobem para a conta. Se o aparelho tiver fichas de outra conta, o Tomo
  pergunta se junta ou troca.
- Regras puras e testadas em `src/nuvem/sincronizacao.ts`; o cliente do Supabase só é baixado quando a nuvem está
  configurada.

## Campanhas (Etapa 3)

Aparecem no botão **Campanhas** da lista quando a nuvem está configurada.

- O mestre cria a campanha e recebe um **código de 6 caracteres** (pode gerar outro a qualquer momento).
- Ao criar, escolhe o **sistema**: *D&D 5e* (só entram fichas de D&D) ou *Personalizada* (só entram fichas
  personalizadas, do Construtor de fichas). O sistema não muda depois, e o banco confere a regra ao vincular a ficha
  (migração `0008`). Tema e descrição são opcionais e o mestre edita quando quiser.
- O jogador entra pelo código, escolhe qual ficha participa e pode trocar ou sair quando quiser.
- O mestre vê a **mesa** (quem está e com qual personagem) e abre cada ficha **só para leitura**.
- **Rolagens ao vivo:** o que o jogador rola na ficha vinculada aparece na tela da campanha na hora (Supabase
  Realtime). O mestre rola pela própria tela da campanha. A seção fica recolhida no fim da tela e só busca e escuta a nuvem quando aberta, porque as mesas são presenciais e o foco é a mesa e o combate.
- **Combate** (aba da campanha, migração `0010`): ordem de iniciativa ao vivo para a mesa, com seta na vez e
  "Próximo turno" (só o mestre). O mestre traz os jogadores da mesa (foto, resumo e vida da ficha) e monstros do
  bestiário ("Goblin ×3" vira Goblin 1–3, PV médio ou rolado), marca condições, abre a ficha do monstro e rola em
  segredo (`secreta`: não vai para a mesa). Vida, CA e condições dos monstros ficam em `segredos_do_combate`, que só o
  mestre lê. A ficha do jogador é a fonte da verdade: o jogador mexe na vida pelo combate ou pela ficha
  (`src/combate/ponte.ts` atualiza a linha), a iniciativa rolada na ficha entra sozinha, e o mestre mexe na vida do
  jogador por `ajustes_de_vida`, que o aparelho do jogador aplica uma vez só (`pegar_ajuste`).
  O mestre também põe **personagens dele** no combate pelo botão "Monstro" (aba **Meus personagens**), cada um com o
  papel que escolheu ao criá-lo: **inimigo** (vida escondida, marca vermelha) ou **aliado** (a mesa vê a vida, marca
  verde). **NPC** nunca entra no combate. O aliado não tem ficha: é uma linha de jogador sem `personagem_id` e sem
  `usuario` (`ehAliadoCriatura`), criada por `adicionar_aliados` (migração `0022`) com a vida na linha e o bloco de
  estatísticas no segredo; o mestre controla a vida e as condições direto, sem o canal de ajustes.
  **Condições dos jogadores** (migração `0017`): vêm da ficha, como a vida; o mestre marca uma condição num jogador
  e o aparelho do jogador aplica na ficha (ajuste de condição em `ajustes_de_vida`). **Histórico** (migração `0018`):
  dano, cura, condições, testes contra a morte, turnos e rodadas, escritos por gatilhos no banco; o que vem dos
  segredos (vida e condições dos monstros) só o mestre vê. A campanha pode ter uma **imagem** (migração `0016`).
  **Ataque com alvo** (migração `0019`, `src/combate/ataques.ts`): o mestre ataca com monstros (ataques lidos do
  bloco) e com fichas dele, contra qualquer linha; o jogador ataca monstros com a própria ficha. O jogador não vê a
  CA: a função `atacar` confere no banco e `causar_dano` aceita o dano do acerto uma vez. Tudo vai para o histórico.
- **Anotações:** uma da mesa (todos leem, o mestre escreve); a só do mestre fica no Escudo.
- **Escudo do mestre** (aba só do mestre, migração `0014`): rolagens secretas (nas abas Escudo e Combate o botão
  Dados do mestre não manda para a mesa, a menos que "Mostrar para a mesa" esteja ligado), anotações só do mestre e
  cartões de consulta (`src/escudo/cartoes.ts`). Em campanha D&D 5e vêm prontos: CDs típicas, Perícias, Armas,
  Armaduras, Condições, Cobertura e visibilidade, Descanso e exaustão. O mestre edita, oculta, reordena, cria e
  restaura; linhas com " | " viram tabela.

Contas precisam de aprovação (migração `0005_aprovacao.sql`): qualquer pessoa pode pedir conta (nome, e-mail e
senha), mas até o dono aprovar ela não lê nem grava nada no banco. O dono vê os pedidos em **Conta → Pedidos de
conta** (`#/contas`) e aprova, recusa (apaga a conta) ou tira o acesso depois. O dono é marcado em `privado.admins`
(fora do repositório, direto no banco).

Sem limites de uso para as contas aprovadas (a migração `0006` tirou os da `0004`). O Supabase ainda limita
tentativas de cadastro e login por endereço (em Authentication → Rate Limits).

As regras de acesso são testadas num Postgres local com `supabase/testes/rodar.sh` (33 verificações: ninguém vê
campanha sem código, jogador não lê notas do mestre, mestre não altera ficha, ninguém rola em nome de outro…).

## Estrutura de pastas

```
src/
  regras/dnd5e/          Motor de regras: só TypeScript puro, sem React
    tipos.ts             Tipos do sistema (raça, classe, personagem salvo…)
    dados/               Regras como dados: atributos, perícias, raças, classes,
                         antecedentes, equipamento, espaços de magia
    motor/
      calculos.ts        Fórmulas (modificador, proficiência, CA, PV, CD, carga…)
      ficha.ts           calcularFicha(personagem) → ficha calculada
      criacao.ts         Compra de pontos, 4d6, perícias, equipamento inicial
      progressao.ts      Dano, cura, descansos, subir de nível
      *.test.ts          Testes
  rolagem/               Rolador de dados (2d6+3, vantagem, crítico)
  layout/                Ordem, largura e visibilidade dos blocos da ficha
  armazenamento/         Salvar, exportar e importar (localStorage)
  nuvem/                 Conta e sincronização com o Supabase (Etapa 2)
  app/                   Interface React
    componentes/         Topo, diálogo, contador, rolador
    paginas/             Lista, criação guiada (criacao/), ficha (ficha/, com um
                         arquivo por grupo de blocos em ficha/blocos/)
    estilos/             tokens.css (cores, fontes, espaços) e CSS das telas
e2e/                     Testes no navegador (Playwright) com o Supabase simulado
```

A regra principal: **o personagem salvo guarda só escolhas e estado** (atributos base, perícias escolhidas, PV atuais,
itens…). Tudo o que é calculado (modificadores, CA, bônus, ataques) sai de `calcularFicha`, então mudar um atributo
atualiza a ficha inteira.

## Como adicionar uma raça

1. Em `src/regras/dnd5e/dados/racas.ts`, crie um objeto `Raca` com aumentos de atributo, deslocamento, idiomas,
   perícias, armas e traços (`resumo` com palavras próprias e `pagina`).
2. Sub-raças vão em `subracas`. Um `deslocamento` na sub-raça substitui o da raça.
3. Inclua a raça na lista `RACAS`.
4. Escreva um teste em `motor/ficha.test.ts` criando um personagem com ela e conferindo os números.

## Como adicionar uma classe

1. Crie `src/regras/dnd5e/dados/<classe>.ts` exportando um `Classe` (veja `ladino.ts`): dado de vida, resistências,
   proficiências, opções de perícia, equipamento inicial, habilidades por nível, níveis de incremento, subclasses.
2. Conjuradores: preencha `conjuracao: { tipo: 'completo' | 'meio' | 'terco', atributo }`. Os espaços de magia saem da
   tabela em `dados/magia.ts`.
3. Registre a classe em `CLASSES` (`dados/index.ts`).
4. Recursos próprios (como o Ataque Furtivo do ladino) entram em `calcularFicha`, com teste.

Itens novos vão em `dados/equipamento.ts`. Pesos em kg e preços em peças de ouro.

## O que já existe (Etapa 1)

- Todas as raças do Livro do Jogador com sub-raças (anão, elfo, halfling, humano, draconato, gnomo, meio-elfo, meio-orc e tiefling); as 12 classes com todas as subclasses do livro (patrulheiro na versão revisada do PDF), incluindo magia de pacto do bruxo, domínios, círculos, escolas, colégios, invocações, manobras do Mestre de Batalha, metamágica, disciplinas elementais (com o nível exigido), Segredos Mágicos do bardo (magias de qualquer lista) e magias sempre preparadas. Ao subir de nível, dá para trocar uma manobra, disciplina ou invocação conhecida nos níveis em que o livro permite. Perícias, especializações, idiomas e truques "à escolha" de subclasses e invocações entram na ficha sozinhos; as invocações respeitam nível, pacto e o truque rajada mística (este vira aviso, porque as magias são escolhidas na ficha). Fichas antigas mostram "Faltam escolhas" para completar o que surgiu depois; os 13 antecedentes do livro.
- Regra opcional de talentos (LdJ p. 167–172): os 42 talentos, com pré-requisitos (atributo, conjuração, armadura) e escolhas próprias. Em cada incremento dá para trocar o aumento de atributos por um talento, e o humano variante (LdJ p. 31) já começa com um. Os efeitos com número entram na ficha (atributos, iniciativa, PV, deslocamento, passivas, resistências, perícias, idiomas, armaduras, armas e recursos); o resto aparece como habilidade com resumo e página (`dados/talentos.ts`). As magias de Iniciado em Magia, Atirador de Magia e Conjurador de Ritual entram no bloco de Magias (truques à vontade, magia de 1º nível 1 vez por descanso longo, rituais), com CD e ataque do atributo da lista escolhida, mesmo em classes que não conjuram.
- Criação guiada com nível inicial de 1 a 20 (acima do 1º, um passo "Níveis" pede PV, arquétipo, incrementos e especializações de cada nível), compra de pontos, valores padrão ou 4d6, e um passo de história (objetivo, passado, tendência, aparência e personalidade).
- Botão de aparência (paleta) no topo: modo automático, claro ou escuro e cor de destaque (cores prontas ou
  personalizada). As cores ficam em `src/app/estilos/tokens.css`; a lógica, em `src/tema/`.
- Ficha dividida em abas: a primeira, **Personalizada**, mostra só o que o jogador escolher (botão "Escolher o que aparece", com um olho por bloco); depois Geral, Combate, Perícias, Magias, Habilidades, Inventário e História. Em **Organizar**, cada bloco pode ir para outra aba, além de arrastar, mudar a largura e esconder. O layout fica salvo dentro
- **Modo de jogo** (botão no topo da ficha, lembrado no aparelho): esconde Organizar, Subir de nível, escolher blocos e magias, adicionar/remover itens e a Identidade; ficam as rolagens, vida, recursos e o que se usa na mesa. Os controles marcados com `so-edicao` somem com a classe `ficha--jogo`.
- **Evolução** (bloco na aba Habilidades): mapa do nível 1 ao 20 com as características da classe no tronco e o ramo da subclasse escolhida ao lado (antes de escolher, mostra os caminhos possíveis). Liberado, nível atual, próximo e futuro têm cores diferentes; as escolhas (subclasse, aumento de atributo, estilo de luta) mostram o que está marcado ou "falta escolher". É calculado pelo catálogo (`motor/arvore.ts`), sem gravar histórico: só aumentos e talentos têm o nível real.
- **Magias na criação e ao subir de nível**: quem conjura ganha um passo "Magias" no assistente e uma seção "Magias" na janela de subir de nível, com os mesmos limites e o mesmo seletor da aba Magias. Não bloqueia: dá para completar depois. No grimório do mago, a magia nova só entra preparada enquanto houver vaga.
- **Requisitos que bloqueiam:** opção de escolha com requisito (nível, pacto, truque) fica desabilitada com o motivo escrito até ser cumprida, e o motor recusa a escolha. A Lança Mística e as Explosões do bruxo exigem a Rajada Mística: vale marcá-la na mesma janela, e ela fica travada ("Exigida por…") enquanto a invocação estiver escolhida. O passo Magias da criação vem antes de Níveis por isso.
- **Trilhas sonoras** (aba Trilhas da campanha, só o mestre): cenas com faixas do YouTube (vídeo ou playlist) e do Spotify, salvas em `notas_mestre.trilhas`. A barra do player (`src/trilhas/PlayerDeTrilhas.tsx`) fica na raiz do app e continua tocando em qualquer tela, só neste aparelho. Os players de terceiros carregam só ao tocar a primeira faixa. O Spotify embutido não tem volume e toca a faixa inteira só com Premium logado no navegador.
  da ficha (sobe para a conta, vai junto ao exportar e o mestre vê a ficha do jeito que o jogador organizou), com um
  layout para celular e outro para telas largas (`src/layout/`).
- Lista com as 361 magias do livro (mecânica, resumo próprio e página): escolher conhecidas ou preparadas, busca sem acento, filtro por nível e conjurar gastando o espaço (`dados/magias.ts`, gerado do PDF).
- Ficha com PV atuais e temporários, inspiração, descansos curto e longo, subida de nível (PV, arquétipo, incremento,
  especialização), espaços de magia para conjuradores, inventário com carga e anotações.
- Condições (LdJ p. 291–293) marcáveis na ficha, exaustão de 0 a 6 com os efeitos aplicados (deslocamento e PV máximo), concentração (marcada ao conjurar uma magia de concentração, com a CD do teste ao sofrer dano) e testes contra a morte com 0 PV (rolagem que marca sozinha, crítico conta duas falhas, morte instantânea).
- Rolador com d4 a d100, vantagem e desvantagem, modificadores, crítico e histórico. Tocar em atributo, perícia,
  resistência, iniciativa ou ataque rola o teste. No ataque: Ataque Furtivo e as duas partes do Assassinar.
- Foto do personagem opcional (primeiro passo da criação ou tocando no espaço da foto na ficha). A imagem é reduzida no aparelho para 480 px e vai junto com a ficha (exportação e nuvem).
- Lista de personagens com duplicar, excluir, exportar e importar em JSON.
- **Construtor de fichas** (fichas personalizadas, para qualquer sistema): o jogador monta um modelo com abas e campos (número,
  recurso atual/máximo, fórmula, rolagem, texto, texto longo, marcador e lista) e cria fichas com ele. Fórmulas como
  `floor((forca - 10) / 2)` são lidas por um leitor próprio (`src/universal/formula.ts`), sem executar código; ciclos e
  campos desconhecidos viram aviso no campo. Renomear um campo atualiza as fórmulas que usavam o nome antigo. Modelos e
  fichas sincronizam com a nuvem (mesma tabela `personagens`, com `dados.sistema` = `modelo` ou `livre`; cada ficha
  sobe com uma cópia do modelo) e podem ser vinculadas a campanhas do sistema *Personalizada*: o mestre abre só para leitura, as rolagens dela vão
  para a mesa. Também saem/entram por arquivo JSON.
- Aba **Guia** (antes Compêndio) para consultar magias (filtro por lista e nível), classes e subclasses, raças, antecedentes, talentos, condições e monstros, com busca sem acento e a página do livro.
  Também traz o **equipamento do SRD 5.1** completo (moedas, armas, armaduras, equipamento de aventura, ferramentas, montarias e veículos, mercadorias, serviços e pacotes; CC BY 4.0, em metros e quilos), as regras rápidas, favoritos e uma busca em tudo.
- **Bestiário**: os 322 monstros do SRD 5.1 em português (Guia → Monstros), com busca pelo nome em português ou inglês e
  filtros de tipo e nível de desafio. Os dados ficam em `src/regras/dnd5e/dados/monstros/srd/` e só são baixados quando alguém
  abre o bestiário. A tradução é feita por `scripts/bestiario/` (glossário automático + `frases.json`, frase a frase).
  **Meus personagens** (`#/bestiario`; antes "Meus monstros"): criar, copiar do SRD para editar, foto opcional, importar
  e exportar em JSON (formato `tomo-monstros`, o caminho para trazer monstros de livros sem colocá-los no repositório).
  Cada um tem um **papel** escolhido na criação, **Inimigo** (padrão), **Aliado** ou **NPC** (só consulta), guardado em
  `Monstro.papel` dentro do mesmo JSON. Ficam na conta, na tabela `personagens` com `dados.sistema = 'monstro'`, e só o
  dono lê.
  **Imagens:** cada tipo de monstro tem um ícone do [game-icons.net](https://game-icons.net) (Lorc, Delapouite e
  colaboradores, licença [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); `iconesDeMonstros.ts`), usado quando não há foto.
  O mestre pode pôr foto em qualquer monstro do SRD sem copiá-lo (botão da câmera no bestiário); a foto fica na conta
  (`dados.sistema = 'fotomonstro'`) e aparece no bestiário, no Guia e no combate.
  Crédito: Monstros do SRD 5.1 (Wizards of the Coast), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), traduzidos pelo Tomo.
