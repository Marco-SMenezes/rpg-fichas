import { afterEach, describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { calcularFicha } from './ficha'
import { descarregarLivro, registrarLivro } from '../registroDeLivros'
import type { Raca } from '../tipos'

// Dados inventados: só testam a CA natural e a compleição poderosa.
const especie: Raca = {
  id: 'especie-grande',
  nome: 'Espécie grande',
  pagina: null,
  tamanho: 'Médio',
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: { con: 2 },
  pericias: [],
  armas: [],
  caNatural: { base: 12, atributo: 'con' },
  compleicaoPoderosa: true,
  tromba: true,
  tracos: [],
  subracas: [],
}

const escolhas = (): EscolhasDeCriacao => ({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'especie-grande',
  subracaId: '',
  classeId: 'guerreiro',
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 14, con: 14, int: 10, sab: 10, car: 10 },
  periciasEscolhidas: ['atletismo', 'percepcao'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
  escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '' },
})

describe('espécie com CA natural e compleição poderosa', () => {
  afterEach(() => descarregarLivro('ggr'))

  it('CA = 12 + Con (sem Des) e dobra a carga', () => {
    registrarLivro('ggr', { especies: [especie] })
    const p = criarPersonagem(escolhas())
    const f = calcularFicha({ ...p, inventario: p.inventario.map((i) => ({ ...i, equipado: false })) })
    // Con 14 + 2 = 16 → +3; Des 14 → +2 (não conta)
    expect(f.ca.valor).toBe(15)
    expect(f.ca.descricao).toContain('Armadura natural')
    expect(f.carga.capacidade).toBe(10 * 7.5 * 2)
    expect(f.carga.arrastar).toBe(10 * 15 * 2)
    expect(f.extras).toContainEqual({ nome: 'Tromba', valor: 'ergue até 25 kg, alcance 1,5 m' })
  })
})
