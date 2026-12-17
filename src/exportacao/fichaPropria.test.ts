import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { criarPersonagem } from '../regras/dnd5e/motor/criacao'
import type { Personagem } from '../regras/dnd5e/tipos'
import { camposDoPdf } from './camposDoPdf'
import { preencherFichaPropria } from './pdf'

function ficha(classeId: string, nome = 'Kael'): Personagem {
  return criarPersonagem(
    {
      nome,
      conceito: '',
      jogador: 'Marco',
      racaId: 'humano',
      subracaId: null,
      classeId,
      antecedenteId: 'criminoso',
      metodoAtributos: 'padrao',
      atributosBase: { for: 8, des: 15, con: 13, int: 10, sab: 12, car: 14 },
      periciasEscolhidas: ['acrobacia', 'furtividade', 'percepcao', 'enganacao'],
      especializacoes: ['furtividade', 'percepcao'],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: [],
      equipamento: {},
    },
    new Date('2026-01-01T00:00:00Z'),
  )
}

describe('ficha editável própria do Tomo', () => {
  it('tem todos os campos que a ficha do Tomo preenche e sai com os valores', async () => {
    const p = { ...ficha('ladino'), anotacoes: 'Vale se CA ≥ 15 → ataque' }
    const pronto = await preencherFichaPropria(p)
    const doc = await PDFDocument.load(pronto)
    expect(doc.getPageCount()).toBe(3)
    const form = doc.getForm()
    const { texto, marcadas } = camposDoPdf(p)
    for (const nome of Object.keys(texto)) {
      expect(form.getFieldMaybe(nome), `campo "${nome}" não existe na ficha própria`).toBeDefined()
    }
    for (const nome of marcadas) expect(form.getCheckBox(nome).isChecked(), nome).toBe(true)
    expect(form.getTextField('Nome do Personagem').getText()).toBe('Kael')
    expect(form.getTextField('Perícia - Furtividade').getText()).toBe('+7')
    expect(form.getTextField('Características & Traços Adicionais').getText()).toContain('CA >= 15 -> ataque')
  })

  it('fichas de conjurador e personagens com nome comprido exportam sem erro', async () => {
    for (const classe of ['mago', 'clerigo', 'bardo']) {
      const p = ficha(classe, 'Aurelianus Maximilianus de Valdoria-Montenegro Terceiro')
      const form = (await PDFDocument.load(await preencherFichaPropria(p))).getForm()
      const { texto } = camposDoPdf(p)
      for (const nome of Object.keys(texto)) expect(form.getFieldMaybe(nome), nome).toBeDefined()
    }
  })
})
