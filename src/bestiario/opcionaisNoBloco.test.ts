import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { camposDoPdf } from '../exportacao/camposDoPdf'
import { descarregarLivro, registrarLivro } from '../regras/dnd5e/registroDeLivros'
import { fichaParaBloco } from './blocoDaFicha'
import { gerarBloco, gerarPersonagem, refazerFicha, sortearPedido } from './fichaDoMestre'

const opcional = { id: 'teste-adversario', nome: 'Adversário de Teste', nivel: 1, pagina: 1, resumo: 'Troca o Inimigo Favorito.' }

beforeAll(() => {
  registrarLivro('tce', { habilidadesOpcionais: [{ classe: 'patrulheiro', habilidades: [{ ...opcional, substitui: ['patrulheiro-inimigo'] }] }] })
})
afterAll(() => descarregarLivro('tce'))

const pedido = () => sortearPedido({ edicao: '2014', racaId: 'humano', classeId: 'patrulheiro', nivel: 3 }, () => 0.5)
const patrulheiro = () => gerarPersonagem({ ...pedido(), nome: 'Rosa' }, () => 0.5)
const nomes = (t: { nome: string }[]) => t.map((x) => x.nome)

describe('regra opcional de livro só entra se estiver ligada', () => {
  it('no bloco do mestre', () => {
    const p = patrulheiro()
    expect(nomes(fichaParaBloco(p, { papel: 'npc' }).tracos)).not.toContain(opcional.nome)
    const ligada = nomes(fichaParaBloco({ ...p, opcionaisEmUso: [opcional.id] }, { papel: 'npc' }).tracos)
    expect(ligada).toContain(opcional.nome)
    expect(ligada).not.toContain('Inimigo Favorito')
  })

  it('no PDF exportado', () => {
    const p = patrulheiro()
    const texto = (x: typeof p) => camposDoPdf(x).texto['Características e Traços']
    expect(texto(p)).toContain('Inimigo Favorito')
    expect(texto(p)).not.toContain(opcional.nome)
    expect(texto({ ...p, opcionaisEmUso: [opcional.id] })).toContain(opcional.nome)
  })

  it('refazer tira a opcional que o bloco antigo tinha', () => {
    const m = gerarBloco({ ...pedido(), nome: 'Rosa' }, 'npc', () => 0.5)
    const sujo = { ...m, tracos: [...m.tracos, { nome: opcional.nome, texto: opcional.resumo }, { nome: 'Segredo', texto: 'à mão' }] }
    const novo = nomes(refazerFicha(sujo, pedido(), () => 0.5).tracos)
    expect(novo).not.toContain(opcional.nome)
    expect(novo).toContain('Segredo')
  })
})
