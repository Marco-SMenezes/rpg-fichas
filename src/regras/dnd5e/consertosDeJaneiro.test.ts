import { describe, expect, it } from 'vitest'
import { criarPersonagem, periciasDosTalentos, type EscolhasDeCriacao } from './motor/criacao'
import { calcularFicha } from './motor/ficha'
import { aplicarDano, ajustarPV, curar, definirVidaTotal, motivoDeBloqueio, salvamentoContraMorte } from './motor/progressao'

const base: EscolhasDeCriacao = {
  nome: 'T',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'mago',
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 16, des: 12, con: 12, int: 16, sab: 10, car: 10 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

describe('vida', () => {
  const p = criarPersonagem(base)
  const max = p.estado.pvAtual
  it('cair a 0 PV marca Inconsciente e voltar a ter PV tira, do 1º ao 20º nível', () => {
    for (let nivel = 1; nivel <= 20; nivel++) {
      const n = { ...p, nivel }
      const caido = aplicarDano(n, max)
      expect(caido.estado.condicoes).toContain('inconsciente')
      expect(curar(caido, 1).estado.condicoes).not.toContain('inconsciente')
      expect(salvamentoContraMorte(caido, 20).estado.condicoes).not.toContain('inconsciente')
    }
  })
  it('cura acima do máximo se perde; o total digitado acima dele vira temporário', () => {
    expect(ajustarPV(p, 5).estado).toMatchObject({ pvAtual: max, pvTemporario: 0 })
    expect(definirVidaTotal(p, max + 3).estado).toMatchObject({ pvAtual: max, pvTemporario: 3 })
  })
})

describe('invocações de maldição', () => {
  const o = { id: 'xge-maldicao-enlouquecedora', nome: 'M', resumo: '', nivelMinimo: 5 }
  it('pedem Bruxaria, a Lâmina Maldita ou o Sinal de Mau Agouro', () => {
    expect(motivoDeBloqueio(o, 5, {}, [], 'infero')).not.toBeNull()
    expect(motivoDeBloqueio(o, 5, {}, ['bruxaria'], 'infero')).toBeNull()
    expect(motivoDeBloqueio(o, 5, {}, [], 'xge-bruxo-lamina-maldita')).toBeNull()
    expect(motivoDeBloqueio(o, 5, { invocacao1: 'Sinal de Mau Agouro' }, [], 'infero')).toBeNull()
  })
})

describe('arma versátil', () => {
  it('não mostra o dano de duas mãos com escudo', () => {
    const p = criarPersonagem({ ...base, classeId: 'guerreiro' })
    const item = (uid: string, itemId: string) => ({ uid, itemId, nome: itemId, quantidade: 1, peso: 1, equipado: true, notas: '' })
    const espada = { ...p, inventario: [item('e', 'espadaLonga')] }
    expect(calcularFicha(espada).ataques[0]!.danoVersatil).not.toBeNull()
    expect(calcularFicha({ ...espada, inventario: [...espada.inventario, item('s', 'escudo')] }).ataques[0]!.danoVersatil).toBeNull()
  })
})

describe('talento na criação', () => {
  it('sem talento, nenhuma perícia a mais', () => {
    expect(periciasDosTalentos(base)).toEqual([])
  })
})
