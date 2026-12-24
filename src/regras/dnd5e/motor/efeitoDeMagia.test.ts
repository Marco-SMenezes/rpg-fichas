import { describe, expect, it } from 'vitest'
import { MAGIAS } from '../dados/magias'
import { EFEITOS_DE_MAGIA } from '../dados/efeitosDeMagia'
import { interpretar } from '../../../rolagem/rolagem'
import type { Magia } from '../tipos'
import { efeitoDaMagia, efeitoValido, multiplicadorDeTruque, planoDaMagia, repetir, somarExpressoes } from './efeitoDeMagia'

const ctx = { espaco: 3, nivelDoPersonagem: 5, mod: 3, cd: 15, ataque: 7 }
const magia = (id: string) => MAGIAS.find((m) => m.id === id)!

describe('expressões', () => {
  it('soma dados do mesmo lado e valores fixos', () => {
    expect(somarExpressoes('8d6', '2d6')).toBe('10d6')
    expect(somarExpressoes('1d8', '3')).toBe('1d8+3')
    expect(somarExpressoes('2d8', '4d6', '-2')).toBe('2d8+4d6-2'.replace('2d8+4d6', '2d8+4d6'))
    expect(repetir('1d4+1', 3)).toBe('3d4+3')
    expect(somarExpressoes('70')).toBe('70')
  })
  it('truque cresce nos níveis 5, 11 e 17', () => {
    expect([1, 4, 5, 10, 11, 16, 17, 20].map(multiplicadorDeTruque)).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })
})

describe('plano da magia', () => {
  it('Bola de Fogo sobe 1d6 por nível de espaço acima do 3º', () => {
    expect(planoDaMagia(magia('bola-de-fogo'), ctx)?.dano).toBe('8d6')
    const p = planoDaMagia(magia('bola-de-fogo'), { ...ctx, espaco: 5 })!
    expect(p.dano).toBe('10d6')
    expect(p.teste).toEqual({ atributo: 'des', cd: 15, metade: true })
    expect(p.ataque).toBeNull()
  })
  it('Mísseis Mágicos: três dardos, mais um por nível', () => {
    expect(planoDaMagia(magia('misseis-magicos'), { ...ctx, espaco: 1 })?.dano).toBe('3d4+3')
    expect(planoDaMagia(magia('misseis-magicos'), { ...ctx, espaco: 3 })?.dano).toBe('5d4+5')
  })
  it('truque de dano cresce com o nível do personagem', () => {
    expect(planoDaMagia(magia('raio-de-fogo'), { ...ctx, nivelDoPersonagem: 4 })?.dano).toBe('1d10')
    const p = planoDaMagia(magia('raio-de-fogo'), { ...ctx, nivelDoPersonagem: 11 })!
    expect(p.dano).toBe('3d10')
    expect(p.ataque).toBe(7)
  })
  it('Rajada Mística: um raio a mais nos níveis 5, 11 e 17', () => {
    expect(planoDaMagia(magia('rajada-mistica'), { ...ctx, nivelDoPersonagem: 5 })).toMatchObject({ dano: '2d10', projeteis: 2 })
    expect(planoDaMagia(magia('rajada-mistica'), { ...ctx, nivelDoPersonagem: 1 })).toMatchObject({ dano: '1d10', projeteis: 1 })
  })
  it('cura soma o modificador de conjuração e o dado por nível', () => {
    expect(planoDaMagia(magia('curar-ferimentos'), { ...ctx, espaco: 1 })?.cura).toBe('1d8+3')
    expect(planoDaMagia(magia('curar-ferimentos'), { ...ctx, espaco: 3 })?.cura).toBe('3d8+3')
  })
  it('dado extra a cada 2 níveis (Lâmina Flamejante)', () => {
    expect(planoDaMagia(magia('lamina-flamejante'), { ...ctx, espaco: 3 })?.dano).toBe('3d6')
    expect(planoDaMagia(magia('lamina-flamejante'), { ...ctx, espaco: 4 })?.dano).toBe('4d6')
  })
  it('magia sem efeito não tem plano', () => {
    expect(planoDaMagia(magia('luz'), ctx)).toBeNull()
  })
})

describe('segundo dano e limite de PV', () => {
  const faca = {
    id: 'faca-24',
    nivel: 1,
    efeito: {
      ataque: true,
      dano: '1d10',
      tipoDano: 'perfurante',
      porNivel: '1d6',
      segundo: { dano: '2d6', tipoDano: 'gélido', rotulo: 'Explosão', porNivel: '1d6' },
    },
  }
  it('Faca de Gelo: a explosão cresce por espaço acima do 1º', () => {
    expect(planoDaMagia(faca, { ...ctx, espaco: 1 })?.segundo).toEqual({ dano: '2d6', tipoDano: 'gélido', rotulo: 'Explosão' })
    expect(planoDaMagia(faca, { ...ctx, espaco: 3 })?.segundo?.dano).toBe('4d6')
  })
  it('Palavra de Poder: Matar guarda o limite de PV', () => {
    const p = planoDaMagia({ id: 'matar-24', nivel: 9, efeito: { dano: '12d12', tipoDano: 'psíquico', limitePv: 100 } }, { ...ctx, espaco: 9 })!
    expect(p.limitePv).toBe(100)
    expect(p.segundo).toBeNull()
  })
  it('recusa segundo dano e limite malformados', () => {
    expect(efeitoValido({ dano: '1d6', segundo: { dano: 'x', tipoDano: 'a', rotulo: 'b' } })).toBe(false)
    expect(efeitoValido({ dano: '1d6', limitePv: -1 })).toBe(false)
    expect(efeitoValido({ dano: '1d6', limitePv: 100, segundo: { dano: '2d6', tipoDano: 'a', rotulo: 'b' } })).toBe(true)
  })
})

describe('tabela do SRD', () => {
  it('só cita magias que existem e toda expressão rola', () => {
    for (const [id, e] of Object.entries(EFEITOS_DE_MAGIA)) {
      const m = MAGIAS.find((x) => x.id === id)
      expect(m, id).toBeTruthy()
      expect(efeitoDaMagia(m!)).toBe(e)
      for (const expr of [e.dano, e.cura, e.porNivel]) if (expr) expect(interpretar(expr), `${id}: ${expr}`).not.toBeNull()
    }
  })
})

describe('efeito vindo de um livro', () => {
  it('aceita números bem formados e recusa o resto', () => {
    expect(efeitoValido({ teste: 'des', dano: '8d6', tipoDano: 'fogo', metade: true, porNivel: '1d6' })).toBe(true)
    expect(efeitoValido({ cura: '70' })).toBe(true)
    expect(efeitoValido({ dano: '2d10+4d6' })).toBe(true)
    expect(efeitoValido({ dano: '0d6' })).toBe(false)
    expect(efeitoValido({ dano: 'muito' })).toBe(false)
    expect(efeitoValido({ ataque: true })).toBe(false)
    expect(efeitoValido({ dano: '1d6', teste: 'xyz' })).toBe(false)
    expect(efeitoValido({ dano: '1d6', truque: 'sempre' })).toBe(false)
    expect(efeitoValido(null)).toBe(false)
  })
})

describe('magias de livros como estão na nuvem', () => {
  const ctx = (espaco: number) => ({ espaco, nivelDoPersonagem: 5, mod: 3, cd: 14, ataque: 6 })
  const doLivro = (id: string, nivel: number, efeito: unknown) => ({ id, nivel, efeito: efeito as never })

  it('Lâmina Flamejante 2024 soma o modificador e sobe 1d6 por nível', () => {
    const m = doLivro('lamina-flamejante-24', 2, { dano: '3d6', ataque: true, somaMod: true, porNivel: '1d6', tipoDano: 'fogo' })
    expect(efeitoValido(m.efeito)).toBe(true)
    expect(planoDaMagia(m, ctx(2))?.dano).toBe('3d6+3')
    expect(planoDaMagia(m, ctx(4))?.dano).toBe('5d6+3')
  })

  it('Curar Ferimentos 2024 cura 2d8 + mod, +2d8 por nível', () => {
    const m = doLivro('curar-ferimentos-24', 1, { cura: '2d8', somaMod: true, porNivel: '2d8' })
    expect(efeitoValido(m.efeito)).toBe(true)
    expect(planoDaMagia(m, ctx(3))?.cura).toBe('6d8+3')
  })

  it('Raio Místico 2024 (truque de raios) usa o nível do personagem', () => {
    const m = doLivro('raio-mistico-24', 0, { dano: '1d10', ataque: true, truque: 'raios', tipoDano: 'energia', projeteis: 1 })
    expect(efeitoValido(m.efeito)).toBe(true)
    expect(planoDaMagia(m, ctx(0))?.projeteis).toBe(2)
  })
})

describe('magias de PV temporários e de PV afetados (SRD)', () => {
  const c = (espaco: number) => ({ espaco, nivelDoPersonagem: 5, mod: 3, cd: 14, ataque: 6 })
  it('Vitalidade Falsa dá 1d4+4 PV temporários, +5 por círculo', () => {
    const p = planoDaMagia({ id: 'vitalidade-falsa', nivel: 1 }, c(3))!
    expect(p.cura).toBe('1d4+14')
    expect(p.rotuloCura).toBe('PV temporários')
    expect(p.rotuloDano).toBe('Dano')
  })
  it('Sono rola 5d8 de PV afetados, +2d8 por círculo', () => {
    const p = planoDaMagia({ id: 'sono', nivel: 1 }, c(2))!
    expect(p).toMatchObject({ dano: '7d8', rotuloDano: 'Total' })
  })
  it('Doença Plena é resistência de Constituição com metade; Regeneração cura 4d8+15', () => {
    expect(planoDaMagia({ id: 'doenca-plena', nivel: 6 }, c(6))).toMatchObject({ dano: '14d6', teste: { atributo: 'con', metade: true } })
    expect(planoDaMagia({ id: 'regeneracao', nivel: 7 }, c(7))?.cura).toBe('4d8+15')
  })
  it('o rótulo vindo de um livro precisa ser texto curto', () => {
    expect(efeitoValido({ dano: '1d6', rotuloDano: 'x'.repeat(50) })).toBe(false)
    expect(efeitoValido({ dano: '1d6', rotuloDano: 'Total' })).toBe(true)
  })
})

describe('passos de círculo e dano extra de truque', () => {
  const c = (espaco: number, nivelDoPersonagem = 5) => ({ espaco, nivelDoPersonagem, mod: 3, cd: 14, ataque: 6 })
  const lamina = { id: 'x', nivel: 2, efeito: { dano: '2d8', tipoDano: 'psíquico', porNivel: '1d8', acada: 2, primeiroEm: 1 } }
  it('primeiroEm: o primeiro dado entra um círculo acima e os outros de dois em dois', () => {
    expect([2, 3, 4, 5, 6, 7, 9].map((e) => planoDaMagia(lamina, c(e))?.dano)).toEqual(['2d8', '3d8', '3d8', '4d8', '4d8', '5d8', '6d8'])
  })
  it('o segundo dano de um truque cresce com o nível do personagem', () => {
    const m = {
      id: 'x',
      nivel: 0,
      efeito: {
        teste: 'sab' as const,
        dano: '1d8',
        truque: 'dados' as const,
        segundo: { dano: '1d12', tipoDano: 'necrótico', rotulo: 'Ferido', truque: true },
      },
    }
    expect(planoDaMagia(m, c(0, 1))?.segundo?.dano).toBe('1d12')
    expect(planoDaMagia(m, c(0, 11))?.segundo?.dano).toBe('3d12')
    expect(efeitoValido(m.efeito)).toBe(true)
    expect(efeitoValido({ dano: '1d6', segundo: { dano: '1d6', tipoDano: 'x', rotulo: 'y', truque: 'sim' } })).toBe(false)
  })
  it('Bênção rola 1d4 de bônus', () => {
    expect(planoDaMagia({ id: 'bencao', nivel: 1 }, c(1))).toMatchObject({ dano: '1d4', rotuloDano: 'Bônus' })
  })
})

describe('teto do aumento e modificador só na cura', () => {
  const inventada = (efeito: Magia['efeito']) => ({ id: 'inventada', nivel: 3, efeito })

  it('maxExtras limita os dados extras pelo espaço', () => {
    const m = inventada({ dano: '1d4', porNivel: '1d4', primeiroEm: 2, acada: 2, maxExtras: 2 })
    expect([3, 4, 5, 6, 7, 9].map((espaco) => planoDaMagia(m, { ...ctx, espaco })?.dano)).toEqual(['1d4', '1d4', '2d4', '2d4', '3d4', '3d4'])
  })

  it('somaModNaCura soma o modificador à cura e não ao dano', () => {
    const p = planoDaMagia(inventada({ dano: '6d12', cura: '4d12', somaModNaCura: true }), ctx)!
    expect(p.dano).toBe('6d12')
    expect(p.cura).toBe('4d12+3')
  })

  it('os campos novos tortos derrubam o efeito', () => {
    expect(efeitoValido({ dano: '1d4', maxExtras: -1 })).toBe(false)
    expect(efeitoValido({ cura: '1d4', somaModNaCura: 'sim' })).toBe(false)
  })
})
