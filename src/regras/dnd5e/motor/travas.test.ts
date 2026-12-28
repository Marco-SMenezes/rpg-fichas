import { calcularFicha } from './ficha'
import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import { alternarMagia, alternarPreparada, contagemDeMagias, limitesDeMagia, magiasDisponiveis, magiasValidas } from './magias'
import { criarEmNivel, magiasTravadas, requisitosDoNivel, subirDeNivel, type EscolhasDeNivel } from './progressao'
import type { Personagem } from '../tipos'
import { temLiberacao } from '../../liberacoes'
import { aplicarRecadoDeNivel } from './xp'
import {
  circulosDeArcana,
  copiarParaGrimorio,
  custoDaCopia,
  motivoParaCopiar,
  excessoDeCirculo,
  excessos,
  foraDaEscola,
  limiteDoGrimorio,
  limitesPorCirculo,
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

describe('círculo pelo caminho dos níveis', () => {
  it('mago do 3º: duas magias de 2º no grimório, a terceira não', () => {
    const p = em('mago', 3, 'evocacao', ['alterar-se', 'arrombar'])
    expect(excessoDeCirculo(p)).toEqual([])
    expect(motivoParaMarcar(p, 'aura-magica-de-nystul', criacao)).toMatch(/2º círculo/)
    expect(motivoParaMarcar(p, 'sono', criacao)).toBeNull()
  })
  it('mago do 13º: dos 30 do grimório, o máximo de cada círculo ou mais', () => {
    const p = em('mago', 13, 'evocacao', ['alterar-se', 'sono'])
    expect(limitesPorCirculo(p).map((x) => [x.circulo, x.tem, x.maximo])).toEqual([
      [2, 1, 22],
      [3, 0, 18],
      [4, 0, 14],
      [5, 0, 10],
      [6, 0, 6],
      [7, 0, 2],
    ])
    expect(limitesPorCirculo(em('clerigo', 13, 'vida'))).toEqual([])
  })
  it('bardo do 3º: uma nova e uma trocada', () => {
    const p = em('bardo', 3, 'conhecimento', ['arrombar', 'cativar'])
    expect(motivoParaMarcar(p, 'despedacar', criacao)).toMatch(/2º círculo/)
  })
  it('cópia não conta e clérigo não tem essa conta', () => {
    const base = em('mago', 3, 'evocacao', ['alterar-se', 'arrombar', 'aura-magica-de-nystul'])
    expect(excessoDeCirculo(base)).toEqual([{ circulo: 2, tem: 3, maximo: 2 }])
    const copiada = { ...base, magias: base.magias.map((m, i) => (i === 0 ? { ...m, copiada: true } : m)) }
    expect(excessoDeCirculo(copiada)).toEqual([])
    expect(excessoDeCirculo(em('clerigo', 3, 'vida', ['augurio', 'auxilio', 'silencio']))).toEqual([])
  })
})

describe('subida de nível confere tudo', () => {
  /** Escolhas válidas para o próximo nível da ficha. */
  const passo = (p: Personagem, extra: Partial<EscolhasDeNivel> = {}): EscolhasDeNivel => ({
    pv: requisitosDoNivel(p.classeId, p.nivel + 1, p.subclasseId).pvMedio,
    incremento: { con: 2 },
    ...extra,
  })
  const bardo = () => em('bardo', 4, 'conhecimento', ['luz', 'mensagem', 'enfeiticar-pessoa', 'sono'])
  const sem = (p: Personagem, ...ids: string[]) => p.magias.filter((m) => !ids.includes(m.id))
  const com = (lista: Personagem['magias'], ...ids: string[]) => [...lista, ...ids.map((id) => ({ id, preparada: true }))]

  it('troca uma magia conhecida e aplica as novas magias', () => {
    const p = bardo()
    const novo = subirDeNivel(p, passo(p, { novasMagias: com(sem(p, 'sono'), 'queda-suave') }))
    expect(novo.magias.map((m) => m.id)).toEqual(['luz', 'mensagem', 'enfeiticar-pessoa', 'queda-suave'])
    expect(novo.magias.at(-1)!.aprendidaNo).toBe(5)
  })
  it('duas trocas não passam', () => {
    const p = bardo()
    const novas = com(sem(p, 'sono', 'enfeiticar-pessoa'), 'queda-suave', 'disfarcar-se')
    expect(() => subirDeNivel(p, passo(p, { novasMagias: novas }))).toThrow(/uma troca/i)
  })
  it('truque só troca com a opção da campanha, e um só', () => {
    const p = bardo()
    const um = com(sem(p, 'luz'), 'consertar')
    expect(() => subirDeNivel(p, passo(p, { novasMagias: um }))).toThrow(/truque/i)
    expect(subirDeNivel(p, passo(p, { novasMagias: um, trocaDeTruque: true })).magias.map((m) => m.id)).toContain('consertar')
    const dois = com(sem(p, 'luz', 'mensagem'), 'consertar', 'amizade')
    expect(() => subirDeNivel(p, passo(p, { novasMagias: dois, trocaDeTruque: true }))).toThrow(/um truque/i)
  })
  it('magia nova de círculo sem espaço não passa', () => {
    const p = bardo()
    expect(() => subirDeNivel(p, passo(p, { novasMagias: com(sem(p, 'sono'), 'porta-dimensional') }))).toThrow(/círculo/)
  })
  it('ficha acima do limite sobe, mantém tudo e não ganha magia na categoria cheia', () => {
    const p = em('mago', 3, 'evocacao', ['luz', 'mensagem', 'consertar', 'amizade', 'ilusao-menor'])
    expect(subirDeNivel(p, passo(p)).magias).toHaveLength(5)
    expect(() => subirDeNivel(p, passo(p, { novasMagias: com(p.magias, 'espirro-acido') }))).toThrow(/truques/)
  })
  it('Cavaleiro Arcano não troca magia da escola por uma de fora', () => {
    const p = em('guerreiro', 4, 'cavaleiro-arcano', ['escudo-arcano', 'alarme', 'misseis-magicos'])
    const fora = com(sem(p, 'alarme'), 'sono')
    expect(() => subirDeNivel(p, passo(p, { incremento: undefined, novasMagias: fora }))).toThrow(/abjuração/)
    const dentro = com(sem(p, 'alarme'), 'armadura-arcana')
    expect(subirDeNivel(p, passo(p, { incremento: undefined, novasMagias: dentro })).nivel).toBe(5)
  })
  it('subclasse de outra classe e especialização repetida ou sem proficiência não passam', () => {
    const mago = em('mago', 1)
    expect(() => subirDeNivel(mago, passo(mago, { incremento: undefined, subclasseId: 'campeao' }))).toThrow(/subclasse|arquétipo/i)
    const ladino = criarEmNivel(
      {
        ...base('ladino'),
        periciasEscolhidas: ['furtividade', 'percepcao', 'acrobacia', 'enganacao'],
        especializacoes: ['furtividade', 'percepcao'],
      },
      [],
    )
    const seis = { ...ladino, nivel: 5, subclasseId: 'ladrao' }
    expect(() => subirDeNivel(seis, passo(seis, { incremento: undefined, especializacoes: ['furtividade', 'acrobacia'] }))).toThrow(/especializa/i)
    expect(() => subirDeNivel(seis, passo(seis, { incremento: undefined, especializacoes: ['historia', 'acrobacia'] }))).toThrow(/proficiência/i)
  })
})

describe('cópia no grimório (LdJ p. 114)', () => {
  const mago = (po: number, subclasseId = 'abjuracao') => ({
    ...em('mago', 5, subclasseId),
    liberacoes: { 'copiar-magia': 1 },
    moedas: { pc: 0, pp: 0, pe: 0, po, pl: 0 },
  })
  it('custo: 50 po e 2 h por círculo, metade na escola', () => {
    expect(custoDaCopia(mago(0), 'bola-de-fogo')).toEqual({ po: 150, horas: 6 })
    expect(custoDaCopia(mago(0, 'evocacao'), 'bola-de-fogo')).toEqual({ po: 75, horas: 3 })
  })
  it('copiar gasta ouro e uma liberação, e não conta no grimório', () => {
    const c = copiarParaGrimorio(mago(200), 'bola-de-fogo')
    expect(c.moedas.po).toBe(50)
    expect(temLiberacao(c, 'copiar-magia')).toBe(false)
    expect(c.magias).toEqual([{ id: 'bola-de-fogo', preparada: true, copiada: true, aprendidaNo: 5 }])
    expect(contagemDeMagias(c).grimorio).toBe(0)
  })
  it('recusa sem liberação, sem ouro, círculo alto ou repetida', () => {
    expect(motivoParaCopiar({ ...mago(200), liberacoes: {} }, 'bola-de-fogo')).toMatch(/mestre/)
    expect(motivoParaCopiar(mago(100), 'bola-de-fogo')).toMatch(/50 po/)
    expect(motivoParaCopiar(mago(9000), 'portal-arcano')).toMatch(/6º círculo/)
    const ja = copiarParaGrimorio(mago(900), 'bola-de-fogo')
    expect(motivoParaCopiar({ ...ja, liberacoes: { 'copiar-magia': 1 } }, 'bola-de-fogo')).toMatch(/já está/i)
    expect(copiarParaGrimorio(mago(100), 'bola-de-fogo').magias).toEqual([])
  })
})

describe('recados de liberação', () => {
  const recado = (id: number, liberacao: string) => ({ id, xp: null, liberar: null, liberacao })
  it('o mesmo recado conta uma vez; dois recados contam duas', () => {
    const um = aplicarRecadoDeNivel(em('mago', 5), recado(7, 'copiar-magia')).ficha
    expect(aplicarRecadoDeNivel(um, recado(7, 'copiar-magia')).ficha.liberacoes).toEqual({ 'copiar-magia': 1 })
    expect(aplicarRecadoDeNivel(um, recado(8, 'copiar-magia')).ficha.liberacoes).toEqual({ 'copiar-magia': 2 })
  })
  it('chave desconhecida não muda a ficha nem é reconhecida', () => {
    expect(aplicarRecadoDeNivel(em('mago', 5), recado(9, 'coisa-nova'))).toMatchObject({ mudou: false, reconhecido: false })
  })
})

describe('truques que não vêm da tabela da classe', () => {
  const alto = (classeId: string): Personagem => ({
    ...em(classeId, 1, null, ['luz', 'mensagem', 'consertar']),
    racaId: 'elfo',
    subracaId: 'elfo-alto',
  })

  it('o alto elfo que usa a lista de mago tem mais um (LdJ p. 24)', () => {
    expect(limitesDeMagia(alto('mago')).truques).toBe(4)
    expect(motivoParaMarcar(alto('mago'), 'amizade', { tipo: 'criacao' })).toBeNull()
    expect(excessos({ ...alto('mago'), magias: [...alto('mago').magias, { id: 'amizade', preparada: true }] })).toEqual([])
  })

  it('o alto elfo de outra classe também ganha o truque, e só ele vem da lista de mago (LdJ p. 24)', () => {
    expect(limitesDeMagia(alto('clerigo')).truques).toBe(limitesDeMagia(em('clerigo', 1)).truques! + 1)
    expect(motivoParaMarcar(alto('clerigo'), 'raio-de-fogo', { tipo: 'criacao' })).toBeNull()
    // Sem conjuração de classe, a ficha ganha o bloco de magias para o truque, com Inteligência.
    expect(limitesDeMagia(alto('guerreiro')).truques).toBe(1)
    expect(calcularFicha(alto('guerreiro')).conjuracao).toMatchObject({ atributo: 'int', espacos: [] })
  })

  it('o Pacto do Tomo dá mais três, a partir do 3º nível (LdJ p. 59)', () => {
    const tomo = (nivel: number): Personagem => ({ ...em('bruxo', nivel, 'corruptor'), escolhasDeClasse: { pacto: 'tomo' } })
    expect(limitesDeMagia(tomo(3)).truques).toBe(limitesDeMagia(em('bruxo', 3, 'corruptor')).truques! + 3)
    expect(limitesDeMagia(tomo(2)).truques).toBe(limitesDeMagia(em('bruxo', 2, 'corruptor')).truques)
  })
})

describe('liberação e aba com a versão antiga do app', () => {
  const recado = { id: 41, xp: null, liberar: null, liberacao: 'copiar-magia' }

  it('o id anotado pela versão antiga (que não conhece liberação) não impede a entrega', () => {
    const marcada = { ...em('mago', 5), ajustesDeNivelAplicados: [41] }
    const r = aplicarRecadoDeNivel(marcada, recado)
    expect(r).toMatchObject({ mudou: true, reconhecido: true })
    expect(r.ficha.liberacoes).toEqual({ 'copiar-magia': 1 })
    expect(aplicarRecadoDeNivel(r.ficha, recado).mudou).toBe(false)
  })
})
