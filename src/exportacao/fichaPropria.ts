/**
 * Ficha editável própria do Tomo (carta, 3 páginas: principal, história, magias), no estilo das fichas de D&D: preto e
 * branco, molduras grossas de cantos arredondados, placas cinza. Não usa logo nem arte de ninguém: é tudo desenhado aqui.
 * Os campos têm os mesmos nomes do modelo A-d.pdf, então `camposDoPdf` serve aos dois.
 */
import type { PDFForm, PDFPage } from 'pdf-lib'
import { ATRIBUTOS, PERICIAS } from '../regras/dnd5e/dados/atributos'

const LARGURA = 612
const ALTURA = 792
const LINHAS_DE_MAGIA = [12, 13, 13, 13, 9, 9, 9, 7, 7]

export async function criarFichaPropria(): Promise<Uint8Array> {
  const { PDFDict, PDFDocument, PDFName, StandardFonts, TextAlignment, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle('Ficha de personagem - Tomo')
  doc.setCreator('Tomo')
  const form = doc.getForm()
  const serifa = await doc.embedFont(StandardFonts.TimesRoman)
  const negrito = await doc.embedFont(StandardFonts.TimesRomanBold)
  const titulo = await doc.embedFont(StandardFonts.TimesRomanBoldItalic)
  const sans = await doc.embedFont(StandardFonts.Helvetica)

  const PRETO = rgb(0.06, 0.06, 0.07)
  const CINZA = rgb(0.86, 0.86, 0.87)
  const CINZA_CLARO = rgb(0.93, 0.93, 0.94)
  const SUAVE = rgb(0.5, 0.5, 0.52)
  const BRANCO = rgb(1, 1, 1)

  let pagina!: PDFPage
  const novaPagina = () => (pagina = doc.addPage([LARGURA, ALTURA]))

  // ---------- desenho ----------
  const rotulo = (s: string, cx: number, y: number, tam = 6, cor = PRETO) =>
    pagina.drawText(s, { x: cx - negrito.widthOfTextAtSize(s, tam) / 2, y, size: tam, font: negrito, color: cor })
  const texto = (s: string, x: number, y: number, tam = 7, cor = PRETO) => pagina.drawText(s, { x, y, size: tam, font: serifa, color: cor })

  const arredondado = (w: number, h: number, r: number) =>
    `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`
  const chanfrado = (w: number, h: number, c: number) => `M ${c} 0 H ${w - c} L ${w} ${c} V ${h - c} L ${w - c} ${h} H ${c} L 0 ${h - c} V ${c} Z`
  const forma = (caminho: string, x: number, y: number, h: number, o: { cor?: typeof PRETO; borda?: number; contorno?: typeof PRETO } = {}) =>
    pagina.drawSvgPath(caminho, { x, y: y + h, color: o.cor ?? BRANCO, borderColor: o.contorno ?? PRETO, borderWidth: o.borda ?? 1.5 })
  /** Moldura grossa de cantos arredondados, com o título embaixo. */
  const caixa = (x: number, y: number, w: number, h: number, tit?: string, r = 7) => {
    forma(arredondado(w, h, r), x, y, h)
    if (tit) rotulo(tit, x + w / 2, y + 4.5, 6.2)
  }
  const placa = (x: number, y: number, w: number, h: number, r = 8) =>
    forma(arredondado(w, h, r), x, y, h, { cor: CINZA, contorno: rgb(0.7, 0.7, 0.72), borda: 0.8 })
  const linha = (x1: number, y1: number, x2: number, y2: number, esp = 0.6) =>
    pagina.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: esp, color: PRETO })
  const circulo = (cx: number, cy: number, r: number, esp = 1.2) =>
    pagina.drawCircle({ x: cx, y: cy, size: r, color: BRANCO, borderColor: PRETO, borderWidth: esp })

  interface OpcoesCampo {
    multi?: boolean
    /** 0 = a letra se ajusta ao campo. */
    tam?: number
    centro?: boolean
  }
  /** A biblioteca põe fundo branco e borda preta em todo campo: tira, para o campo aparecer sobre o que foi desenhado. */
  const semFundo = (widgets: ReturnType<ReturnType<PDFForm['createTextField']>['acroField']['getWidgets']>) => {
    for (const w of widgets) {
      const mk = w.dict.lookupMaybe(PDFName.of('MK'), PDFDict)
      mk?.delete(PDFName.of('BG'))
      mk?.delete(PDFName.of('BC'))
    }
  }
  const campo = (nome: string, x: number, y: number, w: number, h: number, o: OpcoesCampo = {}) => {
    const c = form.createTextField(nome)
    if (o.multi) c.enableMultiline()
    c.setAlignment(o.centro ? TextAlignment.Center : TextAlignment.Left)
    c.addToPage(pagina, { x, y, width: w, height: h, font: sans, textColor: PRETO, borderWidth: 0 })
    c.setFontSize(o.tam ?? 9)
    semFundo(c.acroField.getWidgets())
  }
  /** Bolinha de marcar: o círculo é desenhado e a caixa de marcar fica por cima, sem borda. */
  const bolinha = (nome: string, x: number, y: number, tam = 8) => {
    circulo(x + tam / 2, y + tam / 2, tam / 2 + 0.6, 1)
    const c = form.createCheckBox(nome)
    c.addToPage(pagina, { x, y, width: tam, height: tam, borderWidth: 0, textColor: PRETO })
    semFundo(c.acroField.getWidgets())
    c.defaultUpdateAppearances()
  }
  /** Campo numa caixa de cantos cortados, com o rótulo no alto. */
  const mostrador = (nome: string, rot: string, x: number, y: number, w: number, h: number, o: OpcoesCampo = {}) => {
    forma(chanfrado(w, h, 6), x, y, h)
    rotulo(rot, x + w / 2, y + h - 8, 5.2)
    campo(nome, x + 4, y + 4, w - 8, h - 14, { centro: true, ...o })
  }
  /** Caixa de texto grande: o campo ocupa toda a caixa e o título vai embaixo. */
  const caixaDeTexto = (nome: string, tit: string, x: number, y: number, w: number, h: number) => {
    caixa(x, y, w, h, tit)
    campo(nome, x + 4, y + 13, w - 8, h - 17, { multi: true })
  }

  /** Faixa do alto: nome do personagem na fita, e os dados à direita numa placa cinza. */
  const cabecalho = (campoDoNome: string, legenda = 'NOME DO PERSONAGEM', larguraDoNome = 173) => {
    pagina.drawSvgPath(arredondado(574, 30, 14), { x: 20, y: 772, color: CINZA_CLARO })
    pagina.drawText('FICHA DE PERSONAGEM', { x: 46, y: 752, size: 19, font: titulo, color: PRETO })
    pagina.drawText('Tomo', { x: 46, y: 741.5, size: 7, font: negrito, color: SUAVE })
    forma('M 0 0 L 12 0 L 6 22 L 12 44 L 0 44 L 6 22 Z', 22, 695, 44, { cor: CINZA, borda: 1 })
    forma('M 0 0 H 238 V 41 H 0 Z', 30, 697, 41, { borda: 1.6 })
    campo(campoDoNome, 45, 711, larguraDoNome + 6, 21, { tam: 0 })
    linha(45, 710.5, 45 + larguraDoNome + 6, 710.5, 0.5)
    texto(legenda, 46, 700, 6.2)
  }
  const painelDeDados = (campos: [string, string, number, number, number][], y = 684) => {
    placa(262, y, 316, 62, 10)
    forma(arredondado(308, 54, 8), 266, y + 4, 54, { cor: CINZA_CLARO, borda: 1.6 })
    for (const [nome, rot, x, fy, w] of campos) {
      campo(nome, x, fy, w, 15, { tam: 0 })
      linha(x, fy - 0.5, x + w, fy - 0.5, 0.5)
      texto(rot, x, fy - 8, 6.2)
    }
  }

  // ======================= Página 1 =======================
  novaPagina()
  cabecalho('Nome do Personagem')
  painelDeDados([
    ['Classe & Nível', 'CLASSE & NÍVEL', 268, 726, 109],
    ['Antecedentes', 'ANTECEDENTES', 383, 726, 90],
    ['Nome do Jogador', 'NOME DO JOGADOR', 480, 726, 90],
    ['Raça', 'RAÇA', 268, 700, 109],
    ['Tendência', 'TENDÊNCIA', 383, 700, 90],
    ['Experiência', 'EXPERIÊNCIA', 480, 700, 90],
  ])

  // atributos, na faixa cinza da esquerda
  placa(27, 226, 64, 440, 9)
  ATRIBUTOS.forEach((a, i) => {
    const topo = 652 - i * 71.5
    forma(arredondado(50, 58, 7), 33, topo - 58, 58)
    rotulo(a.nome.toUpperCase(), 58, topo - 9, a.nome.length > 9 ? 4.6 : 5.6)
    campo(`Modificador de ${a.nome}`, 36, topo - 42, 42, 28, { tam: 18, centro: true })
    pagina.drawEllipse({ x: 58, y: topo - 53, xScale: 18, yScale: 10, color: BRANCO, borderColor: PRETO, borderWidth: 1.3 })
    campo(a.nome, 46, topo - 60, 23, 14, { tam: 9, centro: true })
  })

  // inspiração e proficiência
  forma(arredondado(111, 23, 6), 94, 641, 23)
  forma(arredondado(29, 23, 5), 93, 641, 23, { cor: CINZA_CLARO })
  campo('Bônus de Inspiração', 93, 642, 28, 20, { tam: 11, centro: true })
  rotulo('INSPIRAÇÃO', 165, 649.5, 6.2)
  forma(arredondado(97, 22, 6), 108, 604, 22)
  circulo(108, 615, 14)
  campo('Bônus de Proficiência', 94, 604, 28, 22, { tam: 11, centro: true })
  rotulo('BÔNUS DE PROFICIÊNCIA', 168, 612, 5.6)

  // testes de resistência
  caixa(94, 492, 111, 101, 'TESTES DE RESISTÊNCIA')
  ATRIBUTOS.forEach((a, i) => {
    const y = 574 - i * 13.4
    bolinha(`Check Box - Teste de Resistência - ${a.nome}`, 99.5, y + 1.5, 8)
    campo(`Teste de Resistência - ${a.nome}`, 111, y, 19, 11, { tam: 8, centro: true })
    linha(111, y + 0.5, 130, y + 0.5, 0.5)
    texto(a.nome, 134, y + 2.5, 7.2)
  })

  // perícias
  caixa(94, 208, 111, 276, 'PERÍCIAS')
  PERICIAS.forEach((per, i) => {
    const y = 459 - i * 13.45
    bolinha(`Check Box -Perícia - ${per.nome}`, 99.5, y + 1.5, 8)
    campo(`Perícia - ${per.nome}`, 111, y, 19, 11, { tam: 8, centro: true })
    linha(111, y + 0.5, 130, y + 0.5, 0.5)
    const abrev = ATRIBUTOS.find((a) => a.id === per.atributo)!.abrev
    texto(per.nome, 134, y + 2.5, 7)
    texto(`(${abrev[0]}${abrev.slice(1).toLowerCase()})`, 134 + serifa.widthOfTextAtSize(per.nome, 7) + 2, y + 2.5, 6, SUAVE)
  })

  // sabedoria passiva e proficiências
  forma(arredondado(178, 25, 8), 27, 180, 25)
  circulo(41, 192.5, 14.5)
  campo('Sabedoria Passiva', 27, 180, 29, 25, { tam: 11, centro: true })
  rotulo('SABEDORIA PASSIVA', 128, 195, 6)
  rotulo('(PERCEPÇÃO)', 128, 186, 6)
  caixaDeTexto('Outras Proficiências & Idiomas', 'OUTRAS PROFICIÊNCIAS & IDIOMAS', 27, 25, 178, 146)

  // coluna do meio: CA, iniciativa, deslocamento
  forma('M 0 0 H 49 V 33 Q 49 48 24.5 54 Q 0 48 0 33 Z', 225, 605, 54)
  rotulo('CLASSE DE', 249.5, 650, 4.8)
  rotulo('ARMADURA', 249.5, 645, 4.8)
  campo('Classe de Armadura', 229, 612, 36, 30, { tam: 15, centro: true })
  mostrador('Iniciativa', 'INICIATIVA', 279, 608, 51, 51, { tam: 15 })
  mostrador('Deslocamento', 'DESLOCAMENTO', 337, 608, 51, 51, { tam: 12 })

  // pontos de vida
  caixa(223, 539, 165, 60, 'PONTOS DE VIDA ATUAL')
  texto('PONTOS DE VIDA MÁXIMO', 230, 587.5, 6.2, SUAVE)
  campo('Pontos de Vida Máximo', 315, 583, 66, 10, { tam: 8 })
  linha(315, 583, 381, 583, 0.5)
  campo('Pontos de Vida Atual', 231, 550, 149, 32, { tam: 22, centro: true })
  caixa(223, 486, 165, 49, 'PONTOS DE VIDA TEMPORÁRIOS')
  campo('Pontos de Vida Temporário', 231, 498, 149, 33, { tam: 18, centro: true })

  // dados de vida e testes contra a morte
  caixa(223, 427, 83, 49, 'DADOS DE VIDA')
  texto('Total', 228, 465, 6.2, SUAVE)
  campo('Dados de Vida Total', 247, 463, 48, 9, { tam: 8 })
  linha(247, 463, 295, 463, 0.5)
  campo('Dados de Vida', 232, 440, 63, 20, { tam: 13, centro: true })
  caixa(311, 427, 77, 49, 'TESTE CONTRA MORTE')
  ;(['Sucesso', 'Falha'] as const).forEach((tipo, r) => {
    const y = 460 - r * 15
    texto(tipo === 'Sucesso' ? 'SUCESSOS' : 'FALHAS', 316, y + 2.5, 5.2)
    linha(351, y + 5.5, 377, y + 5.5, 0.9)
    for (let i = 1; i <= 3; i++) bolinha(`Teste Contra a Morte - ${tipo} ${i}`, 340 + i * 13 - 5, y + 1, 9)
  })

  // ataques e magias
  caixa(216, 214, 180, 198, 'ATAQUES & MAGIAS')
  texto('NOME', 224, 400, 5.5, SUAVE)
  texto('BÔNUS', 292, 400, 5.5, SUAVE)
  texto('DANO/TIPO', 328, 400, 5.5, SUAVE)
  ;[385, 365, 344].forEach((y, i) => {
    for (const [x, w] of [
      [224, 62],
      [292, 30],
      [328, 61],
    ] as const)
      pagina.drawSvgPath(arredondado(w, 13, 3), { x, y: y + 13, color: CINZA_CLARO })
    campo(`Arma ${i + 1}`, 224, y, 62, 13, { tam: 7.5 })
    campo(`Bônus de Ataque ${i + 1}`, 292, y, 30, 13, { tam: 8, centro: true })
    campo(`Dano / Tipo ${i + 1}`, 328, y, 61, 13, { tam: 7 })
  })
  campo('Ataques & Magias', 223, 225, 166, 113, { multi: true })

  // equipamento e moedas
  caixa(216, 25, 180, 178, 'EQUIPAMENTO')
  ;[
    ['Peças de Cobre', 'PC'],
    ['Peças de Prata', 'PP'],
    ['Peças de Electrum', 'PE'],
    ['Peças de Ouro', 'PO'],
    ['Peças de Platina', 'PL'],
  ].forEach(([nome, sigla], i) => {
    const y = 176 - i * 26
    forma(chanfrado(42, 24, 6), 222, y - 3.5, 24)
    texto(sigla!, 226, y + 6.5, 6.5, SUAVE)
    campo(nome!, 236, y, 26, 17, { tam: 9, centro: true })
  })
  campo('Equipamento', 268, 36, 123, 168, { multi: true })

  // personalidade
  placa(405, 424, 180, 242, 9)
  ;(
    [
      ['Traços de Personalidade', 'TRAÇOS DE PERSONALIDADE', 602, 56],
      ['Ideais', 'IDEAIS', 548, 44],
      ['Vínculos', 'VÍNCULOS', 492, 44],
      ['Fraquezas', 'FRAQUEZAS', 436, 44],
    ] as const
  ).forEach(([nome, tit, y, h]) => {
    caixa(411, y - 9, 169, h + 10, tit)
    campo(nome, 414, y, 163, h, { multi: true })
  })
  caixaDeTexto('Características e Traços', 'CARACTERÍSTICAS E TRAÇOS', 405, 25, 180, 392)

  // ======================= Página 2 =======================
  novaPagina()
  cabecalho('Nome do Personagem 2', 'NOME DO PERSONAGEM', 200)
  painelDeDados([
    ['Idade', 'IDADE', 271, 726, 101],
    ['Altura', 'ALTURA', 378, 726, 90],
    ['Peso', 'PESO', 477, 726, 93],
    ['Olhos', 'OLHOS', 271, 700, 101],
    ['Pele', 'PELE', 378, 700, 90],
    ['Cabelo', 'CABELO', 477, 700, 93],
  ])
  caixaDeTexto('Aparência do Personagem', 'APARÊNCIA DO PERSONAGEM', 29, 428, 176, 238)
  caixaDeTexto('Aliados & Organizações', 'ALIADOS & ORGANIZAÇÕES', 216, 428, 367, 238)
  caixaDeTexto('História do Personagem', 'HISTÓRIA DO PERSONAGEM', 29, 25, 176, 389)
  caixaDeTexto('Características & Traços Adicionais', 'CARACTERÍSTICAS & TRAÇOS ADICIONAIS', 216, 205, 367, 219)
  caixaDeTexto('Tesouro', 'TESOURO', 216, 25, 367, 169)

  // ======================= Página 3 =======================
  novaPagina()
  cabecalho('Nome e Classe Conjuradora', 'NOME E CLASSE CONJURADORA', 200)
  placa(262, 684, 316, 62, 10)
  forma(arredondado(308, 54, 8), 266, 688, 54, { cor: CINZA_CLARO, borda: 1.6 })
  ;(
    [
      ['Habilidade de Conjuração', 'HABILIDADE DE', 'CONJURAÇÃO', 283, 9],
      ['CD da Magia', 'CD DA', 'MAGIA', 384, 15],
      ['Bônus de Ataque de Magia', 'BÔNUS DE ATAQUE', 'DE MAGIA', 487, 15],
    ] as const
  ).forEach(([nome, l1, l2, x, tam]) => {
    forma(arredondado(65, 31, 9), x, 708, 31)
    campo(nome, x + 2, 710, 61, 27, { tam, centro: true })
    rotulo(l1, x + 32.5, 699, 5.4)
    rotulo(l2, x + 32.5, 692.5, 5.4)
  })
  // três colunas de magias
  for (const [x, w] of [
    [22, 186],
    [211, 186],
    [400, 190],
  ] as const)
    forma(arredondado(w, 650, 9), x, 22, 650, { contorno: rgb(0.72, 0.72, 0.74), borda: 0.9 })

  const insignia = (n: number, x: number, y: number, h = 26) => {
    forma(chanfrado(20, h, 6), x, y, h, { cor: CINZA })
    rotulo(String(n), x + 10, y + h / 2 - 3.5, 12)
  }
  // truques
  insignia(0, 30, 626)
  forma(arredondado(150, 26, 7), 52, 626, 26)
  rotulo('PRECES E TRUQUES', 127, 636.5, 6.8)
  for (let k = 1; k <= 8; k++) {
    const y = 605 - (k - 1) * 14
    campo(`Preces e Truques ${k}`, 30, y, 174, 13, { tam: 9 })
    linha(30, y, 204, y, 0.6)
  }
  // 1º ao 9º nível
  const cabecas: [number, number, number][] = [
    [1, 31, 457],
    [2, 31, 228],
    [3, 220, 624],
    [4, 220, 399],
    [5, 220, 172],
    [6, 407, 624],
    [7, 407, 455],
    [8, 407, 285],
    [9, 407, 144],
  ]
  for (const [nivel, x, y] of cabecas) {
    insignia(nivel, x, y - 2)
    forma(arredondado(144, 26, 7), x + 20, y - 2, 26)
    linha(x + 62, y - 2, x + 62, y + 24, 0.8)
    texto('ESPAÇOS TOTAIS', x + 20, y + 26.5, 4.6, SUAVE)
    texto('ESPAÇOS GASTOS', x + 72, y + 26.5, 4.6, SUAVE)
    campo(`Espaços Totais ${nivel}`, x + 21, y, 39, 22, { tam: 12, centro: true })
    campo(`Espaços Gastos ${nivel}`, x + 71, y, 93, 22, { tam: 12, centro: true })
    const xn = nivel <= 2 ? 40 : nivel <= 5 ? 229 : 416
    const topo = { 1: 419, 2: 207, 3: 603, 4: 378, 5: 151, 6: 603, 7: 433, 8: 264, 9: 123 }[nivel]!
    for (let k = 1; k <= LINHAS_DE_MAGIA[nivel - 1]!; k++) {
      const yl = topo - (k - 1) * 14.1
      bolinha(`Check Box Nome da Magia ${nivel}.${k}`, xn - 9.5, yl + 2.5, 7)
      campo(`Nome da Magia ${nivel}.${k}`, xn, yl, 164, 13, { tam: 9 })
      linha(xn - 0.5, yl, xn + 164, yl, 0.6)
    }
  }

  return doc.save()
}
