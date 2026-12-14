/** Termos do jogo (magias, condições e monstros) reconhecidos dentro do texto das anotações. */
import { normalizar } from './busca'

export type TipoDeTermo = 'magia' | 'condicao' | 'monstro'

export interface Termo {
  tipo: TipoDeTermo
  id: string
  nome: string
}

export interface IndiceDeTermos {
  /** Por primeira letra (sem acento), do nome mais longo para o mais curto. */
  porLetra: Map<string, { chave: string; termo: Termo }[]>
}

export function montarIndice(termos: Termo[]): IndiceDeTermos {
  const porLetra: IndiceDeTermos['porLetra'] = new Map()
  const vistos = new Set<string>()
  for (const termo of termos) {
    const chave = normalizar(termo.nome.trim())
    // Nome muito curto, ou repetido (o primeiro que entrou vale: magia, depois condição, depois monstro), não vira link.
    if (chave.length < 4 || vistos.has(chave)) continue
    vistos.add(chave)
    const l = porLetra.get(chave[0]!) ?? []
    l.push({ chave, termo })
    porLetra.set(chave[0]!, l)
  }
  for (const l of porLetra.values()) l.sort((a, b) => b.chave.length - a.chave.length)
  return { porLetra }
}

const LETRA = /[\p{L}\p{N}]/u

export type Pedaco = { v: string } | { v: string; termo: Termo }

/** Parte o texto em pedaços comuns e termos conhecidos (palavra inteira, sem ligar para acento e maiúscula). */
export function marcarTermos(texto: string, indice: IndiceDeTermos): Pedaco[] {
  const norm = normalizar(texto)
  // Se a normalização mudou o tamanho (texto com acento solto), não arrisca desalinhar.
  if (norm.length !== texto.length) return [{ v: texto }]
  const saida: Pedaco[] = []
  let corrente = ''
  let i = 0
  while (i < texto.length) {
    const comecoDePalavra = !LETRA.test(texto[i - 1] ?? ' ') && LETRA.test(texto[i] ?? ' ')
    const candidatos = comecoDePalavra ? indice.porLetra.get(norm[i]!) : undefined
    const achado = candidatos?.find((c) => norm.startsWith(c.chave, i) && !LETRA.test(texto[i + c.chave.length] ?? ' '))
    if (achado) {
      if (corrente) saida.push({ v: corrente })
      corrente = ''
      saida.push({ v: texto.slice(i, i + achado.chave.length), termo: achado.termo })
      i += achado.chave.length
      continue
    }
    corrente += texto[i]
    i++
  }
  if (corrente) saida.push({ v: corrente })
  return saida
}
