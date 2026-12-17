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

export type NomeDoTema = 'tomo' | 'pergaminho' | 'grimorio' | 'moderno'
type Cor = [number, number, number]
interface Tema {
  pagina: Cor | null
  caixa: Cor
  borda: Cor
  tinta: Cor
  suave: Cor
  acento: Cor
  sobreAcento: Cor
  raio: number
  duplo: boolean
  secao: 'filete' | 'faixa' | 'bloco'
  atributoCheio: boolean
  moldura: boolean
  fonte: 'Helvetica' | 'TimesRoman'
}
const TEMAS: Record<NomeDoTema, Tema> = {
  tomo: {
    pagina: null,
    caixa: [0.972, 0.968, 0.96],
    borda: [0.62, 0.62, 0.64],
    tinta: [0.1, 0.1, 0.12],
    suave: [0.43, 0.43, 0.47],
    acento: [0.69, 0.36, 0.14],
    sobreAcento: [1, 1, 1],
    raio: 0,
    duplo: false,
    secao: 'filete',
    atributoCheio: false,
    moldura: false,
    fonte: 'Helvetica',
  },
  pergaminho: {
    pagina: [0.957, 0.925, 0.842],
    caixa: [0.985, 0.962, 0.9],
    borda: [0.36, 0.2, 0.1],
    tinta: [0.17, 0.1, 0.05],
    suave: [0.4, 0.28, 0.18],
    acento: [0.5, 0.1, 0.1],
    sobreAcento: [0.98, 0.94, 0.84],
    raio: 3,
    duplo: true,
    secao: 'faixa',
    atributoCheio: false,
    moldura: true,
    fonte: 'TimesRoman',
  },
  grimorio: {
    pagina: [0.075, 0.07, 0.085],
    caixa: [0.13, 0.12, 0.14],
    borda: [0.55, 0.33, 0.19],
    tinta: [0.93, 0.91, 0.87],
    suave: [0.62, 0.6, 0.6],
    acento: [0.88, 0.52, 0.27],
    sobreAcento: [0.1, 0.07, 0.05],
    raio: 5,
    duplo: false,
    secao: 'bloco',
    atributoCheio: false,
    moldura: true,
    fonte: 'TimesRoman',
  },
  moderno: {
    pagina: null,
    caixa: [0.95, 0.95, 0.94],
    borda: [0.95, 0.95, 0.94],
    tinta: [0.08, 0.08, 0.09],
    suave: [0.45, 0.45, 0.48],
    acento: [0.86, 0.36, 0.1],
    sobreAcento: [1, 1, 1],
    raio: 6,
    duplo: false,
    secao: 'bloco',
    atributoCheio: true,
    moldura: false,
    fonte: 'Helvetica',
  },
}

export async function criarFichaPropria(nomeDoTema: NomeDoTema = 'tomo'): Promise<Uint8Array> {
  const { PDFDict, PDFDocument, PDFName, StandardFonts, TextAlignment, rgb } = await import('pdf-lib')
  const T = TEMAS[nomeDoTema]
  const cor = (c: Cor) => rgb(c[0], c[1], c[2])
  const doc = await PDFDocument.create()
  doc.setTitle('Ficha de personagem - Tomo')
  doc.setCreator('Tomo')
  const form = doc.getForm()
  const serifa = T.fonte === 'TimesRoman'
  const fonte = await doc.embedFont(serifa ? StandardFonts.TimesRoman : StandardFonts.Helvetica)
  const negrito = await doc.embedFont(serifa ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold)

  const TINTA = cor(T.tinta)
  const SUAVE = cor(T.suave)
  const ACENTO = cor(T.acento)
  const LINHA = cor(T.borda)
  const FUNDO = cor(T.caixa)
  const SOBRE = cor(T.sobreAcento)

  let pagina!: PDFPage
  const novaPagina = () => {
    pagina = doc.addPage([LARGURA, ALTURA])
    if (T.pagina) pagina.drawRectangle({ x: 0, y: 0, width: LARGURA, height: ALTURA, color: cor(T.pagina) })
    if (T.moldura) {
      pagina.drawRectangle({ x: 12, y: 12, width: LARGURA - 24, height: ALTURA - 24, borderColor: ACENTO, borderWidth: 1.4 })
      pagina.drawRectangle({ x: 16, y: 16, width: LARGURA - 32, height: ALTURA - 32, borderColor: LINHA, borderWidth: 0.5 })
      for (const [cx, cy] of [
        [12, 12],
        [LARGURA - 12, 12],
        [12, ALTURA - 12],
        [LARGURA - 12, ALTURA - 12],
      ] as const)
        pagina.drawCircle({ x: cx, y: cy, size: 3.2, color: ACENTO })
    }
    return pagina
  }

  const texto = (s: string, x: number, y: number, tam: number, opts: { negrito?: boolean; cor?: typeof TINTA; centro?: number } = {}) => {
    const f: PDFFont = opts.negrito ? negrito : fonte
    const dx = opts.centro ? (opts.centro - f.widthOfTextAtSize(s, tam)) / 2 : 0
    pagina.drawText(s, { x: x + dx, y, size: tam, font: f, color: opts.cor ?? SUAVE })
  }
  const caminhoArredondado = (w: number, h: number, r: number) =>
    `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`
  const moldura = (x: number, y: number, w: number, h: number, cheia?: boolean) => {
    const semBorda = nomeDoTema === 'moderno'
    const preenchimento = cheia ? ACENTO : FUNDO
    if (T.raio > 0)
      pagina.drawSvgPath(caminhoArredondado(w, h, T.raio), {
        x,
        y: y + h,
        color: preenchimento,
        borderColor: semBorda ? undefined : LINHA,
        borderWidth: semBorda ? 0 : 0.7,
      })
    else pagina.drawRectangle({ x, y, width: w, height: h, color: preenchimento, borderColor: LINHA, borderWidth: 0.6 })
    if (T.duplo && !cheia) pagina.drawRectangle({ x: x + 1.8, y: y + 1.8, width: w - 3.6, height: h - 3.6, borderColor: LINHA, borderWidth: 0.25 })
  }

  /** Título de seção; devolve o topo livre logo abaixo. */
  const secao = (titulo: string, x: number, topo: number, w: number) => {
    if (T.secao === 'faixa') {
      pagina.drawRectangle({ x, y: topo - 10, width: w, height: 10, color: ACENTO })
      texto(titulo, x + 4, topo - 7.4, 6.5, { negrito: true, cor: SOBRE })
    } else if (T.secao === 'bloco') {
      pagina.drawRectangle({ x, y: topo - 8.5, width: 5, height: 5, color: ACENTO })
      texto(titulo, x + 9, topo - 8, 7.5, { negrito: true, cor: TINTA })
    } else {
      texto(titulo, x, topo - 7, 6.5, { negrito: true, cor: ACENTO })
      pagina.drawLine({ start: { x, y: topo - 9.5 }, end: { x: x + w, y: topo - 9.5 }, thickness: 0.8, color: ACENTO })
    }
    return topo - 12
  }

  interface OpcoesCampo {
    multi?: boolean
    /** 0 = a letra se ajusta ao campo. */
    tam?: number
    centro?: boolean
    negrito?: boolean
    cor?: ReturnType<typeof rgb>
  }
  /** A biblioteca põe fundo branco e borda preta em todo campo: tira, para o campo aparecer sobre a cor da caixa. */
  const semFundo = (widgets: ReturnType<ReturnType<PDFForm['createTextField']>['acroField']['getWidgets']>) => {
    for (const w of widgets) {
      const mk = w.dict.lookupMaybe(PDFName.of('MK'), PDFDict)
      mk?.delete(PDFName.of('BG'))
      mk?.delete(PDFName.of('BC'))
    }
  }
  const campo = (nome: string, x: number, y: number, w: number, h: number, o: OpcoesCampo = {}) => {
    const c: ReturnType<PDFForm['createTextField']> = form.createTextField(nome)
    if (o.multi) c.enableMultiline()
    c.setAlignment(o.centro ? TextAlignment.Center : TextAlignment.Left)
    c.addToPage(pagina, { x, y, width: w, height: h, font: o.negrito ? negrito : fonte, textColor: o.cor ?? TINTA, borderWidth: 0 })
    c.setFontSize(o.tam ?? 9)
    semFundo(c.acroField.getWidgets())
  }
  const caixaDeMarcar = (nome: string, x: number, y: number, tam = 8) => {
    const c = form.createCheckBox(nome)
    c.addToPage(pagina, {
      x,
      y,
      width: tam,
      height: tam,
      borderColor: LINHA,
      borderWidth: 0.7,
      backgroundColor: nomeDoTema === 'grimorio' ? FUNDO : rgb(1, 1, 1),
      textColor: nomeDoTema === 'grimorio' ? ACENTO : TINTA,
    })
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
    const cheio = T.atributoCheio
    moldura(c1.x, y, c1.w, 38, cheio)
    const sobre = cheio ? SOBRE : undefined
    texto(a.nome.toUpperCase(), c1.x + 5, y + 29, 6.5, { negrito: true, cor: sobre ?? ACENTO })
    campo(`Modificador de ${a.nome}`, c1.x + 4, y + 9, 80, 19, { tam: 15, centro: true, negrito: true, cor: sobre })
    texto('MODIFICADOR', c1.x + 4, y + 3, 4.5, { centro: 80, cor: sobre })
    if (cheio) pagina.drawSvgPath(caminhoArredondado(46, 17, 8), { x: c1.x + 98, y: y + 28, color: rgb(1, 1, 1) })
    campo(a.nome, c1.x + 98, y + 11, 46, 16, { tam: 10, centro: true, cor: cheio ? TINTA : undefined })
    texto('VALOR', c1.x + 98, y + 3, 4.5, { centro: 46, cor: sobre })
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
