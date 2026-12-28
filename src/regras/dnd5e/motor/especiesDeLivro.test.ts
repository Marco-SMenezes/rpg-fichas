import { afterEach, describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { calcularFicha } from './ficha'
import { descarregarLivro, registrarLivro } from '../registroDeLivros'
import type { Raca } from '../tipos'
import { TALENTO_POR_ID } from '../dados/talentos'

// Dados inventados: só testam armas naturais, tamanho à escolha e CA natural com itens mágicos.
const especie: Raca = {
  id: 'especie-felina',
  nome: 'Espécie felina',
  pagina: null,
  tamanho: 'Médio',
  tamanhos: ['Médio', 'Pequeno'],
  deslocamento: 9,
  idiomas: ['Comum'],
  aumentos: {},
  pericias: [],
  armas: [],
  desarmado: { dado: '1d6', tipo: 'cortante' },
  caNatural: { base: 12, atributo: 'con' },
  tracos: [],
  subracas: [],
}

const escolhas = (classeId: string): EscolhasDeCriacao => ({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'especie-felina',
  subracaId: '',
  classeId,
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 14, des: 12, con: 12, int: 10, sab: 10, car: 10 },
  periciasEscolhidas: ['acrobacia', 'historia'],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
  escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '' },
})

const item = (itemId: string, bonus = 0) => ({ uid: itemId, itemId, nome: itemId, quantidade: 1, peso: 0, notas: '', equipado: true, magico: { bonus, raridade: 'raro' as const, sintonia: false, sintonizado: false } })

describe('espécies de livro: armas naturais, tamanho e CA natural', () => {
  afterEach(() => descarregarLivro('vgm'))
  const ficha = (classeId: string, mudar: Partial<ReturnType<typeof criarPersonagem>> = {}) => {
    registrarLivro('vgm', { especies: [especie] })
    const p = criarPersonagem(escolhas(classeId))
    return calcularFicha({ ...p, inventario: [], ...mudar })
  }

  it('garras trocam o ataque desarmado de quem não é monge', () => {
    const a = ficha('guerreiro').ataques.find((x) => x.uid === 'desarmado')
    expect(a).toMatchObject({ dano: '1d6+2', tipoDano: 'cortante' })
  })

  it('monge ganha as garras como segundo ataque, sem perder o desarmado', () => {
    const f = ficha('monge')
    expect(f.ataques.find((x) => x.uid === 'desarmado')).toMatchObject({ dano: '1d4+2', tipoDano: 'concussão' })
    expect(f.ataques.find((x) => x.uid === 'garras')).toMatchObject({ dano: '1d6+2', tipoDano: 'cortante' })
  })

  it('CA natural não descarta o bônus mágico da armadura nem do escudo', () => {
    // Couro +3: 11 + 1 + 3 = 15, mais que a natural 12 + 1 = 13.
    expect(ficha('guerreiro', { inventario: [item('couro', 3)] }).ca.valor).toBe(15)
    // Só escudo +2: natural 13 + 2 do escudo + 2 mágicos.
    expect(ficha('guerreiro', { inventario: [item('escudo', 2)] }).ca.valor).toBe(17)
  })

  it('tamanho Pequeno escolhido vale na ficha e atrapalha arma pesada', () => {
    expect(ficha('guerreiro').tamanho).toBe('Médio')
    const f = ficha('guerreiro', {
      escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '', tamanho: 'Pequeno' },
      inventario: [item('machadoGrande')],
    })
    expect(f.tamanho).toBe('Pequeno')
    expect(f.ataques[0]!.desvantagem).toBe('Arma Pesada')
  })
})

describe('talento de livro com magia que também gasta espaço', () => {
  afterEach(() => descarregarLivro('phb24'))

  it('leva a marca até a lista de magias', () => {
    registrarLivro('phb24', {
      talentos: [{ id: 'fada-de-teste', nome: 'Fada de teste', pagina: null, resumo: 'x', magias: [{ id: 'detectar-magia', uso: 'diaria', atributo: 'car', comEspaco: true }] }],
    })
    expect(TALENTO_POR_ID['fada-de-teste']!.magias!({})[0]!.comEspaco).toBe(true)
  })
})
