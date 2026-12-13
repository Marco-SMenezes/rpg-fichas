import { afterEach, describe, expect, it } from 'vitest'
import { obterClasse } from './dados'
import { MAGIAS } from './dados/magias'
import { criarPersonagem } from './motor/criacao'
import { magiasSempre } from './motor/magias'
import { maestriaEscolhida } from './maestrias'
import { descarregarLivro, registrarLivro, type ClasseDeLivro } from './registroDeLivros'

const classe = (extra: Partial<ClasseDeLivro> = {}): ClasseDeLivro =>
  ({
    id: 'classe-teste',
    nome: 'Classe de Teste',
    pagina: 1,
    dadoDeVida: 10,
    resistencias: ['for', 'con'],
    armaduras: ['leve'],
    armas: { categorias: ['simples'], especificas: [] },
    ferramentas: [],
    pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
    equipamentoFixo: [],
    equipamentoEscolhas: [],
    habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: 1, resumo: 'Faz algo.' }],
    niveisIncremento: [4, 6, 8, 12, 14, 16],
    nivelSubclasse: 3,
    nomeSubclasse: 'Subclasse',
    ...extra,
  }) as ClasseDeLivro

afterEach(() => descarregarLivro('phb24'))

describe('classe de livro com mecânicas (Ataque Extra e afins)', () => {
  it('as mecânicas viram contas da classe: ataques por ação por nível', () => {
    const r = registrarLivro('phb24', {
      classes: [
        classe({
          mecanicas: [
            { nivel: 5, ataquesPorAcao: 2 },
            { nivel: 11, ataquesPorAcao: 3 },
            { nivel: 20, ataquesPorAcao: 4 },
          ],
        }),
      ],
    })
    expect(r.classes).toBe(1)
    const c = obterClasse('classe-teste')
    expect(c.ataquesPorAcao?.(4)).toBe(1)
    expect(c.ataquesPorAcao?.(5)).toBe(2)
    expect(c.ataquesPorAcao?.(11)).toBe(3)
    expect(c.ataquesPorAcao?.(20)).toBe(4)
  })

  it('mecânica mal formada vai para o relatório e o resto da classe entra', () => {
    const r = registrarLivro('phb24', { classes: [classe({ mecanicas: [{ nivel: 5, voar: true } as never, { nivel: 5, ataquesPorAcao: 2 }] })] })
    expect(r.classes).toBe(1)
    expect(r.ignorados).toHaveLength(1)
    expect(obterClasse('classe-teste').ataquesPorAcao?.(5)).toBe(2)
  })
})

describe('Especialização de classe de livro', () => {
  it('a classe guarda os níveis de Especialização e a criação/progressão os enxergam', () => {
    registrarLivro('phb24', { classes: [classe({ especializacao: [{ nivel: 1, quantidade: 2 }, { nivel: 6, quantidade: 2 }] })] })
    const c = obterClasse('classe-teste')
    expect(c.especializacao?.find((e) => e.nivel === 1)?.quantidade).toBe(2)
    expect(c.especializacao?.find((e) => e.nivel === 6)?.quantidade).toBe(2)
  })
})

describe('Maestria em arma escolhida na classe', () => {
  it('vale a arma marcada em qualquer escolha "maestria…" da classe', () => {
    registrarLivro('phb24', { maestrias: { adaga: 'agil', espadaLonga: 'drenar' } })
    const p = { escolhasDeClasse: { maestria1: 'adaga', maestria2: 'espadaLonga' } }
    expect(maestriaEscolhida('adaga', p)?.id).toBe('agil')
    expect(maestriaEscolhida('espadaLonga', p)?.id).toBe('drenar')
    expect(maestriaEscolhida('machadinha', p)).toBeNull()
  })
})

describe('classe de livro com magias preparadas por tabela', () => {
  it('lê o número de magias preparadas direto da tabela, nível a nível', () => {
    registrarLivro('phb24', {
      classes: [classe({ conjuracao: { tipo: 'completo', atributo: 'car' }, preparadasPorNivel: [4, 5, 6, 7], truques: [2, 2, 2, 3] })],
    })
    const m = obterClasse('classe-teste').magias
    const ctx = (nivel: number) => ({ nivel, mod: { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 3 }, proficiencia: 2 }) as never
    expect(m?.preparadas?.(ctx(1))).toBe(4)
    expect(m?.preparadas?.(ctx(4))).toBe(7)
    expect(m?.truques?.[3]).toBe(3)
  })
})

describe('subclasse de livro conjuradora (terço de conjurador)', () => {
  it('lê magias preparadas e truques da tabela da subclasse', () => {
    registrarLivro('phb24', {
      classes: [classe()],
      subclasses: [
        {
          classe: 'classe-teste',
          id: 'sub-conjuradora',
          nome: 'Sub Conjuradora',
          pagina: 1,
          resumo: 'Conjura.',
          ferramentas: [],
          habilidades: [{ nivel: 3, id: 'sc1', nome: 'Conjuração', pagina: 1, resumo: 'Conjura.' }],
          conjuracao: { tipo: 'terco', atributo: 'int' },
          preparadasPorNivel: [0, 0, 3, 4, 4],
          truques: [0, 0, 2, 2, 2],
        },
      ],
    })
    const s = obterClasse('classe-teste').subclasses.find((x) => x.id === 'sub-conjuradora')!
    expect(s.conjuracao?.tipo).toBe('terco')
    const ctx = (nivel: number) => ({ nivel, mod: { for: 0, des: 0, con: 0, int: 2, sab: 0, car: 0 }, proficiencia: 2 }) as never
    expect(s.magias?.preparadas?.(ctx(3))).toBe(3)
    expect(s.magias?.preparadas?.(ctx(4))).toBe(4)
    expect(s.magias?.truques?.[2]).toBe(2)
  })
})

describe('magias sempre preparadas da própria classe', () => {
  it('entram pelo nível e não contam no limite; magia inexistente vai para o relatório', () => {
    const [a, b] = [MAGIAS[0]!.id, MAGIAS[1]!.id]
    const r = registrarLivro('phb24', { classes: [classe({ magiasSempre: { 1: [a], 5: [b, 'magia-que-nao-existe-24'] } })] })
    expect(r.ignorados).toEqual(['classe-teste: magia magia-que-nao-existe-24 não existe'])
    const p = criarPersonagem({
      nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'classe-teste', antecedenteId: 'soldado',
      metodoAtributos: 'manual', atributosBase: { for: 14, des: 14, con: 14, int: 16, sab: 12, car: 10 },
      periciasEscolhidas: ['atletismo', 'percepcao'], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
    })
    expect(magiasSempre({ ...p, nivel: 4 }).map((m) => m.id)).toEqual([a])
    expect(magiasSempre({ ...p, nivel: 5 }).map((m) => m.id).sort()).toEqual([a, b].sort())
  })

  it('aceita magia que vem no mesmo livro da classe', () => {
    const nova = { ...MAGIAS[0]!, id: 'magia-do-mesmo-livro-24', nome: 'Magia do Mesmo Livro' }
    const r = registrarLivro('phb24', { magias: [nova], classes: [classe({ magiasSempre: { 1: ['magia-do-mesmo-livro-24'] } })] })
    expect(r.ignorados).toEqual([])
    expect((obterClasse('classe-teste') as { magiasSempre?: Record<number, string[]> }).magiasSempre).toEqual({ 1: ['magia-do-mesmo-livro-24'] })
  })
})
