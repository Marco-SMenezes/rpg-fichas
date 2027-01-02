# MAPA do Tomo

Qual arquivo cuida de quê. Caminhos a partir de `src/`, salvo indicação. Arquivo novo ou movido: atualize aqui.

## Ficha e contas

| Assunto | Onde |
| --- | --- |
| Conta da ficha (PV, CA, deslocamento, bônus) | `regras/dnd5e/motor/ficha.ts`, `calculos.ts` |
| Dano, cura, descanso, subir de nível | `regras/dnd5e/motor/progressao.ts` |
| Criar personagem | `app/paginas/criacao/` (`Criacao.tsx`, `Passos.tsx`, `Loja.tsx`), `regras/dnd5e/motor/criacao.ts` |
| Tela da ficha | `app/paginas/ficha/` (`Ficha.tsx`; um arquivo por bloco em `blocos/`) |
| Classes, raças, talentos, magias, itens (só SRD) | `regras/dnd5e/dados/` |
| Livros além do SRD (vêm da nuvem) | `nuvem/livros.ts`, `regras/dnd5e/registroDeLivros.ts`, `mecanicas.ts`, `app/livros.ts` |
| Edição 2014 ou 2024 | `regras/dnd5e/edicoes.ts`, `motor/conversao.ts` |
| Travas de magia e preparo | `regras/dnd5e/motor/magias.ts`, `travas.ts` |
| Lista de personagens, Guia, Dados | `app/paginas/Lista.tsx`, `Guia.tsx`, `Dados.tsx` |
| Conta, senha, aprovação | `nuvem/nuvem.ts`, `senha.ts`, `app/paginas/Contas.tsx`, `app/componentes/Conta.tsx` |
| Salvar no aparelho e sincronizar | `armazenamento/personagens.ts`, `nuvem/sincronizacao.ts` |
| Ficha personalizada (outros sistemas) | `universal/`, `app/paginas/livre/` |

## PDF

`exportacao/`: `pdf.ts` (preenche), `camposDoPdf.ts` (ficha → campos do modelo), `fichaPropria.ts` (PDF do Tomo), `caber.ts` (texto na caixa).

## Mesa e combate

| Assunto | Onde |
| --- | --- |
| Campanha e estante | `app/paginas/campanhas/Campanha.tsx`, `Campanhas.tsx`, `nuvem/campanhas.ts`, `estante/` |
| Combate | `app/paginas/campanhas/Combate.tsx`, `combate/` (regras), `nuvem/combate.ts` |
| Ficha ⇄ combate (vida, condições) | `combate/ponte.ts` |
| Encontros, XP | `campanhas/Encontros.tsx`, `EncerrarComXp.tsx`, `nuvem/encontros.ts` |
| Tesouro | `campanhas/Tesouro.tsx`, `nuvem/tesouro.ts`, `regras/dnd5e/motor/tesouro.ts`, `sorteioDeTesouro.ts` |
| Escudo do mestre | `campanhas/Escudo.tsx`, `escudo/` |
| Anotações | `anotacoes/`, `app/paginas/anotacoes/`, `campanhas/Anotacoes.tsx` |
| Elenco e Bestiário | `bestiario/`, `app/paginas/bestiario/` |
| Trilhas sonoras | `trilhas/`, `campanhas/Trilhas.tsx` |

## Mapas

| Assunto | Regras (`mapas/`) | Desenho (`mapas/`) | Tela (`app/paginas/campanhas/`) |
| --- | --- | --- | --- |
| Batalha (grade) | `mapa.ts` | `desenho.ts` | `Mapas.tsx`, `DesenhoDoMapa.tsx`, `MapaDoCombate.tsx`, `MenuDoMapa.tsx` |
| Cidade | `cidade.ts`, `interior.ts` | `desenhoCidade.ts`, `repintar.ts` (só o que mudou ao soltar), `pintor.ts` e `pintor.worker.ts` (desenho fora da tela principal; pedido em `pedidoDeDesenho.ts`), `imagem.ts`, `formaDaAgua.ts` (beira do rio e do mar), `aguaRealista.ts`, `muralha*.ts` | `Cidade.tsx`, `MenuDaCidade.tsx`, `LupaDaCidade.tsx` (nitidez de perto), `ArrastoNaCidade.tsx` (construção no dedo), `usarTraco.ts` (risco de prévia, também na região) |
| Região | `regiao.ts`, `ligar.ts` (estradas), `ligacao.ts` (região ↔ cidade), `nomes.ts` | `desenhoRegiao.ts`, `casas.ts`, `natureza.ts` | `Regiao.tsx`, `MenuDaRegiao.tsx`, `FantasmaNoMapa.tsx` (prévia, também na cidade) |
| Cidade: prédios em 3D e cor | `predios3d.ts` (imagens, cache), `tingir.ts` (cor pela máscara `masc`) | `public/mapas/realista/` | |

Imagens: `public/mapas/` (geradas por `ferramentas/arte-mapas/`). Nuvem: `nuvem/mapas.ts`.

## Vale para tudo (na raiz do repositório)

- Rotas e entrada: `src/app/App.tsx`, `rotas.ts`. Componentes comuns: `src/app/componentes/`.
- Visual: `src/app/estilos/` e `docs/padrao-visual.md`.
- Banco: `supabase/migrations/`, testes de acesso em `supabase/testes/`.
- Testes no navegador: `e2e/<assunto>.spec.ts`; testes de regra: `*.test.ts` ao lado do código. Robô semanal: `robo/`.
- Publicação: `.github/workflows/pages.yml` (site) e `verificar.yml` (testes); sem internet: `src/pwa/`.
