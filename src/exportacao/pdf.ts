/**
 * Preenche o PDF editável de D&D com os campos da ficha. O modelo (PDF) nunca vai para o repositório:
 * cada aparelho guarda o dele, escolhido uma vez pela pessoa (IndexedDB).
 */
import type { Personagem } from '../regras/dnd5e/tipos'
import { camposDoPdf } from './camposDoPdf'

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

/** Preenche o modelo e devolve o PDF pronto. Campo que o modelo não tem é ignorado. */
export async function preencherModelo(modelo: Uint8Array, p: Personagem): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.load(modelo)
  const form = doc.getForm()
  // Outro PDF editável (de outra edição ou de outro autor) tem outros nomes de campo e sairia em branco.
  if (!form.getFieldMaybe('Nome do Personagem')) throw new ModeloDiferente()
  const { texto, marcadas } = camposDoPdf(p)
  for (const [nome, valor] of Object.entries(texto)) {
    try {
      const campo = form.getTextField(nome)
      // Campo de várias linhas vem com letra automática enorme: fixa um tamanho que cabe muito texto.
      if (campo.isMultiline()) campo.setFontSize(valor.length > 500 || valor.split('\n').length > 16 ? 6 : valor.length > 250 ? 7 : 8)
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
