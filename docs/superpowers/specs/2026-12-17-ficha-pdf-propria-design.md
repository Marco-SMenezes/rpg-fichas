# Ficha em PDF editável própria do Tomo

## Intenção
Hoje "Exportar PDF" só funciona se a pessoa carregar o A-d.pdf (ficha oficial, não pode ir ao repositório público). Marco quer exportar sem depender de um arquivo específico. Escolha dele: o Tomo desenha a própria ficha editável.

## Metas
- Exportar PDF editável (campos de formulário preenchidos) em qualquer aparelho, sem escolher modelo.
- Reaproveitar `camposDoPdf` sem mudar: a ficha própria usa os mesmos nomes de campo do A-d.pdf.
- Manter o A-d.pdf como opção para quem quiser o visual oficial.

## Fora do escopo
- Aceitar PDFs editáveis de terceiros (mapeamento de campos).
- Distribuir o A-d.pdf.
- Mudar o visual do site.

## Abordagens consideradas
1. **Ficha própria desenhada com pdf-lib (escolhida)**: sem arquivo, sem direitos autorais, controle total de caixas e letra.
2. Aceitar qualquer PDF com tela de ligação de campos: mais flexível, mais trabalho a cada modelo.
3. Distribuir o A-d.pdf: material oficial em repositório público.

## Desenho
- Novo `src/exportacao/fichaPropria.ts`: cria um documento A4 de 3 páginas (principal, história, magias) com rótulos e molduras desenhados e campos de texto/caixas de marcação com os nomes de `camposDoPdf`. Letra Helvetica (WinAnsi, `paraWinAnsi` já existe), cores neutras que imprimem bem, destaque na cor do Tomo.
- Aparência vira campo de texto de várias linhas de verdade (no A-d.pdf é um botão).
- Transbordo: Características e Traços e Equipamento continuam na caixa grande da página 2 como hoje (`cortarParaCaber`).
- `preencherModelo` passa a receber o documento (próprio ou carregado); o preenchimento é um só.
- Tela da lista: "Exportar PDF" gera a ficha própria direto. "Exportar no modelo A-d.pdf" mantém o fluxo atual de escolher/guardar o modelo.
- Testes: unitário (todos os nomes de `camposDoPdf` existem na ficha própria; os 159 casos de ficha cabem) e e2e (baixar o PDF e conferir os campos).

## A cargo de quem constrói
Posição exata das caixas e o visual: mostrar prévia (celular/computador do PDF renderizado) ao Marco antes de mesclar.
