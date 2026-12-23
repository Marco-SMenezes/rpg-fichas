import { beforeEach, describe, expect, it } from 'vitest'
import { obterClasse } from './dados'
import { espacosDeMagia } from './dados/magia'
import { MAGIAS, MAGIA_POR_ID } from './dados/magias'
import { TALENTOS, TALENTO_POR_ID } from './dados/talentos'
import { faltaRacaDoTalento } from './motor/progressao'
import { descarregarLivro, livrosCarregados, registrarLivro } from './registroDeLivros'
import type { Atributo, PericiaId } from './tipos'

const sub = (id: string, classe = 'barbaro') => ({
  classe,
  id,
  nome: 'Caminho de Teste',
  pagina: 9,
  resumo: 'Resumo próprio.',
  ferramentas: [],
  habilidades: [{ nivel: 3, id: `${id}-a`, nome: 'Habilidade', pagina: 9, resumo: 'Faz algo.' }],
})

beforeEach(() => descarregarLivro('xge'))

describe('registro de livros', () => {
  it('acrescenta subclasses à classe com a fonte do livro', () => {
    const antes = obterClasse('barbaro').subclasses.length
    const r = registrarLivro('xge', { subclasses: [sub('xge-teste')] })
    expect(r.subclasses).toBe(1)
    const s = obterClasse('barbaro').subclasses.find((x) => x.id === 'xge-teste')
    expect(s?.fonte).toBe('xge')
    expect(s?.habilidades[0]?.fonte).toBe('xge')
    expect(obterClasse('barbaro').subclasses.length).toBe(antes + 1)
    expect(livrosCarregados().filter((l) => l !== 'phb14')).toEqual(['xge'])
  })

  it('registrar de novo troca a versão anterior, sem duplicar', () => {
    registrarLivro('xge', { subclasses: [sub('xge-teste')] })
    registrarLivro('xge', { subclasses: [sub('xge-teste'), sub('xge-outro')] })
    expect(obterClasse('barbaro').subclasses.filter((x) => x.fonte === 'xge')).toHaveLength(2)
  })

  it('descarregar tira só o que veio do livro', () => {
    const antes = obterClasse('barbaro').subclasses.length
    registrarLivro('xge', { subclasses: [sub('xge-teste')] })
    descarregarLivro('xge')
    expect(obterClasse('barbaro').subclasses).toHaveLength(antes)
    expect(livrosCarregados().filter((l) => l !== 'phb14')).toEqual([])
  })

  it('ignora o que não serve: classe desconhecida, id repetido do livro-base, subclasse sem habilidades', () => {
    const base = obterClasse('barbaro').subclasses[0]!.id
    const r = registrarLivro('xge', {
      subclasses: [sub('xge-a', 'inexistente'), sub(base), { ...sub('xge-b'), habilidades: [] }],
    })
    expect(r.subclasses).toBe(0)
    expect(r.ignorados).toHaveLength(3)
  })

  it('acrescenta magias do livro e novas classes à lista de magias antigas', () => {
    const total = MAGIAS.length
    const nenhuma = MAGIAS[0]!
    const classesAntes = [...nenhuma.classes]
    registrarLivro('xge', {
      magias: [
        {
          id: 'xge-magia-teste',
          nome: 'Magia de Teste',
          nivel: 1,
          escola: 'evocação',
          ritual: false,
          concentracao: false,
          tempo: '1 ação',
          alcance: '9 metros',
          componentes: 'V, S',
          duracao: 'Instantânea',
          classes: ['mago'],
          pagina: 150,
          resumo: 'Faz algo.',
        },
      ],
      listasExtras: { [nenhuma.id]: ['artifice'] },
    })
    expect(MAGIAS).toHaveLength(total + 1)
    expect(MAGIAS.find((m) => m.id === 'xge-magia-teste')?.fonte).toBe('xge')
    expect(MAGIA_POR_ID['xge-magia-teste']?.fonte).toBe('xge')
    expect(MAGIAS[0]!.classes).toContain('artifice')
    descarregarLivro('xge')
    expect(MAGIAS).toHaveLength(total)
    expect(MAGIA_POR_ID['xge-magia-teste']).toBeUndefined()
    expect(MAGIAS[0]!.classes).toEqual(classesAntes)
  })

  it('acrescenta talentos do livro, com +1 fixo ou à escolha, e os tira ao descarregar', () => {
    const total = TALENTOS.length
    const r = registrarLivro('xge', {
      talentos: [
        { id: 'xge-fixo', nome: 'Talento Fixo', pagina: 74, resumo: 'Faz algo.', aumento: ['con'] },
        { id: 'xge-escolha', nome: 'Talento à Escolha', pagina: 75, resumo: 'Faz outra coisa.', aumento: ['for', 'des'] },
        { id: 'xge-texto', nome: 'Só Texto', pagina: 75, resumo: 'Sem números.', requisito: { texto: 'Anão', racas: ['anao'] } },
      ],
    })
    expect(r.talentos).toBe(3)
    expect(TALENTOS).toHaveLength(total + 3)
    const fixo = TALENTO_POR_ID['xge-fixo']!
    expect(fixo.fonte).toBe('xge')
    expect(fixo.efeitos?.({}).aumentos).toEqual({ con: 1 })
    const escolha = TALENTO_POR_ID['xge-escolha']!
    expect(escolha.escolhas?.[0]?.opcoes({}).map((o) => o.id)).toEqual(['for', 'des'])
    expect(escolha.efeitos?.({ atributo: 'des' }).aumentos).toEqual({ des: 1 })
    expect(escolha.efeitos?.({ atributo: 'car' }).aumentos).toBeUndefined()
    expect(TALENTO_POR_ID['xge-texto']!.efeitos).toBeUndefined()
    descarregarLivro('xge')
    expect(TALENTOS).toHaveLength(total)
    expect(TALENTO_POR_ID['xge-fixo']).toBeUndefined()
  })

  it('recusa talento com id do livro-base ou atributo desconhecido, sem estragar o original', () => {
    const original = TALENTO_POR_ID['sortudo']
    const r = registrarLivro('xge', {
      talentos: [
        { id: 'sortudo', nome: 'Outro', pagina: 1, resumo: 'x' },
        { id: 'xge-ruim', nome: 'Ruim', pagina: 1, resumo: 'x', aumento: ['forca' as never] },
      ],
    })
    expect(r.talentos).toBe(0)
    expect(r.ignorados).toHaveLength(2)
    descarregarLivro('xge')
    expect(TALENTO_POR_ID['sortudo']).toBe(original)
  })

  it('talento do livro leva as vantagens bem formadas e descarta as malformadas', () => {
    registrarLivro('xge', {
      talentos: [
        { id: 'xge-vant', nome: 'Com Vantagem', pagina: 1, resumo: 'x', vantagens: [{ em: 'teste', pericias: ['furtividade'], contra: 'esconder-se' }, { em: 'ataque' }] },
        { id: 'xge-sem', nome: 'Sem', pagina: 1, resumo: 'x', vantagens: 'sim' },
      ],
    })
    expect(TALENTO_POR_ID['xge-vant']!.vantagens).toEqual([{ em: 'teste', pericias: ['furtividade'], contra: 'esconder-se' }])
    expect(TALENTO_POR_ID['xge-sem']!.vantagens).toBeUndefined()
  })

  it('talento racial só serve para a raça ou sub-raça do pré-requisito', () => {
    registrarLivro('xge', {
      talentos: [{ id: 'xge-drow', nome: 'Drow', pagina: 74, resumo: 'x', requisito: { texto: 'Elfo (drow)', racas: ['elfo-drow'] } }],
    })
    const t = TALENTO_POR_ID['xge-drow']!
    expect(faltaRacaDoTalento(t, 'elfo', 'elfo-drow')).toBeNull()
    expect(faltaRacaDoTalento(t, 'elfo', 'elfo-alto')).toBe('Requer Elfo (drow).')
    expect(faltaRacaDoTalento(t, 'anao', null)).toBe('Requer Elfo (drow).')
  })
})

describe('classe, opções e regras opcionais vindas de livro', () => {
  beforeEach(() => descarregarLivro('tce'))

  const classe = {
    id: 'tce-teste',
    nome: 'Classe de Teste',
    pagina: 9,
    dadoDeVida: 8,
    resistencias: ['con', 'int'] as Atributo[],
    armaduras: ['leve' as const],
    armas: { categorias: ['simples' as const], especificas: [] },
    ferramentas: [],
    pericias: { quantidade: 2, opcoes: ['arcanismo', 'historia'] as PericiaId[] },
    equipamentoFixo: [],
    equipamentoEscolhas: [],
    habilidades: [{ nivel: 1, id: 'tce-teste-a', nome: 'Primeira', pagina: 9, resumo: 'Faz algo.' }],
    niveisIncremento: [4, 8, 12, 16, 19],
    nivelSubclasse: 3,
    nomeSubclasse: 'Especialidade',
    conjuracao: { tipo: 'artifice' as const, atributo: 'int' as const },
    preparadas: { atributo: 'int' as const, divisor: 2 },
    truques: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4],
    series: [{ prefixo: 'truque-teste', rotulo: 'Opção', pagina: 9, niveis: [2, 2, 6], opcoes: [{ id: 'x', nome: 'X', resumo: 'x' }] }],
    recursos: [
      { id: 'lampejo', nome: 'Lampejo', recarga: 'longo' as const, detalhe: 'x', pagina: 9, apartirDe: 7, atributo: 'int' as const },
      { id: 'itens', nome: 'Itens', recarga: 'longo' as const, detalhe: 'x', pagina: 9, porNivel: [0, 2, 2, 2, 2, 3, 3] },
    ],
    extras: [{ nome: 'Itens com infusão', porNivel: ['', '2', '2'] }],
  }
  const ctx = (nivel: number) => ({ nivel, proficiencia: 2, mod: { for: 0, des: 0, con: 0, int: 3, sab: 0, car: 0 }, escolhas: {} })

  it('monta a classe com as contas das tabelas, e descarregar tira a classe', () => {
    const r = registrarLivro('tce', { classes: [classe], subclasses: [sub('tce-sub', 'tce-teste')] })
    expect(r.classes).toBe(1)
    expect(r.subclasses).toBe(1)
    const c = obterClasse('tce-teste')
    expect(c.fonte).toBe('tce')
    expect(c.subclasses.map((s) => s.id)).toEqual(['tce-sub'])
    expect(c.magias?.preparadas?.(ctx(5))).toBe(5)
    expect(c.magias?.truques?.[9]).toBe(3)
    expect(c.escolhas?.map((e) => e.id)).toEqual(['truque-teste1', 'truque-teste2', 'truque-teste3'])
    expect(c.recursos?.(ctx(6)).map((x) => [x.id, x.maximo])).toEqual([['itens', 3]])
    expect(c.recursos?.(ctx(7)).map((x) => [x.id, x.maximo])).toEqual([['lampejo', 3], ['itens', 3]])
    expect(c.extras?.(ctx(1))).toEqual([])
    expect(c.extras?.(ctx(2))).toEqual([{ nome: 'Itens com infusão', valor: '2' }])
    descarregarLivro('tce')
    expect(obterClasse('tce-teste').nome).toBe('Classe de livro (carregando)')
  })

  it('espaços do artífice: metade do nível arredondada para cima, já no 1º nível', () => {
    expect(espacosDeMagia('artifice', 1)).toEqual([2])
    expect(espacosDeMagia('artifice', 5)).toEqual([4, 2])
    expect(espacosDeMagia('artifice', 9)).toEqual([4, 3, 2])
    expect(espacosDeMagia('artifice', 20)).toEqual([4, 3, 3, 3, 2])
  })

  it('opções novas entram em todas as vagas da série uma vez só e saem ao descarregar', () => {
    const vagas = () => obterClasse('guerreiro').subclasses.flatMap((s) => s.escolhas ?? []).filter((e) => e.id.startsWith('manobra'))
    const antes = vagas()[0]!.opcoes.length
    registrarLivro('tce', { opcoesExtras: [{ classe: 'guerreiro', escolha: 'manobra', opcoes: [{ id: 'tce-nova', nome: 'Nova', resumo: 'x' }] }] })
    expect(vagas().every((e) => e.opcoes.filter((o) => o.id === 'tce-nova').length === 1)).toBe(true)
    expect(vagas()[0]!.opcoes.find((o) => o.id === 'tce-nova')?.fonte).toBe('tce')
    registrarLivro('tce', { opcoesExtras: [{ classe: 'guerreiro', escolha: 'estiloDeLuta', opcoes: [{ id: 'tce-estilo', nome: 'Estilo', resumo: 'x' }] }] })
    expect(vagas()[0]!.opcoes).toHaveLength(antes)
    const estilos = [...(obterClasse('guerreiro').escolhas ?? []), ...obterClasse('guerreiro').subclasses.flatMap((s) => s.escolhas ?? [])].filter((e) =>
      e.id.startsWith('estiloDeLuta'),
    )
    expect(estilos.length).toBeGreaterThan(1)
    expect(estilos.every((e) => e.opcoes.some((o) => o.id === 'tce-estilo'))).toBe(true)
    descarregarLivro('tce')
    expect(estilos.every((e) => !e.opcoes.some((o) => o.id === 'tce-estilo'))).toBe(true)
  })

  it('regra opcional entra como habilidade opcional da classe e sai ao descarregar', () => {
    const antes = obterClasse('patrulheiro').habilidades.length
    registrarLivro('tce', {
      habilidadesOpcionais: [{ classe: 'patrulheiro', habilidades: [{ nivel: 1, id: 'tce-opcional', nome: 'Opcional', pagina: 56, resumo: 'x' }] }],
    })
    const h = obterClasse('patrulheiro').habilidades.find((x) => x.id === 'tce-opcional')
    expect(h).toMatchObject({ fonte: 'tce', opcional: true })
    descarregarLivro('tce')
    expect(obterClasse('patrulheiro').habilidades).toHaveLength(antes)
  })
})
