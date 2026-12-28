import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buscarItem } from '../dados/equipamento'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from '../registroDeLivros'
import type { ItemInventario, Personagem } from '../tipos'
import { criarPersonagem } from './criacao'
import { escolhasPendentes } from './progressao'
import { calcularFicha } from './ficha'
import { vestir } from './recipientes'
import { danosExtrasDe, efeitoServeAoAtaque } from './habilidadesDeCombate'
import { talentosDe } from './talentos'

const BASE = criarPersonagem({
  escolhasDeClasse: {},
  nome: 't',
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
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
})
const item = (id: string, extra: Partial<ItemInventario> = {}): ItemInventario => {
  const c = buscarItem(id)!
  return { uid: `${id}-${Math.random()}`, itemId: id, nome: c.nome, quantidade: 1, peso: c.peso, equipado: true, notas: '', ...extra }
}
const mais = (bonus: number) => ({ magico: { raridade: 'raro' as const, sintonia: false, sintonizado: false, bonus } })
const ficha = (o: Partial<Personagem> = {}, estado: Partial<Personagem['estado']> = {}) =>
  calcularFicha({ ...BASE, nivel: 5, pvPorNivel: [6, 6, 6, 6], ...o, estado: { ...BASE.estado, ...estado } })
const danos = (f: ReturnType<typeof ficha>, nome: string) => f.ataques.filter((a) => a.nome === nome).map((a) => a.dano)

const classe = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    nome: id,
    pagina: 1,
    dadoDeVida: 10,
    resistencias: ['for', 'con'],
    armaduras: ['leve', 'media', 'pesada', 'escudo'],
    armas: { categorias: ['simples', 'marcial'], especificas: [] },
    ferramentas: [],
    pericias: { quantidade: 0, opcoes: [] },
    equipamentoFixo: [],
    equipamentoEscolhas: [],
    habilidades: [],
    niveisIncremento: [4],
    nivelSubclasse: 3,
    nomeSubclasse: 'S',
    ...extra,
  }) as unknown as ClasseDeLivro

const estilos = [
  {
    id: 'estiloDeLuta',
    nivel: 1,
    rotulo: 'Estilo',
    pagina: 1,
    opcoes: ['defensivo', 'combate-arremesso'].map((id) => ({ id, nome: id, resumo: 'r' })),
  },
]

beforeEach(() => {
  registrarLivro('phb24', {
    classes: [classe('guerreiro-24', { escolhas: estilos }), classe('bardo-24', { mecanicas: [{ nivel: 2, meiaProficiencia: {} }] })],
    talentos: [{ id: 'alerta-teste-24', nome: 'Alerta', pagina: 1, resumo: 'r', categoria: 'origem' }],
  } as never)
})
afterEach(() => descarregarLivro('phb24'))

describe('combinações de estilo, talento e item', () => {
  it('Defensivo (2024) soma +1 na CA com armadura', () => {
    const f = ficha({ classeId: 'guerreiro-24', edicao: '2024', escolhasDeClasse: { estiloDeLuta: 'defensivo' }, inventario: [item('cotaDeMalha')] })
    expect(f.ca.valor).toBe(17)
  })

  it('só uma armadura e um escudo contam: os melhores, sem somar os bônus dos outros', () => {
    expect(ficha({ inventario: [item('couro'), item('placas')] }).ca.valor).toBe(18)
    expect(ficha({ inventario: [item('cotaDeMalha'), item('couro', mais(3))] }).ca.valor).toBe(16)
    expect(ficha({ inventario: [item('cotaDeMalha'), item('escudo', mais(1)), item('escudo', mais(2))] }).ca.valor).toBe(20)
  })

  it('a troca de −5 por +10 de arma pesada não vale à distância; o bônus sem troca vale', () => {
    const arco = { propriedades: ['pesada'], tipoDano: 'perfurante', aDistancia: true, proficiente: true }
    expect(efeitoServeAoAtaque(arco, { armas: 'pesada', ataque: -5 })).toBe(false)
    expect(efeitoServeAoAtaque({ ...arco, aDistancia: false }, { armas: 'pesada', ataque: -5 })).toBe(true)
    expect(efeitoServeAoAtaque(arco, { armas: 'pesada' })).toBe(true)
  })

  it('Pau pra Toda Obra de 2024 não entra na iniciativa', () => {
    const f = ficha({ classeId: 'bardo-24', edicao: '2024' })
    expect(f.iniciativa).toBe(f.atributos.des.modificador)
  })

  it('a segunda arma do monge usa o dado de Artes Marciais', () => {
    const f = ficha({ classeId: 'monge', nivel: 17, pvPorNivel: Array(16).fill(5), inventario: [item('adaga'), item('adaga')] })
    expect(danos(f, 'Adaga (segunda arma)')).toEqual(['1d10', '1d10'])
  })

  it('Duelismo não soma com duas armas marcadas (Ambidestro)', () => {
    const duelista = { escolhasDeClasse: { estiloDeLuta: 'duelismo' }, inventario: [item('espadaLonga')] }
    const semMarca = ficha(duelista)
    const comAmbidestro = { ...duelista, incrementos: [{ nivel: 4, talento: { id: 'ambidestro', escolhas: {} } }] as never }
    expect(danos(semMarca, 'Espada longa')).toEqual(['1d8+5'])
    expect(danos(ficha(comAmbidestro, { duasArmas: true }), 'Espada longa')).toEqual(['1d8+3'])
  })

  it('antecedente antigo em ficha de 2024 pede um talento de Origem', () => {
    const p: Personagem = { ...BASE, classeId: 'guerreiro-24', edicao: '2024' }
    expect(escolhasPendentes(p).map((e) => e.id)).toContain('talentoDoAntigo')
    const escolhido = { ...p, escolhasDeClasse: { talentoDoAntigo: 'alerta-teste-24' } }
    expect(talentosDe(escolhido).map((t) => t.talento.id)).toContain('alerta-teste-24')
    expect(escolhasPendentes(BASE).map((e) => e.id)).not.toContain('talentoDoAntigo')
  })

  it('o estilo de arremesso ganha uma linha própria com +2 no dano', () => {
    const f = ficha({
      classeId: 'guerreiro-24',
      edicao: '2024',
      escolhasDeClasse: { estiloDeLuta: 'combate-arremesso' },
      inventario: [item('azagaia'), item('dardo')],
    })
    expect(danos(f, 'Azagaia')).toEqual(['1d6+2'])
    expect(danos(f, 'Azagaia (arremesso)')).toEqual(['1d6+4'])
    expect(danos(f, 'Dardo')).toEqual(['1d4+4'])
  })

  it('Marca do Caçador vale para quem estiver concentrado, e Bruxaria e Danação somam 1d6', () => {
    const extras = (classeId: string, concentracao: string) => danosExtrasDe({ classeId, nivel: 5, concentracao } as never).map((d) => d.expressao)
    expect(extras('bardo', 'marca-do-cacador')).toEqual(['1d6'])
    expect(extras('bruxo', 'bruxaria')).toEqual(['1d6'])
    expect(extras('bruxo-24', 'danacao-24')).toEqual(['1d6'])
  })
})

describe('vestir armadura', () => {
  it('vestir uma armadura tira a outra, sem mexer no escudo', () => {
    const lista = [item('couro'), item('placas', { equipado: false }), item('escudo')]
    expect(vestir(lista, lista[1]!.uid, true).map((i) => i.equipado)).toEqual([false, true, true])
    expect(vestir(lista, lista[0]!.uid, false).map((i) => i.equipado)).toEqual([false, false, true])
  })
})
