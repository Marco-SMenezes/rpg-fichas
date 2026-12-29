# Padrão visual do Tomo

O visual do Tomo é original, criado por nós; não segue nenhuma marca. Este documento descreve o que **já existe** no código (nada aqui muda a aparência) e diz como mudar o padrão ou abrir uma exceção numa tela sem quebrar o resto.

Fonte da verdade: os tokens em `src/app/estilos/tokens.css`. Se este texto e o CSS discordarem, vale o CSS: corrija o texto.

## Como o padrão é montado

| Arquivo | Papel |
| --- | --- |
| `src/app/estilos/tokens.css` | Variáveis: fontes, escalas, cores claro/escuro, pele de D&D, movimento |
| `src/app/estilos/base.css` | Reset, corpo, títulos, campos de formulário, foco, `.rotulo`, `.suave`, movimento reduzido |
| `src/app/estilos/componentes.css` | Peças reutilizáveis: botão, campo, segmentos, opção, contador, bloco, etiqueta, aviso, nota, diálogo, seletor de cor |
| `src/app/estilos/rolador.css`, `barra-de-nivel.css` | Barra de dados e resultado de rolagem; barra de nível |
| `src/app/estilos/paginas.css` | Estilo por tela (seções `/* ---------- Tela ---------- */`) |
| `src/app/estilos/excecoes.css` | Exceções por tela, carregado por último |

Regra de ouro: **cor, espaço, raio e movimento vêm de variáveis**. Valor solto (`22px`, `#fff`) só em detalhe único de uma tela, e se aparecer em três lugares vira token.

## Cores

A casca é neutra, e cada cinza leva 3 a 8% da cor de destaque (`color-mix`), então tudo acompanha a cor que a pessoa escolhe. Profundidade vem da escada de tons e de filetes, quase sem sombra.

| Token | Papel | Escuro (padrão) | Claro |
| --- | --- | --- | --- |
| `--fundo` | fundo da página | `#0f0f11` | `#f7f7f6` |
| `--superficie` | cartões, diálogos | `#151518` | `#ffffff` |
| `--superficie-2` | campos, hover | `#1c1c20` | `#f0f0ee` |
| `--superficie-3` | realce de terceiro nível | `#25252a` | `#e6e6e3` |
| `--linha` / `--linha-forte` | filetes suaves / de campos e botões | `#26262b` / `#36363c` | `#e3e3e0` / `#cfcfcb` |
| `--tinta` / `--tinta-2` / `--tinta-suave` | texto principal / secundário / apoio | `#ededf0` / `#c4c4cb` / `#8c8c95` | `#18181b` / `#45454d` / `#6e6e76` |
| `--verde` | aliado, sucesso | `#7fbf73` | `#2f7d3f` |
| `--amarelo` | vida abaixo da metade | `#e6c24f` | `#c99700` |
| `--sangue`, `--sangue-fundo` | perigo, inimigo, erro | `#e0705e`, `#2e1a17` | `#c2402e`, `#fbe9e6` |

**Destaque.** `--acento` (padrão cobre `#d0783f`) é escolhido pela pessoa entre 18 cores prontas (`src/tema/tema.ts`) ou livre. Derivados: `--acento-forte` (hover, links, texto sobre fundo), `--acento-fundo` (selecionado, nota), `--foco` (anel de foco) e `--sobre-acento` (branco ou quase preto, o que contrastar mais). Nunca escreva uma cor de destaque fixa: use esses tokens.

**Modo.** `data-tema="claro|escuro"` no `<html>`; a preferência "sistema" resolve por `prefers-color-scheme`. Escuro é o padrão.

**Pele de D&D.** Para o que é do sistema (resumo do personagem, blocos da ficha): `--dnd-fundo`, `--dnd-placa`, `--dnd-placa-2`, `--dnd-guarnicao`, `--dnd-tinta`, `--dnd-suave`, `--dnd-luz`, `--dnd-perigo`. São apelidos dos tokens neutros, então não têm fundo próprio.

**Uso de cor com sentido.** Destaque = ação principal, seleção e identidade do personagem. Verde = aliado/ok. Sangue = perigo, inimigo, erro. Não use cor só para enfeitar, e nunca como única pista (acompanhe de texto ou ícone).

## Tipografia

- Títulos (`h1`–`h3`, marca, números grandes): **Alegreya**, peso 600 e 700 (`--fonte-titulo`).
- Texto e interface: **Alegreya Sans**, 400, 400 itálico e 700 (`--fonte-texto`).
- Fontes locais via `@fontsource`, importadas em `src/app/main.tsx`; peso novo exige novo import.
- Escala `--t-12/14/16/18/22/28/36` (rem). Corpo 16, entrelinha 1,5. `h1` 28, `h2` 22, `h3` 18, entrelinha 1,15.
- `text-wrap: balance` nos títulos e `pretty` nos parágrafos.
- Rótulo (`.rotulo`): 12px, 700, caixa alta, `letter-spacing: 0.08em`, cor `--tinta-suave`. Títulos de bloco da ficha: 11px, 800, 0,1em.
- Números de jogo: `.numeros` (`tabular-nums`) para colunas e contadores não pularem.

## Espaçamento, forma e tamanho

- Escala de espaço `--e-4/8/12/16/24/32/48`. Entre itens relacionados 8–12; entre blocos 16–24; margem lateral da página `--margem` (16, e 32 a partir de 900px).
- Raios: `--raio` 8px (botão, campo, cartão), `--raio-g` 12px (diálogo, painel), 999px só em pílulas, 3px em etiquetas. Evite arredondar tudo.
- Alvo de toque mínimo `--toque` 44px (botões, campos, contadores).
- Largura: `--largura` (`none`, a tela toda). A criação e as listas ganham colunas em tela larga (`auto-fill, minmax(...)`).
- Pontos de quebra usados: 480, 600, 720, 900 e 1100px (`max-width: 599px` para celular). Celular primeiro; diálogos viram folha de baixo abaixo de 600px.
- Camadas (`z-index`): topo 20, barra de dados 30, resultado de rolagem 31, pular-para-o-conteúdo 100; dentro de componentes use 1–3.
- Forma de objeto (ficha de D&D): cantos cortados com `--corte` (10–14px) e guarnição interna na cor `--dnd-guarnicao`; selo de nível hexagonal. Só em telas de sistema, não em formulários gerais.

## Componentes

Todos já existem em `componentes.css`; reuse antes de criar.

- **Botão** `.botao` + variações `--primario` (um por área), `--perigo`, `--fantasma`, `--icone`, `--bloco`. Altura mínima 44px, peso 600, hover só troca fundo e borda. Ações secundárias ficam num menu (`MenuDeAcoes`): só ⋯ ou com texto ("Acrescentar", "Mais", "Arquivos"); ação destrutiva fica sozinha e afastada das outras.
- **Campo** `.campo` (rótulo + controle + `.campo__ajuda`), controles com fundo `--superficie-2` e borda `--linha-forte`. Grades: `.grade-campos`, `.grade-textos`.
- **Segmentos** `.segmentos` para 2–5 opções exclusivas curtas; **Opção** `.opcao` para escolhas com título e detalhe; **Contador** `.contador` (− valor +).
- **Bloco** `.bloco`: filete em cima, título e conteúdo; separa seções sem cartão.
- **Título e texto** `dl.definicoes`: duas colunas em tela larga; no celular (até 479px) o título vira rótulo (12px, caixa alta, `--tinta-suave`) colado no texto, com um filete entre os grupos.
- **Etiqueta** `.etiqueta` (`--acento`, `--aliado`, `--inimigo`). Só as etiquetas das anotações são pílulas coloridas.
- **Linha de magia**: nome com C/R pequenos (`.magia__etiquetas`); origem, uso e nível aprendido em texto pequeno sob o nome (`.magia__extra`), sem caixa.
- **Aviso** `.aviso` (perigo/erro) e **nota** `.nota` (informação): barra de 3px à esquerda.
- **Diálogo** `.dialogo`: cabeça e rodapé fixos, só o corpo rola; `--larga` em tela larga.
- **Vazio** `.vazio`: título + uma frase + a ação que resolve. Aba de campanha sem nada (Trilhas, Mapas): painel tracejado com título, botão e frase centralizados.
- **Tela larga** (a partir de 1100px): nada de lista esticada numa coluna só. Guia e Bestiário usam três colunas (o item aberto cresce na própria coluna); o Elenco põe a lista à esquerda e a ficha escolhida ao lado (nome e Editar no alto, traços e ações fechados com setinha).
- **Mapa aberto** (`.editor-mapa`, `TelaDoMapa.tsx`): tela cheia; a página não rola, só o mapa anda. Em cima, voltar, nome, Desfazer e zoom; nada cobre o desenho além do menu de desenhar. No computador, painel de 300px ao lado; no celular, as opções da ferramenta vão numa fileira que desliza e o resto fica no botão Ajustes. Opções do painel são botões com borda, em grade.
- **Ícones**: SVG de traço em `src/app/componentes/Icone.tsx`, sem emoji.
- **Foco**: `:focus-visible` com anel de 2px em `--foco`, nunca removido.

## Tom dos textos

- Português do Brasil, direto, na voz de quem joga: "Descanso longo", "Criar personagem", "Salvo.", "Não foi possível salvar."
- Botão é verbo no infinitivo ou nome da ação; sem "Clique aqui".
- Estado vazio explica o que acontece e como começar: "Nenhuma. Ao conjurar uma magia de concentração, ela aparece aqui."
- Carregando: "Carregando…" (reticências reais). Erro diz o que falhou e o que fazer; nunca só "Erro".
- Regras do jogo usam os termos do PHB em português. Sem frases de efeito de marketing, sem exclamações.

## Movimento

- Curto e funcional: `--mov-curto` 120ms (botão, amostra), `--mov-medio` 200ms (barras), curva `--mov-curva` (`ease`). Animações de entrada usam `@keyframes surgir`. Troca de seção, só no topo: a barra da aba ativa é uma peça só que desliza da aba antiga para a nova (420ms, `Topo.tsx`), o ícone cresce de 0,6 a 1 (`--mov-aba` 450ms) e as letras do nome aparecem uma a uma (45ms entre letras, 240ms cada). O conteúdo da página não anima.
- Aparência > caixa Animações desmarcada (`data-animacoes` na raiz, guardado com o tema) corta todas as animações e transições; o aparelho com movimento reduzido já faz o mesmo. Código em JavaScript usa `semMovimento()` (`src/app/movimento.ts`).
- Janelas (`.dialogo`): `--mov-janela` 280ms; no computador esmaecem e sobem 14px, no celular sobem de baixo como folha, e o fundo escuro esmaece junto.
- Abas da ficha e da campanha (`.abas-ficha`): a barra da aba ativa é uma peça só que desliza entre as abas (420ms, `BarraDaAba.tsx`), como no topo.
- Seções que abrem e fecham: `<details>` (Guia, itens, trilha de evolução) animam a altura em `--mov-abrir` 280ms onde o navegador suporta `::details-content`; os painéis criados no clique (detalhe da magia, lista de livros) entram com `abrir-painel`.
- Vida no combate: o número pisca vermelho ao perder e verde ao ganhar (900ms, `pv-dano` e `pv-cura`).
- Vida na ficha: o bloco inteiro pisca vermelho ao perder e verde ao ganhar (900ms, `bloco-perda-*` e `bloco-ganho-*`); os quadradinhos são verdes, amarelos abaixo da metade e vermelhos abaixo de um quarto. Os pontos temporários vêm depois, na cor de destaque (`--acento`). Até 30 pontos (vida máxima mais temporários) é um quadradinho por ponto; acima disso cada um vale 5 e enche em partes.
- Listas (`.elenco__lista`, `.prateleira__livros`): os itens entram em sequência (`--mov-lista` 320ms, 60ms de espera entre os sete primeiros; do oitavo em diante entram juntos).
- Só `transform` e `opacity` (e cor) animam; nada de `transition: all`.
- Decoração de hover (como o livro que sobe 4px) fica dentro de `@media (prefers-reduced-motion: no-preference)`. Em `base.css`, movimento reduzido corta durações para 0,01ms.

## Como mudar o padrão

1. **Mudança global** (ex.: raio maior, outro tom de cinza, outra fonte): edite o token em `tokens.css`. Componentes e telas seguem sozinhos. Confira nos dois modos e em duas cores de destaque.
2. **Componente novo**: em `componentes.css`, só com tokens. Atualize a seção "Componentes" acima.
3. **Estilo de uma tela**: em `paginas.css`, na seção da tela, escopado pela classe do `<main class="pagina nome-da-tela">`.
4. Rode `/verificar` e olhe celular e computador antes de publicar.
5. Mudou token, escala ou componente: atualize este documento no mesmo commit.

## Exceções por tela

Uma tela pode fugir do padrão sem mexer no global. O padrão é: **sobrescreva tokens dentro do escopo da tela**; como os componentes leem os tokens, a tela inteira muda de forma coerente.

```css
/* src/app/estilos/excecoes.css */
.pagina.combate {
  --margem: var(--e-8); /* menos folga lateral, mais espaço para a mesa */
}
```

Regras:

1. Escopo pela classe da tela (a do `<main>`), nunca em `:root` (isso viraria mudança global).
2. Token primeiro; regra de componente só se o token não bastar.
3. Escreva em `excecoes.css` (carregado por último) ou na seção da tela em `paginas.css` para ajustes finos de layout.
4. Registre aqui, com o motivo. Exceção sem registro é bug.
5. Se três telas pedirem a mesma exceção, ela deve virar padrão (volte à seção anterior).

### Registro de exceções

| Tela (classe) | O que foge do padrão | Motivo | Onde |
| --- | --- | --- | --- |
| Criação de personagem (`:root.sem-barra-dados`) | Sem a barra de dados: `--barra-inferior: 0px` | Não há rolagem durante a criação | `tokens.css` |
| Ficha de D&D (`.ficha--dnd`) | Blocos com cantos cortados e guarnição; selo hexagonal de nível; títulos de bloco 11px | Pele de objeto do sistema | `paginas.css` ("Ficha de D&D") |
| Resumo do personagem (`.resumo`) | `--corte: 14px` e variáveis `--r-*` | Mesma pele, em outro contêiner | `paginas.css` |
| Diálogo largo (`.dialogo--larga`) | Largura de 880px em tela larga | Ficha do monstro precisa de espaço | `componentes.css` |
| Anotações (`.anotacoes`) | Visual de app de notas: coluna de pastas, lista sem molduras, título grande sem borda, propriedades (pasta, etiqueta) sob o título, texto sem caixa, arquivo aberto como cartão cinza arredondado, seletores em pílula, fundo da escrita sempre diferente do da página, opção Mostrar data (por anotação), mais espaço entre as anotações da lista, botão Personalizar (ícone da paleta) com fundo, letra e largura da escrita | Pedido do Marco: parecer um app de anotações; só cores e espaços de tokens, o tema segue o site | `excecoes.css` |
| Resultado de rolagem (`.resultado--topo`) | Posição no topo em vez de acima da barra | Telas sem barra de dados | `rolador.css` |

(Acrescente linhas conforme surgirem. Hoje `excecoes.css` só tem a regra das anotações.)

## Para quem for criar ou mexer em tela

A skill `site-sem-cara-de-ia` manda ler este documento primeiro: ele substitui a escolha de uma marca de referência. Perguntas de direção só valem para o que este padrão não cobre.

- Poderes ligáveis (aba Geral): botão `.condicao--poder` ligado usa o destaque do site (`--acento`), não o vermelho das condições, porque é benefício e não problema.

## Mapas de batalha

O desenho do mapa (pedra, água, porta, objetos, fundos, névoa e fichas) tem cores próprias (`src/mapas/pedra.ts`, `ObjetoDoMapa.tsx` e
`src/app/estilos/mapas.css`) e não muda com
o tema. Alcance, seleção e ficha da vez usam `--acento`.
Pisos, paredes e peças novos entram como opção a mais; o que um mapa já usa não muda de aparência.
