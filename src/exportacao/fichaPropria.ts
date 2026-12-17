/**
 * Ficha editável própria do Tomo (A4, 3 páginas: principal, história, magias). É desenhada aqui, então não depende de
 * nenhum arquivo: os campos têm os mesmos nomes do modelo A-d.pdf, e `camposDoPdf` serve aos dois.
 */
import type { PDFFont, PDFForm, PDFPage } from 'pdf-lib'
import { ATRIBUTOS, PERICIAS } from '../regras/dnd5e/dados/atributos'

const LARGURA = 595
const ALTURA = 842
const MARGEM = 28
const TOPO = ALTURA - MARGEM
const COLUNA = [
  { x: MARGEM, w: 150 },
  { x: 185, w: 190 },
  { x: 382, w: 185 },
]

const LINHAS_DE_MAGIA = [12, 13, 13, 13, 9, 9, 9, 7, 7]
const ABREVIATURA = Object.fromEntries(ATRIBUTOS.map((a) => [a.id, a.abrev[0] + a.abrev.slice(1).toLowerCase()]))

export async function criarFichaPropria(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, TextAlignment, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle('Ficha de personagem - Tomo')
  doc.setCreator('Tomo')
  const form = doc.getForm()
  const fonte = await doc.embedFont(StandardFonts.Helvetica)
  const negrito = await doc.embedFont(StandardFonts.HelveticaBold)

  const TINTA = rgb(0.1, 0.1, 0.12)
  const SUAVE = rgb(0.43, 0.43, 0.47)
  const ACENTO = rgb(0.69, 0.36, 0.14)
  const LINHA = rgb(0.62, 0.62, 0.64)
  const FUNDO = rgb(0.972, 0.968, 0.96)

  let pagina!: PDFPage
  const novaPagina = () => (pagina = doc.addPage([LARGURA, ALTURA]))

  const texto = (s: string, x: number, y: number, tam: number, opts: { negrito?: boolean; cor?: typeof TINTA; centro?: number } = {}) => {
    const f: PDFFont = opts.negrito ? negrito : fonte
    const dx = opts.centro ? (opts.centro - f.widthOfTextAtSize(s, tam)) / 2 : 0
    pagina.drawText(s, { x: x + dx, y, size: tam, font: f, color: opts.cor ?? SUAVE })
  }
  const moldura = (x: number, y: number, w: number, h: number) =>
    pagina.drawRectangle({ x, y, width: w, height: h, color: FUNDO, borderColor: LINHA, borderWidth: 0.6 })

  /** Título de seção com filete; devolve o topo livre logo abaixo. */
  const secao = (titulo: string, x: number, topo: number, w: number) => {
    texto(titulo, x, topo - 7, 6.5, { negrito: true, cor: ACENTO })
    pagina.drawLine({ start: { x, y: topo - 9.5 }, end: { x: x + w, y: topo - 9.5 }, thickness: 0.8, color: ACENTO })
    return topo - 12
  }

  interface OpcoesCampo {
    multi?: boolean
    /** 0 = a letra se ajusta ao campo. */
    tam?: number
    centro?: boolean
    negrito?: boolean
  }
  const campo = (nome: string, x: number, y: number, w: number, h: number, o: OpcoesCampo = {}) => {
    const c: ReturnType<PDFForm['createTextField']> = form.createTextField(nome)
    if (o.multi) c.enableMultiline()
    c.setAlignment(o.centro ? TextAlignment.Center : TextAlignment.Left)
    c.addToPage(pagina, { x, y, width: w, height: h, font: o.negrito ? negrito : fonte, textColor: TINTA, borderWidth: 0 })
    c.setFontSize(o.tam ?? 9)
  }
  const caixaDeMarcar = (nome: string, x: number, y: number, tam = 8) => {
    const c = form.createCheckBox(nome)
    c.addToPage(pagina, { x, y, width: tam, height: tam, borderColor: LINHA, borderWidth: 0.7, backgroundColor: rgb(1, 1, 1), textColor: TINTA })
  }

  /** Caixa com um campo de uma linha e o rótulo embaixo. */
  const caixaSimples = (nome: string, rotulo: string, x: number, y: number, w: number, h: number, o: OpcoesCampo = {}) => {
    moldura(x, y, w, h)
    texto(rotulo, x, y + 2.2, 5.5, { centro: w })
    campo(nome, x + 3, y + 8, w - 6, h - 10, { centro: true, ...o })
  }
  /** Caixa de texto grande: rótulo no alto, campo de várias linhas embaixo. */
  const caixaGrande = (nome: string, rotulo: string, x: number, y: number, w: number, h: number) => {
    moldura(x, y, w, h)
    texto(rotulo, x + 3, y + h - 8, 5.5)
    campo(nome, x + 2, y + 2, w - 4, h - 12, { multi: true })
  }

  // ---------------- Página 1 ----------------
  novaPagina()
  moldura(MARGEM, 768, 200, 46)
  texto('NOME DO PERSONAGEM', MARGEM + 4, 771, 5.5)
  campo('Nome do Personagem', MARGEM + 3, 779, 194, 32, { tam: 0, negrito: true })
  const cab: [string, string][][] = [
    [
      ['Classe & Nível', 'CLASSE E NÍVEL'],
      ['Antecedentes', 'ANTECEDENTE'],
      ['Nome do Jogador', 'JOGADOR'],
    ],
    [
      ['Raça', 'RAÇA'],
      ['Tendência', 'TENDÊNCIA'],
      ['Experiência', 'PONTOS DE EXPERIÊNCIA'],
    ],
  ]
  cab.forEach((linha, r) =>
    linha.forEach(([nome, rotulo], i) => caixaSimples(nome, rotulo, 236 + i * 113, r === 0 ? 791 : 768, 105, 23, { tam: 0, centro: false })),
  )

  const c1 = COLUNA[0]!
  caixaSimples('Bônus de Inspiração', 'INSPIRAÇÃO', c1.x, 724, 71, 32, { tam: 12, negrito: true })
  caixaSimples('Bônus de Proficiência', 'PROFICIÊNCIA', c1.x + 79, 724, 71, 32, { tam: 12, negrito: true })

  let topo = 718
  for (const a of ATRIBUTOS) {
    const y = topo - 38
    moldura(c1.x, y, c1.w, 38)
    texto(a.nome.toUpperCase(), c1.x + 5, y + 29, 6.5, { negrito: true, cor: ACENTO })
    campo(`Modificador de ${a.nome}`, c1.x + 4, y + 9, 80, 19, { tam: 15, centro: true, negrito: true })
    texto('MODIFICADOR', c1.x + 4, y + 3, 4.5, { centro: 80 })
    campo(a.nome, c1.x + 98, y + 11, 46, 16, { tam: 10, centro: true })
    texto('VALOR', c1.x + 98, y + 3, 4.5, { centro: 46 })
    topo -= 42
  }

  topo = secao('TESTES DE RESISTÊNCIA', c1.x, topo - 2, c1.w)
  for (const a of ATRIBUTOS) {
    const y = topo - 12
    caixaDeMarcar(`Check Box - Teste de Resistência - ${a.nome}`, c1.x + 1, y + 2)
    campo(`Teste de Resistência - ${a.nome}`, c1.x + 12, y + 2, 26, 9, { tam: 8, centro: true })
    pagina.drawLine({ start: { x: c1.x + 13, y: y + 1 }, end: { x: c1.x + 37, y: y + 1 }, thickness: 0.4, color: LINHA })
    texto(a.nome, c1.x + 42, y + 3, 7.5, { cor: TINTA })
    topo -= 12
  }

  topo = secao('PERÍCIAS', c1.x, topo - 6, c1.w)
  for (const per of PERICIAS) {
    const y = topo - 12
    caixaDeMarcar(`Check Box -Perícia - ${per.nome}`, c1.x + 1, y + 2)
    campo(`Perícia - ${per.nome}`, c1.x + 12, y + 2, 26, 9, { tam: 8, centro: true })
    pagina.drawLine({ start: { x: c1.x + 13, y: y + 1 }, end: { x: c1.x + 37, y: y + 1 }, thickness: 0.4, color: LINHA })
    texto(per.nome, c1.x + 42, y + 3, 7.5, { cor: TINTA })
    texto(ABREVIATURA[per.atributo]!, c1.x + c1.w - 18, y + 3, 5.5)
    topo -= 12
  }
  caixaSimples('Sabedoria Passiva', 'SABEDORIA PASSIVA (PERCEPÇÃO)', c1.x, topo - 32, c1.w, 26, { tam: 11, negrito: true })
  caixaGrande('Outras Proficiências & Idiomas', 'OUTRAS PROFICIÊNCIAS E IDIOMAS', c1.x, MARGEM, c1.w, topo - 32 - 4 - MARGEM)

  const c2 = COLUNA[1]!
  const terco = (c2.w - 16) / 3
  caixaSimples('Classe de Armadura', 'ARMADURA', c2.x, 714, terco, 42, { tam: 16, negrito: true })
  caixaSimples('Iniciativa', 'INICIATIVA', c2.x + terco + 8, 714, terco, 42, { tam: 16, negrito: true })
  caixaSimples('Deslocamento', 'DESLOCAMENTO', c2.x + 2 * (terco + 8), 714, terco, 42, { tam: 12, negrito: true })
  caixaSimples('Pontos de Vida Máximo', 'PONTOS DE VIDA MÁXIMOS', c2.x, 686, c2.w, 22, { tam: 10 })
  caixaSimples('Pontos de Vida Atual', 'PONTOS DE VIDA ATUAIS', c2.x, 638, c2.w, 44, { tam: 20, negrito: true })
  caixaSimples('Pontos de Vida Temporário', 'PONTOS DE VIDA TEMPORÁRIOS', c2.x, 600, c2.w, 34, { tam: 14 })
  caixaSimples('Dados de Vida Total', 'DADOS DE VIDA (TOTAL)', c2.x, 560, 91, 34, { tam: 12 })
  caixaSimples('Dados de Vida', 'DADOS DE VIDA (RESTANTES)', c2.x + 99, 560, 91, 34, { tam: 12 })
  moldura(c2.x, 516, c2.w, 40)
  texto('TESTES CONTRA A MORTE', c2.x, 548, 5.5, { centro: c2.w })
  ;(['Sucesso', 'Falha'] as const).forEach((tipo, r) => {
    const y = 531 - r * 12
    texto(tipo === 'Sucesso' ? 'SUCESSOS' : 'FALHAS', c2.x + 40, y + 1.5, 5.5)
    for (let i = 1; i <= 3; i++) caixaDeMarcar(`Teste Contra a Morte - ${tipo} ${i}`, c2.x + 90 + (i - 1) * 24, y, 8)
  })

  topo = secao('ATAQUES E MAGIAS', c2.x, 510, c2.w)
  texto('ARMA', c2.x + 2, topo - 6, 5.5)
  texto('BÔNUS', c2.x + 98, topo - 6, 5.5)
  texto('DANO / TIPO', c2.x + 134, topo - 6, 5.5)
  topo -= 8
  for (let i = 1; i <= 3; i++) {
    const y = topo - 16
    campo(`Arma ${i}`, c2.x, y + 1.5, 94, 12.5, { tam: 8 })
    campo(`Bônus de Ataque ${i}`, c2.x + 96, y + 1.5, 34, 12.5, { tam: 8, centro: true })
    campo(`Dano / Tipo ${i}`, c2.x + 132, y + 1.5, 58, 12.5, { tam: 7 })
    pagina.drawLine({ start: { x: c2.x, y }, end: { x: c2.x + c2.w, y }, thickness: 0.4, color: LINHA })
    topo -= 16
  }
  caixaGrande('Ataques & Magias', 'OUTROS ATAQUES E MAGIAS', c2.x, topo - 4 - 82, c2.w, 82)
  topo = secao('EQUIPAMENTO', c2.x, topo - 4 - 82 - 6, c2.w)
  const moedas: [string, string][] = [
    ['Peças de Cobre', 'PC'],
    ['Peças de Prata', 'PP'],
    ['Peças de Electrum', 'PE'],
    ['Peças de Ouro', 'PO'],
    ['Peças de Platina', 'PL'],
  ]
  moedas.forEach(([nome, sigla], i) => caixaSimples(nome, sigla, c2.x, topo - 4 - 42 - i * 46, 34, 42, { tam: 9 }))
  caixaGrande('Equipamento', 'EQUIPAMENTO E ITENS', c2.x + 39, MARGEM, c2.w - 39, topo - 4 - MARGEM)

  const c3 = COLUNA[2]!
  const personalidade: [string, string, number][] = [
    ['Traços de Personalidade', 'TRAÇOS DE PERSONALIDADE', 70],
    ['Ideais', 'IDEAIS', 50],
    ['Vínculos', 'VÍNCULOS', 50],
    ['Fraquezas', 'FRAQUEZAS', 50],
  ]
  topo = TOPO - 58
  for (const [nome, rotulo, h] of personalidade) {
    caixaGrande(nome, rotulo, c3.x, topo - h, c3.w, h)
    topo -= h + 4
  }
  caixaGrande('Características e Traços', 'CARACTERÍSTICAS E TRAÇOS', c3.x, MARGEM, c3.w, topo - MARGEM)

  // ---------------- Página 2 ----------------
  novaPagina()
  moldura(MARGEM, 768, 200, 46)
  texto('NOME DO PERSONAGEM', MARGEM + 4, 771, 5.5)
  campo('Nome do Personagem 2', MARGEM + 3, 779, 194, 32, { tam: 0, negrito: true })
  const fisicos = ['Idade', 'Altura', 'Peso', 'Olhos', 'Pele', 'Cabelo']
  const larguraFisico = (539 - 5 * 6) / 6
  fisicos.forEach((nome, i) => caixaSimples(nome, nome.toUpperCase(), MARGEM + i * (larguraFisico + 6), 730, larguraFisico, 28, { tam: 9 }))
  caixaGrande('Aparência do Personagem', 'APARÊNCIA', MARGEM, 518, 180, 204)
  caixaGrande('História do Personagem', 'HISTÓRIA DO PERSONAGEM', MARGEM, MARGEM, 180, 486)
  caixaGrande('Características & Traços Adicionais', 'CARACTERÍSTICAS E TRAÇOS ADICIONAIS', 216, 380, 351, 342)
  caixaGrande('Tesouro', 'TESOURO', 216, MARGEM, 351, 348)

  // ---------------- Página 3 ----------------
  novaPagina()
  moldura(MARGEM, 768, 176, 46)
  texto('CLASSE CONJURADORA', MARGEM + 4, 771, 5.5)
  campo('Nome e Classe Conjuradora', MARGEM + 3, 779, 170, 32, { tam: 0, negrito: true })
  caixaSimples('Habilidade de Conjuração', 'HABILIDADE DE CONJURAÇÃO', 212, 768, 130, 46, { tam: 11 })
  caixaSimples('CD da Magia', 'CD DE RESISTÊNCIA', 350, 768, 100, 46, { tam: 14, negrito: true })
  caixaSimples('Bônus de Ataque de Magia', 'BÔNUS DE ATAQUE', 458, 768, 109, 46, { tam: 14, negrito: true })

  const larguraColuna = (539 - 2 * 13) / 3
  const colunasDeMagia: number[][] = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8, 9],
  ]
  colunasDeMagia.forEach((niveis, c) => {
    const x = MARGEM + c * (larguraColuna + 13)
    let y = 756
    for (const nivel of niveis) {
      const linhas = nivel === 0 ? 8 : LINHAS_DE_MAGIA[nivel - 1]!
      if (nivel === 0) {
        topo = secao('TRUQUES', x, y, larguraColuna)
      } else {
        texto(`${nivel}º NÍVEL`, x, y - 8, 7.5, { negrito: true, cor: ACENTO })
        pagina.drawLine({ start: { x, y: y - 11 }, end: { x: x + larguraColuna, y: y - 11 }, thickness: 0.8, color: ACENTO })
        texto('TOTAL / GASTOS', x + larguraColuna - 104, y - 8, 4.5)
        moldura(x + larguraColuna - 56, y - 10, 22, 11)
        moldura(x + larguraColuna - 28, y - 10, 22, 11)
        campo(`Espaços Totais ${nivel}`, x + larguraColuna - 55, y - 9, 20, 9, { tam: 7, centro: true })
        texto('/', x + larguraColuna - 33, y - 8, 7)
        campo(`Espaços Gastos ${nivel}`, x + larguraColuna - 27, y - 9, 20, 9, { tam: 7, centro: true })
        topo = y - 14
      }
      for (let k = 1; k <= linhas; k++) {
        const yl = topo - 14
        if (nivel > 0) caixaDeMarcar(`Check Box Nome da Magia ${nivel}.${k}`, x, yl + 3, 7)
        const inicio = nivel > 0 ? 11 : 0
        campo(nivel === 0 ? `Preces e Truques ${k}` : `Nome da Magia ${nivel}.${k}`, x + inicio, yl + 2, larguraColuna - inicio, 11, { tam: 9 })
        pagina.drawLine({ start: { x: x + inicio, y: yl + 1 }, end: { x: x + larguraColuna, y: yl + 1 }, thickness: 0.4, color: LINHA })
        topo -= 14
      }
      y = topo - 10
    }
  })

  return doc.save()
}
