import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { alternarMagia, alternarPreparada, contagemDeMagias, limitesDeMagia, magiasDisponiveis, magiasValidas } from './magias'
import { magiasTravadas } from './progressao'
import type { Personagem } from '../tipos'
import {
  circulosDeArcana,
  excessos,
  foraDaEscola,
  limiteDoGrimorio,
  motivoParaDesmarcar,
  motivoParaMarcar,
  motivoParaPreparar,
  regraDeEscola,
} from './travas'

const base = (classeId: string): EscolhasDeCriacao => ({
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId,
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 10 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
})

/** Ficha direto no nível e com as magias dadas: aqui só importam as regras de magia. */
const em = (classeId: string, nivel: number, subclasseId: string | null = null, magias: string[] = []) => ({
  ...criarPersonagem(base(classeId)),
  nivel,
  subclasseId,
  magias: magias.map((id) => ({ id, preparada: false })),
})

describe('quantidades, grimório e Arcana Mística', () => {
  it('grimório: 6 no 1º e +2 por nível', () => {
    expect(limiteDoGrimorio(em('mago', 1))).toBe(6)
    expect(limiteDoGrimorio(em('mago', 5, 'evocacao'))).toBe(14)
    expect(limiteDoGrimorio(em('clerigo', 5, 'vida'))).toBeNull()
  })
  it('Arcana Mística: um círculo no 11º, quatro no 17º', () => {
    expect(circulosDeArcana(em('bruxo', 10, 'corruptor'))).toEqual([])
    expect(circulosDeArcana(em('bruxo', 11, 'corruptor'))).toEqual([6])
    expect(circulosDeArcana(em('bruxo', 17, 'corruptor'))).toEqual([6, 7, 8, 9])
  })
  it('bruxo do 11º vê magias de 6º, mas não de 7º', () => {
    const niveis = new Set(magiasDisponiveis(em('bruxo', 11, 'corruptor')).map((m) => m.nivel))
    expect([niveis.has(5), niveis.has(6), niveis.has(7)]).toEqual([true, true, false])
  })
  it('arcana não conta como conhecida', () => {
    const c = contagemDeMagias(em('bruxo', 11, 'corruptor', ['bruxaria', 'circulo-da-morte']))
    expect(c).toMatchObject({ conhecidas: 1, arcana: 1 })
  })
  it('a magia da Arcana continua valendo depois de conferir a lista', () => {
    const p = em('bruxo', 11, 'corruptor', ['circulo-da-morte'])
    expect(magiasValidas(p, p.magias)).toHaveLength(1)
  })
  it('excessos aponta a categoria', () => {
    const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar', 'amizade'])
    expect(excessos(p)).toEqual([expect.stringMatching(/Truques 4\/3/)])
    expect(excessos(em('mago', 1, null, ['luz']))).toEqual([])
  })
})

const ficha = (p: Personagem) => ({ tipo: 'ficha' as const, base: p.magias })
const criacao = { tipo: 'criacao' as const }

describe('restrição de escola (LdJ p. 86 e 93)', () => {
  it('livres por nível', () => {
    const livres = (n: number) => regraDeEscola(em('guerreiro', n, 'cavaleiro-arcano'))!.livres
    expect([3, 7, 8, 14, 20].map(livres)).toEqual([1, 1, 2, 3, 4])
    expect(regraDeEscola(em('mago', 3, 'evocacao'))).toBeNull()
  })
  it('truque não conta na escola', () => {
    expect(foraDaEscola(em('guerreiro', 3, 'cavaleiro-arcano', ['luz', 'mensagem']))).toBe(0)
  })
  it('segunda magia fora da escola é recusada', () => {
    const p = em('guerreiro', 3, 'cavaleiro-arcano', ['sono'])
    expect(motivoParaMarcar(p, 'queda-suave', criacao)).toMatch(/abjuração/i)
    expect(motivoParaMarcar(p, 'escudo-arcano', criacao)).toBeNull()
  })
  it('Trapaceiro Arcano não desmarca Mãos Mágicas e guarda a vaga dela', () => {
    expect(magiasTravadas('ladino', 'trapaceiro-arcano', 3, {})).toEqual({ 'maos-magicas': 'Trapaceiro Arcano' })
    const com = em('ladino', 3, 'trapaceiro-arcano', ['maos-magicas'])
    expect(motivoParaDesmarcar(com, 'maos-magicas', criacao)).toMatch(/Trapaceiro Arcano/)
    const sem = em('ladino', 3, 'trapaceiro-arcano', ['luz', 'mensagem'])
    expect(motivoParaMarcar(sem, 'consertar', criacao)).toMatch(/Mãos Mágicas/)
    expect(motivoParaMarcar(sem, 'maos-magicas', criacao)).toBeNull()
  })
})

describe('marcar, desmarcar e preparar por contexto', () => {
  it('truque não passa do limite', () => {
    const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar'])
    expect(alternarMagia(p, 'amizade').magias).toHaveLength(3)
    expect(motivoParaMarcar(p, 'amizade', criacao)).toMatch(/3 truques/)
  })
  it('conhecidas e grimório não passam do limite', () => {
    const bardo = em('bardo', 1, null, ['enfeiticar-pessoa', 'sono', 'curar-ferimentos', 'queda-suave'])
    expect(motivoParaMarcar(bardo, 'disfarcar-se', criacao)).toMatch(/4 magias conhecidas/)
    const mago = em('mago', 1, null, ['sono', 'queda-suave', 'escudo-arcano', 'alarme', 'misseis-magicos', 'salto'])
    expect(motivoParaMarcar(mago, 'enfeiticar-pessoa', criacao)).toMatch(/grimório/i)
  })
  it('círculo sem espaço e magia de outra lista são recusados', () => {
    expect(motivoParaMarcar(em('mago', 1), 'bola-de-fogo', criacao)).toMatch(/3º círculo/)
    expect(motivoParaMarcar(em('mago', 5), 'curar-ferimentos', criacao)).toMatch(/lista/)
  })
  it('criação: marca e desmarca à vontade', () => {
    const p = em('bardo', 3, 'conhecimento', ['luz', 'sono'])
    expect(motivoParaDesmarcar(p, 'luz', criacao)).toBeNull()
    expect(motivoParaDesmarcar(p, 'sono', criacao)).toBeNull()
  })
  it('na ficha não desmarca magia conhecida, mas desfaz a que acabou de marcar', () => {
    const p = em('bardo', 3, 'conhecimento', ['enfeiticar-pessoa', 'luz'])
    expect(motivoParaDesmarcar(p, 'enfeiticar-pessoa', ficha(p))).toMatch(/subir de nível/i)
    expect(motivoParaDesmarcar(p, 'luz', ficha(p))).toMatch(/truque/i)
    const mais = alternarMagia(p, 'sono', ficha(p))
    expect(motivoParaDesmarcar(mais, 'sono', ficha(p))).toBeNull()
  })
  it('ficha de mago: o grimório não perde magia', () => {
    const p = em('mago', 3, 'evocacao', ['sono'])
    expect(motivoParaDesmarcar(p, 'sono', ficha(p))).toMatch(/grimório/i)
  })
  it('ficha de clérigo: troca as magias da lista, mas não o truque', () => {
    const p = em('clerigo', 3, 'vida', ['luz', 'detectar-magia'])
    expect(motivoParaDesmarcar(p, 'detectar-magia', ficha(p))).toBeNull()
    expect(motivoParaDesmarcar(p, 'luz', ficha(p))).toMatch(/truque/i)
  })
  it('subida troca uma conhecida, não duas, e nenhum truque', () => {
    const p = em('bardo', 4, 'conhecimento', ['luz', 'enfeiticar-pessoa', 'sono'])
    const ctx = { tipo: 'nivel' as const, base: p.magias }
    const uma = alternarMagia(p, 'sono', ctx)
    expect(motivoParaDesmarcar(uma, 'enfeiticar-pessoa', ctx)).toMatch(/uma troca/i)
    expect(motivoParaDesmarcar(p, 'luz', ctx)).toMatch(/truque/i)
    const volta = alternarMagia(uma, 'sono', ctx)
    expect(motivoParaDesmarcar(volta, 'enfeiticar-pessoa', ctx)).toBeNull()
  })
  it('com a opção da campanha, a subida troca um truque, não dois', () => {
    const p = em('bardo', 4, 'conhecimento', ['luz', 'mensagem'])
    const ctx = { tipo: 'nivel' as const, base: p.magias, trocaDeTruque: true }
    const uma = alternarMagia(p, 'luz', ctx)
    expect(uma.magias).toHaveLength(1)
    expect(motivoParaDesmarcar(uma, 'mensagem', ctx)).toMatch(/um truque/i)
  })
  it('liberado pelo mestre: troca livre, mas sem passar do limite', () => {
    const p = { ...em('mago', 1, null, ['luz', 'mensagem', 'consertar']), liberacoes: { 'editar-magias': 1 } }
    expect(motivoParaDesmarcar(p, 'luz', ficha(p))).toBeNull()
    expect(motivoParaMarcar(p, 'amizade', ficha(p))).toMatch(/3 truques/)
  })
  it('excesso pode ser desmarcado só até o limite', () => {
    const p = em('mago', 1, null, ['luz', 'mensagem', 'consertar', 'amizade'])
    const menos = alternarMagia(p, 'amizade', ficha(p))
    expect(menos.magias).toHaveLength(3)
    expect(motivoParaDesmarcar(menos, 'luz', ficha(menos))).not.toBeNull()
  })
  it('preparar para no limite e desligar é livre', () => {
    const base = em('clerigo', 1, 'vida', [
      'detectar-magia',
      'santuario',
      'comando',
      'bencao',
      'curar-ferimentos',
      'escudo-da-fe',
      'detectar-veneno-e-doenca',
    ])
    const limite = limitesDeMagia(base).preparadas!
    let p = base
    for (const m of base.magias) p = alternarPreparada(p, m.id)
    expect(contagemDeMagias(p).preparadas).toBe(limite)
    const fora = p.magias.find((m) => !m.preparada)!
    const dentro = p.magias.find((m) => m.preparada)!
    expect(motivoParaPreparar(p, fora.id)).toMatch(/preparou/)
    expect(motivoParaPreparar(alternarPreparada(p, dentro.id), fora.id)).toBeNull()
  })
  it('uma arcana por círculo, e ela não se troca', () => {
    const p = em('bruxo', 11, 'corruptor', ['circulo-da-morte'])
    expect(motivoParaMarcar(p, 'portal-arcano', criacao)).toMatch(/Arcana Mística/)
    expect(motivoParaDesmarcar(p, 'circulo-da-morte', { tipo: 'nivel', base: p.magias })).toMatch(/Arcana Mística/)
  })
  it('Segredos Mágicos não passam do total', () => {
    const p = em('bardo', 6, 'conhecimento', ['bola-de-fogo', 'relampago'])
    expect(motivoParaMarcar(p, 'misseis-magicos', criacao)).toMatch(/Segredos Mágicos/)
  })
  it('magia marcada guarda o nível em que entrou', () => {
    expect(alternarMagia(em('mago', 3, 'evocacao'), 'sono').magias[0]).toEqual({ id: 'sono', preparada: true, aprendidaNo: 3 })
  })
})
