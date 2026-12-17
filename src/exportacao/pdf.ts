/**
 * Preenche o PDF editável de D&D com os campos da ficha. O modelo (PDF) nunca vai para o repositório:
 * cada aparelho guarda o dele, escolhido uma vez pela pessoa (IndexedDB).
 */
import type { PDFDocument, PDFForm, PDFTextField } from 'pdf-lib'
import type { Personagem } from '../regras/dnd5e/tipos'
import { camposDoPdf } from './camposDoPdf'
import type { NomeDoTema } from './fichaPropria'
import { cortarParaCaber, paraWinAnsi, tamanhoQueCabe } from './caber'

const BANCO = 'tomo-modelo-pdf'
const LOJA = 'modelos'
const CHAVE = 'ficha-dnd'

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(BANCO, 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA)
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  })
}

export async function modeloGuardado(): Promise<Uint8Array | null> {
  try {
    const db = await abrir()
    return await new Promise((resolve) => {
      const pedido = db.transaction(LOJA).objectStore(LOJA).get(CHAVE)
      pedido.onsuccess = () => resolve(pedido.result instanceof Uint8Array ? pedido.result : null)
      pedido.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

export async function guardarModelo(bytes: Uint8Array): Promise<void> {
  const db = await abrir()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOJA, 'readwrite')
    tx.objectStore(LOJA).put(bytes, CHAVE)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function esquecerModelo(): Promise<void> {
  const db = await abrir()
  await new Promise<void>((resolve) => {
    const tx = db.transaction(LOJA, 'readwrite')
    tx.objectStore(LOJA).delete(CHAVE)
    tx.oncomplete = () => resolve()
  })
}

/** O PDF tem o campo que só a ficha esperada tem? */
export async function modeloServe(bytes: Uint8Array): Promise<boolean> {
  try {
    const { PDFDocument } = await import('pdf-lib')
    return !!(await PDFDocument.load(bytes)).getForm().getFieldMaybe('Nome do Personagem')
  } catch {
    return false
  }
}

export class ModeloDiferente extends Error {
  constructor() {
    super('O PDF escolhido não é o modelo de ficha esperado.')
  }
}

/**
 * Os campos de personalidade e o de características do modelo ficam um pouco fora das molduras desenhadas (o de Fraquezas
 * vem com o retângulo invertido e some). Repõe cada um dentro da sua moldura.
 */
const CAIXAS_DA_PERSONALIDADE: Record<string, [number, number, number, number]> = {
  'Traços de Personalidade': [419, 598, 154, 60],
  Ideais: [419, 542, 154, 42],
  Vínculos: [419, 486, 154, 42],
  Fraquezas: [419, 433, 154, 40],
  'Características e Traços': [414, 46, 162, 358],
  'História do Personagem': [37, 42, 158, 360],
  'Características & Traços Adicionais': [229, 218, 344, 192],
}

function ajustarCaixas(form: PDFForm) {
  for (const [nome, [x, y, width, height]] of Object.entries(CAIXAS_DA_PERSONALIDADE)) {
    try {
      form.getTextField(nome).acroField.getWidgets()[0]?.setRectangle({ x, y, width, height })
    } catch {
      /* o modelo não tem esse campo */
    }
  }
}

/** A caixa "Aparência do Personagem" do modelo é um botão de imagem: o texto vai escrito sobre a página, dentro dela. */
async function escreverAparencia(doc: PDFDocument, form: PDFForm, texto: string) {
  const { StandardFonts, rgb } = await import('pdf-lib')
  let caixa
  try {
    caixa = form.getButton('Aparência do Personagem').acroField.getWidgets()[0]?.getRectangle()
  } catch {
    return
  }
  const pagina = doc.getPages()[1]
  if (!caixa || !pagina) return
  const fonte = await doc.embedFont(StandardFonts.Helvetica)
  const largura = caixa.width - 18
  const altura = caixa.height - 28
  const quebrar = (tamanho: number) =>
    texto.split('\n').flatMap((linha) => {
      const saida: string[] = []
      let atual = ''
      for (const palavra of linha.split(' ')) {
        const tenta = atual ? `${atual} ${palavra}` : palavra
        if (atual && fonte.widthOfTextAtSize(tenta, tamanho) > largura) {
          saida.push(atual)
          atual = palavra
        } else atual = tenta
      }
      saida.push(atual)
      return saida
    })
  let tamanho = 9
  let linhas = quebrar(tamanho)
  while (tamanho > 5 && linhas.length * tamanho * 1.25 > altura) linhas = quebrar((tamanho -= 0.5))
  linhas.forEach((linha, i) =>
    pagina.drawText(linha, {
      x: caixa.x + 9,
      y: caixa.y + caixa.height - 18 - tamanho - i * tamanho * 1.25,
      size: tamanho,
      font: fonte,
      color: rgb(0, 0, 0),
    }),
  )
}

/**
 * Alguns campos do modelo vêm com o retângulo invertido (altura ou largura negativa): a letra automática sai enorme.
 * Repõe o retângulo certo, do mesmo lugar.
 */
function endireitarRetangulos(form: PDFForm) {
  for (const campo of form.getFields()) {
    for (const w of campo.acroField.getWidgets()) {
      const { x, y, width, height } = w.getRectangle()
      if (width < 0 || height < 0)
        w.setRectangle({ x: x + Math.min(width, 0), y: y + Math.min(height, 0), width: Math.abs(width), height: Math.abs(height) })
    }
  }
}

/** Os campos de nome de magia do modelo (uma linha de 13 pt): todos com a mesma letra, e só encolhe o nome que não cabe. */
const TAMANHO_DA_MAGIA = 9
const ehNomeDeMagia = (nome: string) => /^(Nome da Magia \d\.\d+|Preces e Truques \d+)$/.test(nome)

/**
 * Páginas 1 e 2 têm caixas que enchem: o que não cabe com letra legível continua numa caixa grande da página seguinte,
 * em vez de sair miúdo demais ou cortado.
 */
const CONTINUACOES: { de: string; para: string; titulo: string; antes: boolean }[] = [
  { de: 'Características e Traços', para: 'Características & Traços Adicionais', titulo: 'Características e Traços (continuação):', antes: true },
  { de: 'Equipamento', para: 'Tesouro', titulo: 'Equipamento (continuação):', antes: true },
]

/** Na ficha própria: a letra do campo de uma linha encolhe até o valor caber na largura (a letra declarada é o máximo). */
function tamanhoDeUmaLinha(campo: PDFTextField, valor: string, caixa: { width: number; height: number }, medir: (t: string, n: number) => number) {
  const declarado = Number(/([\d.]+)\s+Tf/.exec(campo.acroField.getDefaultAppearance() ?? '')?.[1])
  let tam = declarado || Math.min(caixa.height * 0.7, 18)
  while (tam > 5 && medir(valor, tam) * 1.06 > caixa.width - 6) tam -= 0.5
  return tam
}

/** Preenche a ficha própria do Tomo (desenhada em código, sem arquivo) e devolve o PDF pronto. */
export async function preencherFichaPropria(p: Personagem, tema?: NomeDoTema): Promise<Uint8Array> {
  const { criarFichaPropria } = await import('./fichaPropria')
  return preencherModelo(await criarFichaPropria(tema), p, true)
}

/**
 * Preenche o modelo e devolve o PDF pronto. Campo que o modelo não tem é ignorado. Na ficha própria (`propria`) as caixas
 * já nascem no lugar certo e a Aparência é um campo de texto de verdade.
 */
export async function preencherModelo(modelo: Uint8Array, p: Personagem, propria = false): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const doc = await PDFDocument.load(modelo)
  const form = doc.getForm()
  const fonte = await doc.embedFont(StandardFonts.Helvetica)
  const suportados = new Set(fonte.getCharacterSet())
  const medir = (texto: string, tamanho: number) => fonte.widthOfTextAtSize(texto, tamanho)
  // Outro PDF editável (de outra edição ou de outro autor) tem outros nomes de campo e sairia em branco.
  if (!form.getFieldMaybe('Nome do Personagem')) throw new ModeloDiferente()
  const { texto: bruto, marcadas, aparencia: aparenciaBruta } = camposDoPdf(p)
  const texto = Object.fromEntries(Object.entries(bruto).map(([nome, valor]) => [nome, paraWinAnsi(valor, suportados)]))
  const aparencia = paraWinAnsi(aparenciaBruta, suportados)
  if (propria) texto['Aparência do Personagem'] = aparencia
  else {
    endireitarRetangulos(form)
    ajustarCaixas(form)
  }
  const caixaDe = (nome: string) => {
    try {
      return form.getTextField(nome).acroField.getWidgets()[0]?.getRectangle()
    } catch {
      return undefined
    }
  }
  for (const { de, para, titulo, antes } of CONTINUACOES) {
    const caixa = caixaDe(de)
    if (!texto[de] || !caixa || !caixaDe(para)) continue
    const { cabe, resto } = cortarParaCaber(medir, texto[de].split('\n'), caixa)
    if (!resto.length) continue
    texto[de] = cabe.join('\n')
    const continuacao = `${titulo}\n${resto.join('\n')}`
    texto[para] = [antes ? continuacao : '', texto[para] ?? '', antes ? '' : continuacao].filter(Boolean).join('\n\n')
  }
  for (const [nome, valor] of Object.entries(texto)) {
    try {
      const campo = form.getTextField(nome)
      const caixa = campo.acroField.getWidgets()[0]?.getRectangle()
      // Campo de várias linhas vem com letra automática enorme: escolhe o maior tamanho em que o texto cabe.
      if (campo.isMultiline()) campo.setFontSize(tamanhoQueCabe(medir, valor, caixa))
      else if (propria && caixa) campo.setFontSize(tamanhoDeUmaLinha(campo, valor, caixa, medir))
      else if (ehNomeDeMagia(nome) && caixa && medir(valor, TAMANHO_DA_MAGIA) <= caixa.width - 4) campo.setFontSize(TAMANHO_DA_MAGIA)
      campo.setText(valor)
    } catch {
      /* o modelo não tem esse campo */
    }
  }
  for (const nome of marcadas) {
    try {
      form.getCheckBox(nome).check()
    } catch {
      /* o modelo não tem essa caixa */
    }
  }
  if (aparencia && !propria) await escreverAparencia(doc, form, aparencia)
  return doc.save()
}

export function baixarPdf(nome: string, bytes: Uint8Array) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
