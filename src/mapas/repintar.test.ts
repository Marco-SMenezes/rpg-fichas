import { describe, expect, it } from 'vitest'
import { gerarCidade, type Cidade, type Peca } from './cidade'
import { oQueMudou, type Desenho } from './repintar'

const g = { font: '', measureText: (t: string) => ({ width: t.length * 10 }) } as unknown as CanvasRenderingContext2D

const taverna: Peca = { x: 300, y: 400, tipo: 'taverna', giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: 3 }
const poste: Peca = { x: 380, y: 420, tipo: 'poste', giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: 3 }
const base: Cidade = { ...gerarCidade({ tamanho: 'aldeia', muralha: false, rio: false, visao: 'escuro' }, 1), pecas: [taverna, poste] }
const desenho = (cidade: Cidade, deNoite = false): Desenho => ({ cidade, marcada: null, comGrade: false, deNoite })
const levada = { ...taverna, x: 700, y: 900 }
const depois = { ...base, pecas: [levada, poste] }
const cobre = (pedacos: { x0: number; x1: number; y0: number; y1: number }[], x: number, y: number) =>
  pedacos.some((p) => x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1)

describe('o que precisa ser refeito ao soltar', () => {
  it('é o lugar de onde a construção saiu e o lugar onde caiu', () => {
    const pedacos = oQueMudou(g, desenho(base), desenho(depois))!
    expect(cobre(pedacos, 300, 400)).toBe(true)
    expect(cobre(pedacos, 700, 900)).toBe(true)
    expect(cobre(pedacos, 900, 150)).toBe(false)
  })

  it('de noite inclui a luz do poste que estava perto', () => {
    const longeDaTaverna = [380 + 140, 420] as const
    expect(cobre(oQueMudou(g, desenho(base), desenho(depois))!, ...longeDaTaverna)).toBe(false)
    expect(cobre(oQueMudou(g, desenho(base, true), desenho(depois, true))!, ...longeDaTaverna)).toBe(true)
  })

  it('não vale quando muda rua, visual ou quadriculado', () => {
    expect(oQueMudou(g, desenho(base), desenho({ ...depois, ruas: [...depois.ruas] }))).toBeNull()
    expect(oQueMudou(g, desenho(base), desenho({ ...depois, visao: 'pintado' }))).toBeNull()
    expect(oQueMudou(g, desenho(base), { ...desenho(depois), comGrade: true })).toBeNull()
  })
})
