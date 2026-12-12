import { beforeEach, describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from './motor/criacao'
import { calcularFicha } from './motor/ficha'
import { magiasSempre } from './motor/magias'
import { escolhasPendentes, requisitosDoNivel } from './motor/progressao'
import { descarregarLivro, registrarLivro, type HabilidadeOpcionalDeLivro } from './registroDeLivros'
import type { Personagem } from './tipos'

// Dados inventados: o conteúdo de verdade dos livros fica só na nuvem.
const base: EscolhasDeCriacao = {
  nome: 'T', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'patrulheiro', antecedenteId: 'soldado',
  metodoAtributos: 'manual', atributosBase: { for: 12, des: 16, con: 14, int: 10, sab: 14, car: 8 },
  periciasEscolhidas: [], especializacoes: [], ferramentasEscolhidas: [], idiomasEscolhidos: [], equipamento: {},
}
const em = (nivel: number, emUso: string[] = [], escolhas: Record<string, string> = {}): Personagem => ({
  ...criarPersonagem(base), nivel, escolhasDeClasse: escolhas, opcionaisEmUso: emUso,
})

const troca: HabilidadeOpcionalDeLivro = {
  id: 'tce-opcional-teste-troca', nome: 'Troca inventada', nivel: 1, pagina: 1, resumo: 'x',
  mecanicas: [
    { nivel: 1, recurso: { id: 'tce-teste-marca', nome: 'Marca', recarga: 'longo', maximo: 'prof' } },
    { nivel: 1, extra: { nome: 'Dano da marca', valor: '1d{degrau(1,4,6,6)}' } },
  ],
  substitui: ['patrulheiro-inimigo', 'patrulheiro-maior', 'inimigoFavorito', 'inimigoFavoritoMaior'],
  tira: ['Dano contra inimigos favoritos'],
}
const magias: HabilidadeOpcionalDeLivro = {
  id: 'tce-opcional-teste-magias', nome: 'Magias inventadas', nivel: 3, pagina: 1, resumo: 'x',
  magiasSempre: { 3: ['falar-com-animais'], 5: ['sentido-bestial'], 9: ['magia-que-nao-existe'] },
  substitui: ['patrulheiro-consciencia'],
  escolhas: [{ id: 'periciaInventada', nivel: 3, pagina: 1, rotulo: 'Perícia', opcoes: [{ id: 'natureza', nome: 'Natureza', resumo: 'x' }] }],
  mecanicas: [{ nivel: 3, pericias: ['escolha:periciaInventada'] }],
}
const soTexto: HabilidadeOpcionalDeLivro = { id: 'tce-opcional-teste-texto', nome: 'Só texto', nivel: 2, pagina: 1, resumo: 'x' }

beforeEach(() => {
  descarregarLivro('tce')
  registrarLivro('tce', { habilidadesOpcionais: [{ classe: 'patrulheiro', habilidades: [troca, magias, soTexto] }] })
})

describe('regras opcionais de classe', () => {
  it('desligadas, a ficha fica igual à do livro básico', () => {
    const f = calcularFicha(em(6))
    expect(f.recursos.some((r) => r.id === 'tce-teste-marca')).toBe(false)
    expect(f.extras.some((x) => x.nome === 'Dano contra inimigos favoritos')).toBe(true)
    expect(f.habilidades.some((h) => h.id === 'patrulheiro-inimigo')).toBe(true)
    expect(escolhasPendentes(em(6)).map((e) => e.id)).toContain('inimigoFavorito')
  })

  it('em uso: faz as contas, tira o que substitui e não pede as escolhas trocadas', () => {
    const p = em(6, [troca.id])
    const f = calcularFicha(p)
    expect(f.recursos.find((r) => r.id === 'tce-teste-marca')).toMatchObject({ maximo: 3, recarga: 'longo' })
    expect(f.extras).toContainEqual({ nome: 'Dano da marca', valor: '1d6' })
    expect(f.extras.some((x) => x.nome === 'Dano contra inimigos favoritos')).toBe(false)
    expect(f.habilidades.some((h) => h.id === 'patrulheiro-inimigo' || h.id === 'patrulheiro-maior')).toBe(false)
    expect(escolhasPendentes(p).map((e) => e.id)).not.toContain('inimigoFavorito')
    expect(requisitosDoNivel('patrulheiro', 6, null, new Set(troca.substitui)).escolhas.map((e) => e.id)).not.toContain('inimigoFavoritoMaior')
  })

  it('magias sempre preparadas e escolhas da regra opcional, só a partir do nível dela', () => {
    expect(magiasSempre(em(2, [magias.id])).map((m) => m.id)).toEqual([])
    expect(magiasSempre(em(5, [magias.id])).map((m) => m.id)).toEqual(['falar-com-animais', 'sentido-bestial'])
    expect(escolhasPendentes(em(3, [magias.id])).map((e) => e.id)).toContain('periciaInventada')
    const f = calcularFicha(em(3, [magias.id], { periciaInventada: 'natureza' }))
    expect(f.pericias.find((x) => x.id === 'natureza')?.grau).toBe(1)
    expect(f.habilidades.some((h) => h.id === 'patrulheiro-consciencia')).toBe(false)
  })

  it('o registro guarda as contas e avisa magia que não existe', () => {
    descarregarLivro('tce')
    const r = registrarLivro('tce', { habilidadesOpcionais: [{ classe: 'patrulheiro', habilidades: [troca, magias, soTexto] }] })
    expect(r.ignorados).toEqual(['tce-opcional-teste-magias: magia magia-que-nao-existe não existe'])
    const f = calcularFicha(em(3, [soTexto.id]))
    expect(f.habilidades.find((h) => h.id === soTexto.id)?.opcional).toBe(true)
  })
})
