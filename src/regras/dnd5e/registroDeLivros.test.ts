import { beforeEach, describe, expect, it } from 'vitest'
import { obterClasse } from './dados'
import { MAGIAS } from './dados/magias'
import { descarregarLivro, livrosCarregados, registrarLivro } from './registroDeLivros'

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
    expect(livrosCarregados()).toEqual(['xge'])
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
    expect(livrosCarregados()).toEqual([])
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
    expect(MAGIAS[0]!.classes).toContain('artifice')
    descarregarLivro('xge')
    expect(MAGIAS).toHaveLength(total)
    expect(MAGIAS[0]!.classes).toEqual(classesAntes)
  })
})
