import { describe, expect, it } from 'vitest'
import { rolar } from '../../../rolagem/rolagem'
import type { ItemInventario, Magia, Personagem } from '../tipos'
import { bonusNaMagia } from './bonusDeMagia'
import { dadosDeVidaRecuperados } from './calculos'
import { criarPersonagem } from './criacao'
import { planoDaMagia } from './efeitoDeMagia'
import { calcularFicha } from './ficha'
import { caNaForma } from './formaSelvagem'
import { efeitoServeAoAtaque } from './habilidadesDeCombate'
import { desvantagensPara, vantagensPara } from './vantagens'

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
    atributosBase: { for: 15, des: 13, con: 13, int: 9, sab: 11, car: 13 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: ['Conjunto de dados'],
    idiomasEscolhidos: ['Anão'],
    escolhasDeClasse: { estiloDeLuta: 'defesa' },
    equipamento: {},
  },
  new Date('2026-01-01T00:00:00Z'),
)

const item = (itemId: string, equipado = false): ItemInventario => ({ uid: itemId, itemId, nome: itemId, peso: 1, quantidade: 1, equipado, notas: '' })
const ficha = (parte: Partial<Personagem>, estado: Partial<Personagem['estado']> = {}): Personagem => ({
  ...base,
  inventario: [],
  ...parte,
  estado: { ...base.estado, ...parte.estado, ...estado },
})
const ctx = { espaco: 1, nivelDoPersonagem: 5, mod: 4, cd: 15, ataque: 7 }
const magia = (id: string, nivel: number) => ({ id, nivel }) as Magia

describe('Pele-Casca é um piso para a CA final (LdJ: 16; 2024: 17)', () => {
  const pele = { efeitos: [{ id: 'pele-casca' }] }
  it('16 em 2014, sem somar com a Defesa nem com o Escudo da Fé', () => {
    expect(calcularFicha(ficha({}, pele)).ca.valor).toBe(16)
    expect(calcularFicha(ficha({}, { efeitos: [{ id: 'pele-casca' }, { id: 'escudo-da-fe' }] })).ca.valor).toBe(16)
    expect(calcularFicha(ficha({ inventario: [item('cotaDeMalha', true)] }, pele)).ca.valor).toBe(17)
  })
  it('17 em 2024', () => {
    expect(calcularFicha(ficha({ edicao: '2024' }, pele)).ca.valor).toBe(17)
  })
  it('vale do mesmo jeito na Forma Selvagem', () => {
    const forma = { ca: 12, atributos: { for: 10, des: 10, con: 10 } } as unknown as Personagem['estado']['forma']
    expect(caNaForma(ficha({}, { forma, efeitos: [{ id: 'pele-casca' }, { id: 'escudo-da-fe' }] }))).toBe(16)
  })
})

describe('bônus de classe nas magias', () => {
  const bruxo = ficha({ classeId: 'bruxo', subclasseId: 'corruptor', nivel: 5, escolhasDeClasse: { invocacao1: 'Explosão Agonizante' } })
  it('Explosão Agonizante soma o Carisma em cada raio', () => {
    const rajada = magia('rajada-mistica', 0)
    const bonus = bonusNaMagia(bruxo, rajada, 3, 0)
    expect(planoDaMagia(rajada, { ...ctx, ...bonus, espaco: 0 })?.dano).toBe('2d10+6')
    const semInvocacao = { ...bruxo, escolhasDeClasse: {} }
    expect(planoDaMagia(rajada, { ...ctx, ...bonusNaMagia(semInvocacao, rajada, 3, 0) })?.dano).toBe('2d10')
  })
  it('Explosão Agonizante de 2024 vale no Raio Místico', () => {
    const b = ficha({ classeId: 'bruxo-24', nivel: 5, escolhasDeClasse: { invocacao1: 'explosao-agonizante' } })
    expect(bonusNaMagia(b, magia('raio-mistico-24', 0), 3, 0).bonusPorProjetil).toBe(3)
    expect(bonusNaMagia(b, magia('raio-de-fogo-24', 0), 3, 0).bonusPorProjetil).toBe(0)
  })
  it('Discípulo da Vida soma 2 + o nível do espaço na cura', () => {
    const clerigo = ficha({ classeId: 'clerigo', subclasseId: 'vida', nivel: 5 })
    const curar = magia('curar-ferimentos', 1)
    const bonus = bonusNaMagia(clerigo, curar, 4, 2)
    expect(planoDaMagia(curar, { ...ctx, ...bonus, espaco: 2 })?.cura).toBe('2d8+8')
    const vit = magia('vitalidade-falsa', 1)
    expect(planoDaMagia(vit, { ...ctx, ...bonusNaMagia(clerigo, vit, 4, 1) })?.cura).toBe('1d4+4')
    const de2024 = ficha({ classeId: 'clerigo-24', subclasseId: 'vida-clerigo-24', nivel: 5 })
    expect(bonusNaMagia(de2024, curar, 4, 1).bonusNaCura).toBe(3)
  })
})

describe('números das magias do SRD', () => {
  it('Cura Completa: +10 por nível acima do 6º', () => {
    expect(planoDaMagia(magia('cura-completa', 6), { ...ctx, espaco: 9 })?.cura).toBe('100')
  })
  it('Raio Lunar: metade se passar', () => {
    expect(planoDaMagia(magia('raio-lunar', 2), { ...ctx, espaco: 2 })?.teste?.metade).toBe(true)
  })
  it('Flecha Ácida: 2d4 no fim do turno seguinte, que também cresce', () => {
    expect(planoDaMagia(magia('flecha-acida-de-melf', 2), { ...ctx, espaco: 3 })?.segundo?.dano).toBe('3d4')
  })
})

describe('artes marciais e golpes corpo a corpo', () => {
  const monge = { classeId: 'monge', subclasseId: 'mao-aberta', nivel: 11 }
  it('o monge de armadura ou escudo não usa artes marciais', () => {
    for (const peca of ['cotaDeMalha', 'escudo']) {
      const [desarmado] = calcularFicha(ficha({ ...monge, inventario: [item(peca, true)] })).ataques
      expect(desarmado).toMatchObject({ nome: 'Ataque desarmado', atributo: 'for', dano: '4' })
    }
    expect(calcularFicha(ficha(monge)).ataques[0]?.dano).toContain('1d8')
  })
  it('Destruição Divina não entra em ataque à distância', () => {
    const f = calcularFicha(ficha({ classeId: 'paladino', subclasseId: 'devocao', nivel: 11, inventario: [item('arcoLongo')] }))
    expect(f.danosExtras.filter((d) => efeitoServeAoAtaque(f.ataques[0]!, d))).toEqual([])
  })
})

describe('dado a mais no crítico', () => {
  it('Crítico Brutal do bárbaro e Ataques Selvagens do meio-orc, só corpo a corpo', () => {
    const f = calcularFicha(
      ficha({ classeId: 'barbaro', subclasseId: 'furioso', racaId: 'meio-orc', nivel: 9, inventario: [item('machadoGrande'), item('arcoLongo')] }),
    )
    expect(f.ataques.map((a) => a.dadosNoCritico ?? 0)).toEqual([2, 0, 0]) // machado, arco e o desarmado
  })
  it('o dado a mais não é dobrado', () => {
    const r = rolar('1d12+3', { critico: true, extraNoCritico: '2d12', aleatorio: () => 0 })
    expect(r?.dados).toHaveLength(4)
    expect(r?.total).toBe(7)
    expect(rolar('1d12+3', { extraNoCritico: '2d12', aleatorio: () => 0 })?.total).toBe(4)
  })
})

describe('desvantagens que faltavam', () => {
  const furtividade = (p: Personagem) =>
    desvantagensPara(calcularFicha(p).desvantagens, { em: 'teste', atributo: 'des', pericia: 'furtividade' }).sempre.length
  it('armadura que atrapalha a Furtividade', () => {
    const p = ficha({ inventario: [item('meiaArmadura', true)] })
    expect(furtividade(p)).toBe(1)
    expect(desvantagensPara(calcularFicha(p).desvantagens, { em: 'teste', atributo: 'des', pericia: 'acrobacia' }).sempre).toEqual([])
    expect(furtividade(ficha({ inventario: [item('couro', true)] }))).toBe(0)
  })
  it('arma Pesada em criatura Pequena (2014) e com For ou Des abaixo de 13 (2024)', () => {
    const pequeno = calcularFicha(ficha({ racaId: 'halfling', subracaId: 'halfling-pes-leves', inventario: [item('machadoGrande')] }))
    expect(pequeno.ataques[0]?.desvantagem).toBe('Arma Pesada')
    const atributosBase = { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }
    const fraco = ficha({ atributosBase, inventario: [item('machadoGrande'), item('arcoLongo')] })
    expect(calcularFicha(fraco).ataques.map((a) => a.desvantagem)).toEqual([undefined, undefined, undefined])
    expect(calcularFicha({ ...fraco, edicao: '2024' }).ataques.map((a) => a.desvantagem)).toEqual(['Arma Pesada', 'Arma Pesada', undefined])
  })
})

describe('Velocidade', () => {
  it('dá +2 na CA, vantagem em Destreza e dobra o deslocamento', () => {
    const sem = calcularFicha(ficha({}))
    const com = calcularFicha(ficha({}, { efeitos: [{ id: 'velocidade' }] }))
    expect(com.ca.valor).toBe(sem.ca.valor + 2)
    expect(com.deslocamento).toBe(sem.deslocamento * 2)
    expect(vantagensPara(com.vantagens, { em: 'resistencia', atributo: 'des' }).sempre).toHaveLength(1)
  })
})

describe('condições na ficha de 2024', () => {
  const com = (condicoes: string[], edicao: '2014' | '2024') => calcularFicha(ficha({ edicao }, { condicoes }))
  it('Atordoado só para o deslocamento em 2014', () => {
    expect(com(['atordoado'], '2014').deslocamento).toBe(0)
    expect(com(['atordoado'], '2024').deslocamento).toBe(9)
  })
  it('Incapacitado dá desvantagem só na iniciativa', () => {
    const d = com(['incapacitado'], '2024').desvantagens
    expect(desvantagensPara(d, { em: 'iniciativa' }).sempre).toHaveLength(1)
    expect(desvantagensPara(d, { em: 'teste', atributo: 'des' }).sempre).toEqual([])
    expect(com(['incapacitado'], '2014').desvantagens).toEqual([])
  })
  it('Invisível dá vantagem na iniciativa', () => {
    expect(vantagensPara(com(['invisivel'], '2024').vantagens, { em: 'iniciativa' }).sempre).toHaveLength(1)
    expect(vantagensPara(com(['invisivel'], '2014').vantagens, { em: 'iniciativa' }).sempre).toEqual([])
  })
})

describe('menores', () => {
  it('fúria vale em arma de acuidade quando Força e Destreza empatam', () => {
    const atributosBase = { for: 13, des: 13, con: 13, int: 10, sab: 10, car: 10 }
    const f = calcularFicha(ficha({ classeId: 'barbaro', atributosBase, inventario: [item('rapieira')] }, { furia: true }))
    expect(f.ataques[0]).toMatchObject({ atributo: 'for', dano: '1d8+4' })
  })
  it('descanso longo de 2014 devolve ao menos um dado de vida', () => {
    expect(dadosDeVidaRecuperados(1)).toBe(1)
  })
})
