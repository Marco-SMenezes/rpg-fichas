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

**Esqueci minha senha** precisa de um servidor de e-mail próprio (o padrão do Supabase só entrega para membros da
organização). Em **Authentication → Emails → SMTP Settings**, ligue o *Custom SMTP* (com Gmail: `smtp.gmail.com`, porta
`465`, o endereço como usuário e uma *senha de app* do Google). Depois, em **Emails → Reset Password**, use
[`supabase/email-senha-nova.html`](supabase/email-senha-nova.html): o link com `token_hash` vale em qualquer navegador.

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

## Campanhas

Aparecem no botão **Campanhas** da lista quando a nuvem está configurada. O histórico de cada etapa e as decisões ficam
no segundo cérebro (Drive) e nos desenhos em `docs/superpowers/specs/`; aqui só o que é preciso para mexer no código.

- O mestre cria a campanha e recebe um **código de 6 caracteres**. O **sistema** (*D&D 5e* ou *Personalizada*) não muda
  depois, e o banco confere a regra ao vincular a ficha (migração `0008`). O jogador entra pelo código e vincula uma ficha.
- **Mesa e rolagens ao vivo** (Supabase Realtime): o mestre abre cada ficha só para leitura; o que o jogador rola na
  ficha vinculada aparece na campanha na hora.
- **Combate:** iniciativa ao vivo, com "Próximo turno" só do mestre. A vida, a CA e o bloco dos monstros ficam em
  `segredos_do_combate`, que só o mestre lê; a mesa lê `participantes`. A ficha do jogador é a fonte da verdade da
  vida (`src/combate/ponte.ts`; o mestre ajusta por `ajustes_de_vida`). Ataques com alvo: `src/combate/ataques.ts`,
  função `atacar` no banco (o jogador não vê a CA). O histórico é escrito por gatilhos no banco.
- **Meus personagens do mestre** entram no combate com o papel escolhido: **inimigo** (vida escondida), **aliado** (a mesa
  vê a vida; linha de jogador sem `personagem_id`, `ehAliadoCriatura`, migração `0022`) ou **NPC** (nunca entra).
- **XP automático** (opção da campanha D&D 5e, migração `0025`; liga e nunca desliga): o XP fica na ficha (`xp`) e chega
  por recados na tabela `ajustes_de_nivel` (`src/nuvem/nivel.ts`), aplicados uma vez pelo aparelho do dono
  (`src/combate/ponte.ts`). Sob XP o botão de subir de nível trava até o XP bastar ou o mestre liberar.
- **Mapas de batalha** (migração `0038`): grade em `src/mapas/mapa.ts`. `mapas` é só do mestre; a mesa lê `mapas_na_mesa` (vista
  já sem o que está escondido) e `posicoes_no_mapa`. O jogador só olha: quem põe e move as fichas é o mestre (`0040`). A arte são imagens em
  `public/mapas/<estilo>/` (pintado, semirrealista, realista), geradas no Blender por `ferramentas/arte-mapas`.
- **Escudo do mestre** (migração `0014`): rolagens secretas, anotações só do mestre e cartões de consulta
  (`src/escudo/cartoes.ts`). **Trilhas sonoras:** `notas_mestre.trilhas`, player em `src/trilhas/PlayerDeTrilhas.tsx`.

Contas precisam de aprovação (migração `0005_aprovacao.sql`): até o dono aprovar, a conta não lê nem grava nada. O dono
vê os pedidos em **Conta → Pedidos de conta** (`#/contas`) e é marcado em `privado.admins` (fora do repositório, direto
no banco). O Supabase limita tentativas de cadastro e login por endereço (Authentication → Rate Limits).

As regras de acesso são testadas num Postgres local com `supabase/testes/rodar.sh`, que deve terminar em "RLS: tudo certo".

## Livros extras (Xanathar, Livro do Jogador 2024)

O conteúdo desses livros não fica no repositório (que é público e só tem SRD). Ele mora na tabela `livros_dados` do Supabase (`livro`, `versao`, `dados` em JSON), lida só por contas aprovadas. O app baixa só os livros ligados na campanha e guarda em cache; vale a **maior versão** de cada livro, e cada versão é cumulativa (correção = versão nova). O código que lê esses dados está em `src/regras/dnd5e/registroDeLivros.ts` e `mecanicas.ts`. A ficha guarda a edição (`Personagem.edicao`; ausente = 2014) e a campanha escolhe as edições aceitas.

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

## O que existe

O catálogo completo de funções de cada tela ficou no histórico do git (versão deste arquivo antes de 2026-12) e no
segundo cérebro. Em resumo: raças, classes e subclasses do Livro do Jogador, talentos, antecedentes e 361 magias
(`dados/`); criação guiada e ficha interativa em abas, com subida de nível e modo de jogo; rolador de dados; Construtor de
fichas personalizadas; Guia com equipamento e monstros do SRD 5.1; Bestiário e Meus personagens; exportar e importar em JSON.

## Créditos e licenças

- Monstros e equipamento do SRD 5.1 (Wizards of the Coast), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  traduzidos pelo Tomo. Os dados dos monstros ficam em `src/regras/dnd5e/dados/monstros/srd/` e só são baixados ao abrir
  o bestiário (tradução por `scripts/bestiario/`). Monstros de outros livros nunca vão para o repositório: entram só pela
  importação em **Meus personagens** (formato `tomo-monstros`).
- Ícones de monstros do [game-icons.net](https://game-icons.net) (Lorc, Delapouite e colaboradores), licença
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (`iconesDeMonstros.ts`).
