import { describe, expect, it } from 'vitest'
import { pincel, type Visao } from './casas'
import { formatosDe, type Peca, type TipoDePeca } from './cidade'

// Um canvas que não desenha nada: o que importa aqui é o que foi sorteado.
const nada = (): unknown => new Proxy(function () {}, { get: () => nada(), apply: () => nada() })
const tela = new Proxy({} as Record<string | symbol, unknown>, {
  get: (o, k) => o[k] ?? nada(),
  set: (o, k, v) => ((o[k] = v), true),
}) as unknown as CanvasRenderingContext2D

function partes(peca: Peca, visao: Visao) {
  const lista: string[] = []
  pincel(tela, visao, peca.semente * 31 + 7, undefined, (parte, ...v) =>
    lista.push([parte, ...v.map((n) => (typeof n === 'number' ? n.toFixed(2) : n))].join(' ')),
  ).peca(peca)
  return lista
}

const TIPOS: TipoDePeca[] = ['casa', 'mansao', 'taverna', 'loja', 'ferraria', 'templo', 'moinho', 'torre', 'horta', 'banca', 'poco']
const PECAS = TIPOS.flatMap((tipo) =>
  (formatosDe(tipo).length ? formatosDe(tipo) : [{ tipo: 'simples' as const }]).flatMap(({ tipo: formato }) =>
    [1, 2, 3, 41, 977].map((semente) => ({ tipo, formato, tamanho: 'm', giro: 0, x: 0, y: 0, nome: '', semente }) as Peca),
  ),
)
/** O que aparece em todos os modos (paredes e janelas não aparecem de cima). */
const deCima = (l: string[]) => l.filter((p) => !p.startsWith('janela')).sort()

describe('a construção é a mesma em todo giro e modo', () => {
  it.each(PECAS)('$tipo $formato, sorteio $semente', (peca) => {
    const vistas = new Map<string, Set<string>>()
    const referencia = deCima(partes(peca, 'pintado'))
    for (let k = 0; k < 8; k++) {
      const girada = { ...peca, giro: (k * Math.PI) / 4 }
      const fachada = partes(girada, 'pintado')
      expect(partes(girada, 'mao'), `À mão, giro ${k}`).toEqual(fachada)
      expect(deCima(fachada), `Com fachada, giro ${k}`).toEqual(referencia)
      expect(deCima(partes(girada, 'cima')), `De cima, giro ${k}`).toEqual(referencia)
      expect(deCima(partes(girada, 'mao-cima')), `À mão de cima, giro ${k}`).toEqual(referencia)
      // Uma janela que aparece em dois giros está no mesmo ponto da mesma parede.
      for (const p of fachada) {
        const chave = p.split(' ').slice(0, -2).join(' ')
        const valores = fachada.filter((q) => q.startsWith(`${chave} `)).join()
        vistas.set(chave, (vistas.get(chave) ?? new Set()).add(valores))
      }
    }
    for (const [parte, valores] of vistas) expect([...valores], parte).toHaveLength(1)
  })
})
