/**
 * O desenhista: desenha o mapa de cidade fora da tela principal, para girar, soltar e escolher não travarem o
 * editor. Guarda a própria cópia do mapa e, quando só uma construção mudou, refaz só os lugares dela.
 */
import fonte from '@fontsource/alegreya/files/alegreya-latin-700-normal.woff2?url'
import fonteAmpliada from '@fontsource/alegreya/files/alegreya-latin-ext-700-normal.woff2?url'
import type { Cidade } from './cidade'
import { desenharCidade } from './desenhoCidade'
import { carregarTexturas } from './escuro'
import type { Pedido, Resposta } from './pedidoDeDesenho'
import { adiantarOutraVista, carregarModelos } from './predios3d'
import { repintarCidade, type Desenho } from './repintar'

const aqui = self as unknown as {
  onmessage: (e: MessageEvent<Pedido>) => void
  postMessage: (r: Resposta, transferir?: Transferable[]) => void
  fonts: FontFaceSet
}

// O mínimo de página que o desenho usa: telas soltas, a fonte dos nomes e a cor do tema.
let acento = ''
Object.assign(globalThis, {
  document: { createElement: () => new OffscreenCanvas(1, 1), fonts: aqui.fonts },
  window: globalThis,
  getComputedStyle: () => ({ getPropertyValue: () => acento }),
})
const fontes = Promise.all(
  [fonte, fonteAmpliada].map(async (url) => {
    const f = new FontFace('Alegreya', `url(${url})`, { weight: '700' })
    aqui.fonts.add(await f.load())
  }),
).catch(() => undefined)

const telaNova = () => new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement
const telas = { mapa: telaNova(), lupa: telaNova(), remendo: telaNova() }
let noMapa: Desenho | null = null

/** A cópia de uma mensagem chega toda nova: o que não mudou volta a ser o mesmo objeto, que é como se compara. */
function reaproveitar(antes: Cidade | undefined, agora: Cidade): Cidade {
  if (!antes) return agora
  const pecas = new Map(antes.pecas.map((p) => [JSON.stringify(p), p]))
  const saida = { ...agora, pecas: agora.pecas.map((p) => pecas.get(JSON.stringify(p)) ?? p) } as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(antes)) if (k !== 'pecas' && JSON.stringify(saida[k]) === JSON.stringify(v)) saida[k] = v
  return saida as unknown as Cidade
}

async function desenhar(p: Pedido) {
  acento = p.acento
  const cidade = p.alvo === 'mapa' ? reaproveitar(noMapa?.cidade, p.cidade) : p.cidade
  await fontes
  if (cidade.visao === 'escuro') await carregarTexturas().catch(() => undefined)
  if (cidade.visao === 'escuro') {
    await carregarModelos(cidade)
    adiantarOutraVista(cidade)
  }
  const teto = new Set(p.semTeto.map((i) => cidade.pecas[i]))
  const semDesenho = (q: Cidade['pecas'][number]) => teto.has(q)
  const marcada = cidade.pecas[p.marcada] ?? null
  const tela = telas[p.alvo]
  if (p.alvo === 'mapa') {
    const agora = { cidade, marcada, comGrade: p.comGrade, semDesenho, interiores: p.interiores, deNoite: p.deNoite }
    // Se algo falhar no meio, o próximo desenho é inteiro.
    const antes = noMapa
    noMapa = null
    if (!antes || !repintarCidade(tela, antes, agora)) desenharCidade(tela, cidade, marcada, p.comGrade, semDesenho, false, p.deNoite)
    noMapa = agora
  } else desenharCidade(tela, cidade, marcada, p.comGrade, semDesenho, false, p.deNoite, p.janela, cidade.pecas[p.levada])
  return createImageBitmap(tela as unknown as OffscreenCanvas)
}

/** Na fila fica só o último pedido de cada um: toques seguidos não viram uma fila de desenhos. */
const fila = new Map<Pedido['alvo'], Pedido>()
let ocupado = false
async function seguir() {
  if (ocupado) return
  ocupado = true
  while (fila.size) {
    // Um instante para as mensagens que chegaram enquanto se desenhava passarem na frente.
    await new Promise((r) => setTimeout(r))
    const p = fila.values().next().value!
    fila.delete(p.alvo)
    try {
      const imagem = await desenhar(p)
      aqui.postMessage({ id: p.id, imagem }, [imagem])
    } catch (e) {
      aqui.postMessage({ id: p.id, erro: String(e) })
    }
  }
  ocupado = false
}
aqui.onmessage = (e) => {
  const velho = fila.get(e.data.alvo)
  if (velho) aqui.postMessage({ id: velho.id, erro: 'trocado' })
  fila.set(e.data.alvo, e.data)
  void seguir()
}
