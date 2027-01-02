/** O lado do editor: pede desenhos ao desenhista. Sem ele (aparelho antigo, ou falhou), quem pede desenha sozinho. */
import type { Peca } from './cidade'
import { destaque } from './cor'
import type { Pedido, Resposta } from './pedidoDeDesenho'
import type { Desenho } from './repintar'
import type { Janela } from './desenhoCidade'

/** Um pedido que o mais novo atropelou: não é falha. */
export const TROCADO = 'trocado'

let desenhista: Worker | null = null
let quebrado = false
let proximo = 1
const esperando = new Map<number, { certo: (i: ImageBitmap) => void; errado: (e: Error) => void }>()

export const haDesenhista = () => !quebrado && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'

function quebrou(motivo: string) {
  console.warn('O desenhista do mapa falhou; a tela desenha sozinha.', motivo)
  quebrado = true
  desenhista?.terminate()
  desenhista = null
  for (const p of esperando.values()) p.errado(new Error(motivo))
  esperando.clear()
}

function ligar() {
  if (desenhista) return desenhista
  desenhista = new Worker(new URL('./pintor.worker.ts', import.meta.url), { type: 'module' })
  desenhista.onmessage = (e: MessageEvent<Resposta>) => {
    const p = esperando.get(e.data.id)
    esperando.delete(e.data.id)
    if ('imagem' in e.data) return p?.certo(e.data.imagem)
    p?.errado(new Error(e.data.erro))
    if (e.data.erro !== TROCADO) quebrou(e.data.erro)
  }
  desenhista.onerror = (e) => quebrou(e.message)
  return desenhista
}

const interiores = new WeakMap<object, number>()
const numeroDe = (o: unknown) => {
  if (!o || typeof o !== 'object') return 0
  if (!interiores.has(o)) interiores.set(o, proximo++)
  return interiores.get(o)!
}

/** Larga o desenhista (ao sair do mapa), para a memória dele voltar. */
export function desligar() {
  desenhista?.terminate()
  desenhista = null
  for (const p of esperando.values()) p.errado(new Error(TROCADO))
  esperando.clear()
}

export function pedirDesenho(
  alvo: Pedido['alvo'],
  d: Desenho,
  /** Um elemento da página, de onde sai a cor do tema. */
  el: Element,
  janela?: Janela,
  levada?: Peca,
): Promise<ImageBitmap> {
  const id = proximo++
  const { pecas } = d.cidade
  const pedido: Pedido = {
    id,
    alvo,
    // Os interiores vão só na cidade dos jogadores e o desenho não os usa.
    cidade: { ...d.cidade, interiores: undefined },
    marcada: d.marcada ? pecas.indexOf(d.marcada) : -1,
    semTeto: d.semDesenho ? pecas.flatMap((p, i) => (d.semDesenho!(p) ? [i] : [])) : [],
    levada: levada ? pecas.indexOf(levada) : -1,
    comGrade: d.comGrade,
    deNoite: d.deNoite,
    interiores: numeroDe(d.interiores),
    janela,
    acento: destaque(el),
  }
  return new Promise((certo, errado) => {
    esperando.set(id, { certo, errado })
    try {
      ligar().postMessage(pedido)
    } catch (e) {
      quebrou(String(e))
    }
  })
}

/** Passa o desenho pronto para uma tela da página. */
export function colar(tela: HTMLCanvasElement, imagem: ImageBitmap) {
  if (tela.width !== imagem.width || tela.height !== imagem.height) [tela.width, tela.height] = [imagem.width, imagem.height]
  const g = tela.getContext('2d')
  if (g) {
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'copy'
    g.drawImage(imagem, 0, 0)
    g.globalCompositeOperation = 'source-over'
  }
  imagem.close()
}
