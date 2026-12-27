import { describe, expect, it } from 'vitest'
import { camposDoPdf } from '../../../exportacao/camposDoPdf'
import { rolar } from '../../../rolagem/rolagem'
import type { ItemInventario, Magia, Personagem } from '../tipos'
import { bonusNaMagia } from './bonusDeMagia'
import { criarPersonagem } from './criacao'
import { planoDaMagia } from './efeitoDeMagia'
import { calcularFicha } from './ficha'
import { definirExaustao, motivoParaNaoConjurar, situacaoDaMorte, trazerDeVolta } from './progressao'

const base = criarPersonagem(
  {
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'guerreiro',
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 15, des: 13, con: 13, int: 15, sab: 15, car: 15 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: ['Conjunto de dados'],
    idiomasEscolhidos: ['Anão'],
    escolhasDeClasse: { estiloDeLuta: 'defesa' },
    equipamento: {},
  },
  new Date('2026-01-01T00:00:00Z'),
)

const item = (itemId: string, extra: Partial<ItemInventario> = {}): ItemInventario => ({
  uid: itemId,
  itemId,
  nome: itemId,
  peso: 1,
  quantidade: 1,
  equipado: false,
  notas: '',
  ...extra,
})
const ficha = (parte: Partial<Personagem>, estado: Partial<Personagem['estado']> = {}): Personagem => ({
  ...base,
  inventario: [],
  ...parte,
  estado: { ...base.estado, ...parte.estado, ...estado },
})
const ataques = (p: Personagem) => calcularFicha(p).ataques
const ataque = (p: Personagem, uid: string) => ataques(p).find((a) => a.uid === uid)
/** Sorteio marcado: cada número é o resultado do dado de `lados`. */
const dados = (lados: number, ...valores: number[]) => {
  let i = 0
  return () => (valores[i++]! - 1) / lados
}

describe('ataque desarmado (LdJ p. 195)', () => {
  it('quem não é monge bate com 1 + Força, com proficiência', () => {
    // For 16 (15 + 1 do humano) = +3; proficiência +2.
    expect(ataque(ficha({}), 'desarmado')).toMatchObject({ bonusAtaque: 5, dano: '4', tipoDano: 'concussão', proficiente: true })
  })
  it('entra depois das armas, e a fúria soma nele', () => {
    const p = ficha({ classeId: 'barbaro', inventario: [item('espadaLonga')] }, { furia: true })
    expect(ataques(p).map((a) => a.uid)).toEqual(['espadaLonga', 'desarmado'])
    expect(ataque(p, 'desarmado')?.dano).toBe('6')
  })
  it('estilo Combate Desarmado (2024): 1d6, ou 1d8 de mãos livres', () => {
    const estilo = { escolhasDeClasse: { estiloDeLuta: 'combate-desarmado' }, edicao: '2024' as const }
    expect(ataque(ficha(estilo), 'desarmado')?.dano).toBe('1d8+2')
    expect(ataque(ficha({ ...estilo, inventario: [item('adaga')] }), 'desarmado')?.dano).toBe('1d6+2')
  })
})

describe('segunda arma (LdJ p. 195)', () => {
  it('com duas armas leves, a outra mão não soma o modificador no dano', () => {
    const p = ficha({ inventario: [item('espadaCurta'), item('adaga')] })
    expect(ataque(p, 'adaga-segunda')).toMatchObject({ nome: 'adaga (segunda arma)', bonusAtaque: 5, dano: '1d4' })
    expect(ataque(p, 'adaga')?.dano).toBe('1d4+3')
  })
  it('duas unidades da mesma arma leve também valem', () => {
    expect(ataque(ficha({ inventario: [item('adaga', { quantidade: 2 })] }), 'adaga-segunda')?.dano).toBe('1d4')
  })
  it('o estilo Duas Armas soma o modificador', () => {
    for (const estilo of ['duasArmas', 'combate-duas-armas']) {
      const p = ficha({ escolhasDeClasse: { estiloDeLuta: estilo }, inventario: [item('espadaCurta'), item('adaga')] })
      expect(ataque(p, 'adaga-segunda')?.dano).toBe('1d4+3')
    }
  })
  it('sem par leve não há segunda arma', () => {
    const p = ficha({ inventario: [item('adaga'), item('espadaLonga')] })
    expect(ataques(p).some((a) => a.uid.endsWith('-segunda'))).toBe(false)
  })
  it('o talento Ambidestro libera armas de uma mão que não são leves', () => {
    const p = ficha({ nivel: 4, incrementos: [{ nivel: 4, talento: { id: 'ambidestro' } }], inventario: [item('espadaLonga'), item('adaga')] } as Partial<Personagem>)
    expect(ataque(p, 'espadaLonga-segunda')?.dano).toBe('1d8')
  })
})

describe('Armas Grandes', () => {
  const com = (estilo: string, itemId: string) => ataque(ficha({ escolhasDeClasse: { estiloDeLuta: estilo }, inventario: [item(itemId)] }), itemId)
  it('2014 rola de novo 1 e 2; 2024 conta como 3; só em arma de duas mãos ou versátil com as duas', () => {
    expect(com('armasGrandes', 'machadoGrande')?.dadosDaArma).toEqual({ rerolar: 2 })
    expect(com('combate-armas-grandes', 'machadoGrande')?.dadosDaArma).toEqual({ minimo: 3 })
    expect(com('armasGrandes', 'espadaLonga')?.dadosDaArma).toBeUndefined()
    expect(com('armasGrandes', 'espadaLonga')?.dadosComDuasMaos).toEqual({ rerolar: 2 })
    expect(com('armasGrandes', 'adaga')?.dadosComDuasMaos).toBeUndefined()
  })
  it('o rolador rola de novo uma vez e mostra o dado descartado', () => {
    const r = rolar('2d6+1d8', { dadosDaArma: { rerolar: 2 }, aleatorio: dados(6, 1, 2, 5, 1) })!
    // 1º dado: 1 → 2 (fica o 2, só uma vez); 2º: 5. O d8 de outra fonte não rola de novo.
    expect(r.dados.filter((d) => d.lados === 6).map((d) => [d.valor, d.descartado])).toEqual([[1, true], [2, false], [5, false]])
  })
  it('o rolador conta 1 e 2 como 3', () => {
    expect(rolar('2d6+3', { dadosDaArma: { minimo: 3 }, aleatorio: dados(6, 1, 5) })!.total).toBe(11)
  })
})

describe('Sortudo do halfling e Talento Confiável', () => {
  it('o 1 no d20 rola de novo, também com desvantagem', () => {
    expect(rolar('1d20+2', { sortudo: true, aleatorio: dados(20, 1, 14) })!.total).toBe(16)
    const r = rolar('1d20', { sortudo: true, modo: 'desvantagem', aleatorio: dados(20, 1, 12, 9) })!
    expect(r.d20).toBe(9)
  })
  it('resultado menor que 10 conta 10', () => {
    const r = rolar('1d20+5', { minimoNoD20: 10, aleatorio: dados(20, 4) })!
    expect(r.total).toBe(15)
    expect(r.d20).toBe(10)
  })
  it('a ficha marca quem tem', () => {
    expect(calcularFicha(ficha({ racaId: 'halfling', subracaId: 'halfling-pes-leves' })).sortudo).toBe(true)
    expect(calcularFicha(ficha({})).sortudo).toBe(false)
    const ladino = ficha({ classeId: 'ladino', nivel: 11, periciasEscolhidas: ['furtividade'] } as Partial<Personagem>)
    expect(calcularFicha(ladino).periciasConfiaveis).toContain('furtividade')
    expect(calcularFicha({ ...ladino, nivel: 10 }).periciasConfiaveis).toEqual([])
  })
})

describe('quem não pode conjurar', () => {
  it('em fúria', () => {
    expect(motivoParaNaoConjurar(ficha({ classeId: 'barbaro' }, { furia: true }))).toMatch(/Fúria/)
  })
  it('com armadura sem proficiência', () => {
    const mago = ficha({ classeId: 'mago', inventario: [item('cotaDeMalha', { equipado: true })] })
    expect(motivoParaNaoConjurar(mago)).toMatch(/proficiência/)
    expect(motivoParaNaoConjurar(ficha({ inventario: [item('cotaDeMalha', { equipado: true })] }))).toBeNull()
  })
})

describe('6º nível de exaustão mata', () => {
  it('a ficha fica morta e volta com "Trazer de volta" no 5º', () => {
    const morto = definirExaustao(ficha({}), 6)
    expect(situacaoDaMorte(morto)).toBe('morto')
    const vivo = trazerDeVolta(morto)
    expect(vivo.estado.exaustao).toBe(5)
    expect(situacaoDaMorte(vivo)).toBe('consciente')
  })
})

describe('bônus de classe nas magias', () => {
  const magia = (id: string, nivel: number, escola: string, classes: string[]) => ({ id, nivel, escola, classes }) as Magia
  const ctx = (p: Personagem, m: Magia, espaco: number) => ({
    espaco,
    nivelDoPersonagem: p.nivel,
    mod: 3,
    cd: 15,
    ataque: 7,
    ...bonusNaMagia(p, m, 3, espaco, calcularFicha(p)),
  })
  const plano = (p: Personagem, m: Magia, espaco = m.nivel) => planoDaMagia(m, ctx(p, m, espaco))!

  it('Evocação Potencializada soma Int uma vez no dano de evocação', () => {
    const p = ficha({ classeId: 'mago', subclasseId: 'evocacao', nivel: 10 })
    const bola = magia('bola-de-fogo', 3, 'evocação', ['mago'])
    expect(plano(p, bola).dano).toBe('8d6+3')
    expect(plano({ ...p, nivel: 9 }, bola).dano).toBe('8d6')
    const misseis = magia('misseis-magicos', 1, 'evocação', ['mago'])
    expect(plano(p, misseis).dano).toBe('3d4+6')
  })
  it('Afinidade Elemental soma Car no tipo do ancestral', () => {
    const p = ficha({ classeId: 'feiticeiro', subclasseId: 'draconica', nivel: 6, escolhasDeClasse: { ancestralDraconico: 'ouro' } })
    expect(plano(p, magia('bola-de-fogo', 3, 'evocação', ['feiticeiro'])).dano).toBe('8d6+3')
    expect(plano({ ...p, escolhasDeClasse: { ancestralDraconico: 'azul' } }, magia('bola-de-fogo', 3, 'evocação', ['feiticeiro'])).dano).toBe('8d6')
  })
  it('Cura Suprema usa o máximo dos dados de cura', () => {
    const p = ficha({ classeId: 'clerigo', subclasseId: 'vida', nivel: 17 })
    const cura = magia('curar-ferimentos', 1, 'evocação', ['clerigo'])
    // 1d8 vira 8, + 3 de Sabedoria + Discípulo da Vida (2 + 1).
    expect(plano(p, cura).cura).toBe('14')
  })
})

describe('PDF', () => {
  it('leva escalada, natação e voo', () => {
    const p = ficha({ classeId: 'feiticeiro', subclasseId: 'draconica', nivel: 14 }, { poderes: ['asas-de-dragao'] })
    expect(calcularFicha(p).movimentos).toEqual([{ tipo: 'voo', metros: 9 }])
    expect(camposDoPdf(p).texto['Características & Traços Adicionais']).toContain('Deslocamento de voo 9 m')
  })
})
