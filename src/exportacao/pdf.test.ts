import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { criarPersonagem } from '../regras/dnd5e/motor/criacao'
import { ModeloDiferente, preencherModelo } from './pdf'

// Modelo inventado só com alguns campos: o arquivo real nunca entra no repositório.
async function modeloDeTeste() {
  const doc = await PDFDocument.create()
  const pagina = doc.addPage()
  const form = doc.getForm()
  for (const [i, nome] of ['Nome do Personagem', 'Perícia - Furtividade', 'Classe & Nível'].entries()) {
    form.createTextField(nome).addToPage(pagina, { x: 20, y: 700 - i * 30, width: 150, height: 20 })
  }
  form.createCheckBox('Check Box -Perícia - Furtividade').addToPage(pagina, { x: 200, y: 700, width: 12, height: 12 })
  return doc.save()
}

describe('preencher o modelo de PDF', () => {
  it('escreve os campos que o modelo tem e ignora os que faltam', async () => {
    const p = criarPersonagem(
      {
        nome: 'Kael',
        conceito: '',
        jogador: '',
        racaId: 'humano',
        subracaId: null,
        classeId: 'ladino',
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
    const pronto = await preencherModelo(await modeloDeTeste(), p)
    const form = (await PDFDocument.load(pronto)).getForm()
    expect(form.getTextField('Nome do Personagem').getText()).toBe('Kael')
    expect(form.getTextField('Perícia - Furtividade').getText()).toBe('+7')
    expect(form.getCheckBox('Check Box -Perícia - Furtividade').isChecked()).toBe(true)
  })

  it('recusa um PDF editável de outro modelo, em vez de sair em branco', async () => {
    const doc = await PDFDocument.create()
    doc.getForm().createTextField('Campo0').addToPage(doc.addPage(), { x: 20, y: 700, width: 100, height: 20 })
    const p = criarPersonagem(
      {
        nome: 'Kael',
        conceito: '',
        jogador: '',
        racaId: 'humano',
        subracaId: null,
        classeId: 'ladino',
        antecedenteId: 'criminoso',
        metodoAtributos: 'padrao',
        atributosBase: { for: 8, des: 15, con: 13, int: 10, sab: 12, car: 14 },
        periciasEscolhidas: ['acrobacia', 'furtividade', 'percepcao', 'enganacao'],
        especializacoes: [],
        ferramentasEscolhidas: [],
        idiomasEscolhidos: [],
        equipamento: {},
      },
      new Date('2026-01-01T00:00:00Z'),
    )
    await expect(preencherModelo(await doc.save(), p)).rejects.toThrow(ModeloDiferente)
  })
})
