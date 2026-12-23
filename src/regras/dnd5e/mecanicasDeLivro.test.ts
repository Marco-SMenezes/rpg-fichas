import { beforeEach, describe, expect, it } from 'vitest'
import { TALENTO_POR_ID } from './dados/talentos'
import { criarPersonagem, type EscolhasDeCriacao } from './motor/criacao'
import { calcularFicha } from './motor/ficha'
import { descarregarLivro, registrarLivro, type SubclasseDeLivro } from './registroDeLivros'
import type { Personagem } from './tipos'

// Dados inventados: o conteúdo de verdade dos livros fica só na nuvem.
const base = (classeId: string): EscolhasDeCriacao => ({
  nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId, antecedenteId: 'soldado',
  metodoAtributos: 'manual', atributosBase: { for: 14, des: 14, con: 14, int: 16, sab: 12, car: 10 },
  periciasEscolhidas: [], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
})
const em = (classeId: string, nivel: number, subclasseId: string | null, escolhas: Record<string, string> = {}): Personagem => ({
  ...criarPersonagem(base(classeId)), nivel, subclasseId, escolhasDeClasse: escolhas,
})

const subclasse: SubclasseDeLivro = {
  classe: 'guerreiro', id: 'xge-caminho-inventado', nome: 'Caminho Inventado', pagina: 1, resumo: 'x', ferramentas: [],
  habilidades: [{ id: 'xge-caminho-inventado-a', nome: 'A', nivel: 3, pagina: 1, resumo: 'x' }],
  escolhas: [{ id: 'elementoInventado', nivel: 3, pagina: 1, rotulo: 'Elemento', opcoes: [{ id: 'gelo', nome: 'Gelo', resumo: 'x' }, { id: 'brasa', nome: 'Brasa', resumo: 'x' }] }],
  mecanicas: [
    { nivel: 3, recurso: { id: 'xge-impulso', nome: 'Impulso', recarga: 'curto', maximo: 'max(1,int)' } },
    { nivel: 3, extra: { nome: 'Golpe inventado', valor: '{degrau(3,1,10,2)}d6 + {prof}' } },
    { nivel: 3, iniciativa: 'int', deslocamento: { metros: 3 }, visaoNoEscuro: { metros: 18 } },
    { nivel: 7, se: { elementoInventado: 'gelo' }, resistenciasDano: ['frio'] },
    { nivel: 7, se: { elementoInventado: 'brasa' }, resistenciasDano: ['fogo'] },
    { nivel: 15, imunidades: ['frio'], ca: { bonus: 1, nome: 'Pele inventada' } },
    { nivel: 5, ate: 6, danoExtra: { nome: 'Golpe Inventado', expressao: '1d8', detalhe: 'Uma vez por turno, ao acertar com arma.' } },
    { nivel: 7, danoExtra: { nome: 'Golpe Inventado', expressao: '2d8', detalhe: 'Uma vez por turno, ao acertar com arma.' } },
    { nivel: 5, movimento: { tipo: 'escalada' } },
    { nivel: 5, movimento: { tipo: 'natacao', metros: 6 } },
    { nivel: 3, pericias: ['natureza'], idiomas: ['Primordial'], ferramentas: ['Ferramentas de ferreiro'] },
  ],
}

beforeEach(() => {
  descarregarLivro('xge')
  descarregarLivro('tce')
})

describe('mecânicas de livro na ficha', () => {
  it('subclasse: recurso, valor calculado, iniciativa, deslocamento, visão e proficiências', () => {
    expect(registrarLivro('xge', { subclasses: [subclasse] }).ignorados).toEqual([])
    const f = calcularFicha(em('guerreiro', 3, 'xge-caminho-inventado', { elementoInventado: 'gelo' }))
    expect(f.recursos.find((r) => r.id === 'xge-impulso')).toMatchObject({ maximo: 3, recarga: 'curto' })
    expect(f.extras).toContainEqual({ nome: 'Golpe inventado', valor: '1d6 + 2' })
    expect(f.iniciativa).toBe(2 + 3)
    expect(f.deslocamento).toBe(12)
    expect(f.visaoNoEscuro).toBe(18)
    expect(f.pericias.find((p) => p.id === 'natureza')?.grau).toBe(1)
    expect(f.proficiencias.idiomas).toContain('Primordial')
    expect(f.proficiencias.ferramentas).toContain('Ferramentas de ferreiro')
  })

  it('escalada, natação e voo: "igual ao deslocamento" ou metros fixos, só quando o nível chega', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const antes = calcularFicha(em('guerreiro', 3, 'xge-caminho-inventado', { elementoInventado: 'gelo' }))
    expect(antes.movimentos).toEqual([])
    const f = calcularFicha(em('guerreiro', 5, 'xge-caminho-inventado', { elementoInventado: 'gelo' }))
    expect(f.movimentos).toContainEqual({ tipo: 'escalada', metros: f.deslocamento })
    expect(f.movimentos).toContainEqual({ tipo: 'natacao', metros: 6 })
  })

  it('dano extra de livro entra na lista de danos extras, com a expressão do nível', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    const dano = (nivel: number) => calcularFicha(em('guerreiro', nivel, 'xge-caminho-inventado', { elementoInventado: 'gelo' })).danosExtras.find((d) => d.nome === 'Golpe Inventado')
    expect(dano(3)).toBeUndefined()
    expect(dano(5)?.expressao).toBe('1d8')
    expect(dano(7)?.expressao).toBe('2d8')
  })

  it('o nível e a escolha decidem o que vale; imunidade tira a resistência repetida', () => {
    registrarLivro('xge', { subclasses: [subclasse] })
    expect(calcularFicha(em('guerreiro', 6, 'xge-caminho-inventado', { elementoInventado: 'gelo' })).resistenciasDano).toEqual([])
    expect(calcularFicha(em('guerreiro', 7, 'xge-caminho-inventado', { elementoInventado: 'brasa' })).resistenciasDano).toEqual(['fogo'])
    const n15 = calcularFicha(em('guerreiro', 15, 'xge-caminho-inventado', { elementoInventado: 'gelo' }))
    expect(n15.imunidadesDano).toEqual(['frio'])
    expect(n15.resistenciasDano).toEqual([])
    expect(n15.extras).toContainEqual({ nome: 'Golpe inventado', valor: '2d6 + 5' })
    const n14 = calcularFicha(em('guerreiro', 14, 'xge-caminho-inventado', { elementoInventado: 'gelo' }))
    expect(n15.ca.valor).toBe(n14.ca.valor + 1)
  })

  it('mecânica com erro é ignorada e entra no relatório', () => {
    const r = registrarLivro('xge', {
      subclasses: [{ ...subclasse, mecanicas: [{ extra: { nome: 'Ruim', valor: '{alert(1)}' } }, { recurso: { id: 'x', nome: 'X', recarga: 'curto', maximo: 'prof' } }] }],
    })
    expect(r.ignorados).toHaveLength(1)
    const f = calcularFicha(em('guerreiro', 3, 'xge-caminho-inventado'))
    expect(f.extras.find((e) => e.nome === 'Ruim')).toBeUndefined()
    expect(f.recursos.find((x) => x.id === 'x')?.maximo).toBe(2)
  })

  it('talento: escolhas de perícia e idioma, contas e magia diária com contador', () => {
    registrarLivro('xge', {
      talentos: [{
        id: 'xge-talento-inventado', nome: 'Inventado', pagina: 1, resumo: 'x',
        escolhas: [{ id: 'pericia', rotulo: 'Perícia', tipo: 'pericia' }, { id: 'idioma', rotulo: 'Idioma', tipo: 'idioma' }],
        mecanicas: [{ pericias: ['escolha:pericia'], idiomas: ['escolha:idioma'], resistenciasDano: ['veneno'] }, { extra: { nome: 'CD inventada', valor: '{8+prof+int}' } }],
        magias: [{ id: 'passo-nebuloso', uso: 'diaria', atributo: 'int' }],
      }],
    })
    const t = TALENTO_POR_ID['xge-talento-inventado']!
    expect(t.escolhas?.map((e) => e.id)).toEqual(['pericia', 'idioma'])
    expect(t.escolhas?.[1]?.idioma).toBe(true)
    const p = em('guerreiro', 4, null)
    p.incrementos = [{ nivel: 4, aumentos: {}, talento: { id: 'xge-talento-inventado', escolhas: { pericia: 'arcanismo', idioma: 'Gigante' } } }]
    const f = calcularFicha(p)
    expect(f.pericias.find((x) => x.id === 'arcanismo')?.grau).toBe(1)
    expect(f.proficiencias.idiomas).toContain('Gigante')
    expect(f.resistenciasDano).toContain('veneno')
    expect(f.extras).toContainEqual({ nome: 'CD inventada', valor: '13' })
    expect(f.recursos.some((r) => r.id.startsWith('talento-xge-talento-inventado'))).toBe(true)
    expect(t.magias?.({})[0]).toMatchObject({ id: 'passo-nebuloso', uso: 'diaria', atributo: 'int' })
  })

  it('opção extra de classe (estilo de luta) com conta própria', () => {
    registrarLivro('tce', {
      opcoesExtras: [{
        classe: 'guerreiro', escolha: 'estiloDeLuta',
        opcoes: [{ id: 'tce-estilo-inventado', nome: 'Inventado', resumo: 'x', mecanicas: [{ extra: { nome: 'Soco inventado', valor: '1d6+{for}' } }] }],
      }],
    })
    const f = calcularFicha(em('guerreiro', 1, null, { estiloDeLuta: 'tce-estilo-inventado' }))
    expect(f.extras).toContainEqual({ nome: 'Soco inventado', valor: '1d6+2' })
  })
})

describe('PV fixos de mecânica de livro', () => {
  beforeEach(() => descarregarLivro('xge'))
  it('somam uma vez só, sem multiplicar pelo nível', () => {
    const r = registrarLivro('xge', {
      subclasses: [{ classe: 'guerreiro', id: 'xge-pv-fixo', nome: 'PV', pagina: 1, resumo: 'x', ferramentas: [], habilidades: [{ id: 'xge-pv-fixo-a', nome: 'A', nivel: 3, pagina: 1, resumo: 'x' }], mecanicas: [{ nivel: 3, pvFixo: 10 }] }],
    })
    expect(r.ignorados).toEqual([])
    const sem = calcularFicha(em('guerreiro', 8, null)).pvMaximo
    expect(calcularFicha(em('guerreiro', 8, 'xge-pv-fixo')).pvMaximo).toBe(sem + 10)
    expect(calcularFicha(em('guerreiro', 12, 'xge-pv-fixo')).pvMaximo - calcularFicha(em('guerreiro', 12, null)).pvMaximo).toBe(10)
  })
})
