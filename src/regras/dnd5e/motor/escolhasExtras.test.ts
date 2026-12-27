/** Escolhas que dependem de outra escolha ou de um talento (bruxo e Tasha), com o valor do livro. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MAGIA_POR_ID } from '../dados/magias'
import { descarregarLivro, registrarLivro, type DadosDoLivro } from '../registroDeLivros'
import { usarLivroDeTeste } from '../testes/livroDeTeste'
import type { Personagem } from '../tipos'
import { criarEmNivel, escolhasPendentes } from './progressao'
import { calcularFicha, estilosDeLuta } from './ficha'
import { magiasDeTalentos, magiasSempre } from './magias'
import { talentosDe } from './talentos'

const talento = (id: string, extra: object = {}) => ({ id, nome: id, pagina: 1, resumo: '.', ...extra })

beforeAll(() => {
  usarLivroDeTeste()
  registrarLivro('tce', {
    talentos: [
      talento('tce-iniciado-combate'),
      talento('tce-adepto-mistico'),
      talento('tce-adepto-metamagia'),
      talento('t-origem', { categoria: 'origem', escolhas: [{ id: 'pericia', rotulo: 'Perícia', tipo: 'pericia' }] }),
    ],
  } as unknown as DadosDoLivro)
})
afterAll(() => descarregarLivro('tce'))

const ficha = (classeId: string, escolhasDeClasse: Record<string, string>, talentos: string[] = []): Personagem => {
  const p = criarEmNivel(
    {
      nome: 'T',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId,
      antecedenteId: 'acolito',
      metodoAtributos: 'manual',
      atributosBase: { for: 16, des: 10, con: 14, int: 10, sab: 10, car: 18 },
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: ['Anão', 'Élfico'],
      equipamento: {},
    },
    [],
  )
  return {
    ...p,
    nivel: 4,
    escolhasDeClasse,
    incrementos: talentos.map((id) => ({ nivel: 4, aumentos: {}, talento: { id, escolhas: {} } })),
  }
}
const pendente = (p: Personagem, id: string) => escolhasPendentes(p).find((e) => e.id === id)
const ritual = Object.values(MAGIA_POR_ID).find((m) => m.ritual && m.nivel === 1)!

describe('Livro de Segredos Antigos (LdJ p. 61)', () => {
  const escolhas = { pacto: 'tomo', invocacao1: 'Livro de Segredos Antigos' }

  it('pede dois rituais de 1º nível de qualquer classe', () => {
    const opcoes = pendente(ficha('bruxo', escolhas), 'ritualDoLivro1')!.opcoes
    expect(pendente(ficha('bruxo', escolhas), 'ritualDoLivro2')).toBeDefined()
    expect(opcoes.every((o) => MAGIA_POR_ID[o.id]!.ritual && MAGIA_POR_ID[o.id]!.nivel === 1)).toBe(true)
  })

  it('o ritual escolhido entra na ficha só como ritual', () => {
    const p = ficha('bruxo', { ...escolhas, ritualDoLivro1: ritual.id })
    expect(magiasDeTalentos(p)).toContainEqual(expect.objectContaining({ magia: ritual, uso: 'ritual', atributo: 'car' }))
  })

  it('sem a invocação não há o que escolher', () => {
    expect(pendente(ficha('bruxo', { pacto: 'tomo' }), 'ritualDoLivro1')).toBeUndefined()
  })
})

describe('bruxo de 2024', () => {
  it('Pacto do Tomo: os dois rituais ficam sempre preparados e trocam no descanso', () => {
    const p = ficha('bruxo', { invocacao1: 'pacto-tomo', ritualDoLivro1: ritual.id })
    expect(magiasSempre(p)).toContainEqual(ritual)
    expect(calcularFicha(p).trocas).toContainEqual(expect.objectContaining({ id: 'ritualDoLivro1', quando: 'curto' }))
  })

  it('Pacto da Lâmina: a arma escolhida ataca com Carisma e tem proficiência', () => {
    const p = ficha('bruxo', { invocacao1: 'pacto-lamina', armaDoPacto: 'espadaLonga' })
    p.inventario = [{ uid: 'a', itemId: 'espadaLonga', nome: 'Espada longa', quantidade: 1, peso: 1.5, equipado: true, notas: '' }]
    const ataque = calcularFicha(p).ataques.find((a) => a.nome.startsWith('Espada longa'))!
    expect(ataque.bonusAtaque).toBe(4 + 2)
  })

  it('Lições dos Grandes Antigos: dá um talento de origem com as escolhas dele', () => {
    const invocacao = { invocacao1: 'licoes-grandes-antigos' }
    expect(pendente(ficha('bruxo', invocacao), 'talentoDasLicoes')!.opcoes.map((o) => o.id)).toContain('t-origem')
    const p = ficha('bruxo', { ...invocacao, talentoDasLicoes: 't-origem' })
    expect(pendente(p, 'licoes.pericia')).toBeDefined()
    expect(talentosDe({ ...p, escolhasDeClasse: { ...p.escolhasDeClasse, 'licoes.pericia': 'arcanismo' } })).toContainEqual(
      expect.objectContaining({ escolhas: { pericia: 'arcanismo' } }),
    )
  })
})

describe('talentos do Tasha (p. 79-80)', () => {
  it('Iniciado em Combate: o estilo escolhido entra na conta', () => {
    const p = ficha('guerreiro', { estiloDeLuta: 'defesa' }, ['tce-iniciado-combate'])
    const opcoes = pendente(p, 'estiloDeLuta9')!.opcoes.map((o) => o.id)
    expect(opcoes).toContain('arquearia')
    expect(estilosDeLuta({ ...p, escolhasDeClasse: { estiloDeLuta9: 'arquearia' } })).toContain('arquearia')
  })

  it('Adepto Místico: quem não é bruxo só vê invocação sem pré-requisito, e ela vale', () => {
    const p = ficha('mago', {}, ['tce-adepto-mistico'])
    const opcoes = pendente(p, 'invocacao9')!.opcoes.map((o) => o.id)
    expect(opcoes).toContain('Influência Enganadora')
    expect(opcoes).not.toContain('Passo Ascendente')
    expect(opcoes).not.toContain('Lâmina Sedenta')
    const pericias = calcularFicha({ ...p, escolhasDeClasse: { invocacao9: 'Influência Enganadora' } }).pericias
    expect(pericias.find((x) => x.id === 'enganacao')!.grau).toBeGreaterThan(0)
  })

  it('Adepto de Metamagia: pede duas opções', () => {
    const p = ficha('mago', {}, ['tce-adepto-metamagia'])
    expect(pendente(p, 'metamagia8')!.opcoes.length).toBeGreaterThan(5)
    expect(pendente(p, 'metamagia9')).toBeDefined()
  })
})
