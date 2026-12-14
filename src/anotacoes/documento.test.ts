import { describe, expect, it } from 'vitest'
import { paraDocumento, paraTexto } from './documento'

const volta = (t: string) => paraTexto(paraDocumento(t))

describe('texto ↔ documento do editor', () => {
  it('devolve o mesmo texto para o que o Tomo já guarda', () => {
    const casos = [
      '',
      'Uma linha simples',
      '# Título\n\nO **taverneiro** conhece *Brogar* e ***os dois***.',
      '- um\n- dois\n1. a\n2. b\n- [ ] caixa\n- [x] feita',
      'Mapa:\n![Mapa da mina](img:abc-1)\ndepois',
      '@Brogar bebeu em [[Taverna]] e lançou Bola de Fogo\n\n\nfim',
      '## ',
      '- ',
    ]
    for (const c of casos) expect(volta(c)).toBe(c)
  })

  it('monta blocos de lista, tarefas e imagem', () => {
    const doc = paraDocumento('- a\n- [x] b\n![m](img:i1)')
    expect(doc.content?.map((n) => n.type)).toEqual(['bulletList', 'taskList', 'imagem'])
    expect(doc.content?.[1]?.content?.[0]?.attrs).toEqual({ checked: true })
  })

  it('negrito com espaço na ponta não quebra a marcação', () => {
    const doc = paraDocumento('x')
    doc.content = [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'um ' },
          { type: 'text', text: 'forte ', marks: [{ type: 'bold' }] },
          { type: 'text', text: 'dia' },
        ],
      },
    ]
    expect(paraTexto(doc)).toBe('um **forte** dia')
  })
})
