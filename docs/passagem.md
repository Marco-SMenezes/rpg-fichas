# Passagem (2026-11-29)

## Estado
- Branch `claude/elegant-volta-o9bug4`, publicada em `main` e `ccr-2018480f-o7pb8z`; último commit de código: 534421d (mesa ao lado das anotações).
- Testes: tipos ok, 453 de regras, 206 no navegador (6 pulados). Banco: migração 0023 (monstro morto) aplicada no Supabase.

## Entregue
- Combate: inimigo morto fica apagado com "Morto", o mestre traz de volta, e o turno pula os mortos.
- Ícones nas abas (Dados com dois dados); casca neutra nos tokens (`src/app/estilos/tokens.css`).
- Personagens: coluna "Fichas" por sistema com filtro e resumo ao lado; ficha personalizada com forma própria.
- Ficha de D&D na pele do resumo (cantos cortados, vida em segmentos, selo do nível); "Escolher o que aparece" na cabeça.
- Organizar em colunas (`src/layout/layout.ts`), arrastar sem sumir nem sobrepor.
- Campanhas viram estante (livros em pé, "Você mestra" / "Você joga").
- Página da campanha: combate em faixa inteira; Mesa em lista estreita ao lado das Anotações, com o convite na cabeça; rolagens por último.

## Pendente
- Aba Combate da campanha ainda no visual antigo (`src/app/paginas/campanhas/Combate.tsx`, não formatar).
- "Restaurar padrão" no Organizar para quem tem layout salvo antigo (`src/app/paginas/ficha/Painel.tsx`).
- Conferir o workflow Verificar no GitHub (`.github/workflows/verificar.yml`).

## Depende do usuário
- Testar em dois aparelhos: monstro morto e "Trazer de volta", a estante e a página nova da campanha.
- Proteção contra senhas vazadas no Supabase exige plano Pro (fica de fora).

## Armadilhas
- Máquina nova: rodar `npm ci` antes do `tsc` (sem isso dá erro de tipos falso).
- Fotos de conferência: spec temporário `e2e/zz-foto.spec.ts`, apagar antes do commit (o hook de parada reclama). Para dados da mesa, `page.route('**/rpc/mesa_da_campanha*')` depois do `ligarNuvem`.
- Prévias em HTML: escrever arquivo e usar `goto` (com `setContent` a foto sai em branco).
- `getByRole('heading', { name: 'Mesa' })` casa com "Anotações da mesa": use `exact: true`.
