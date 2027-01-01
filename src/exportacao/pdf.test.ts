import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { criarPersonagem } from '../regras/dnd5e/motor/criacao'
import { ModeloDiferente, preencherFichaPropria, preencherModelo } from './pdf'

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

function criar(nome: string) {
  return criarPersonagem(
    {
      nome,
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

  it('símbolo que a letra do PDF não tem não derruba a exportação', async () => {
    const p = { ...criar('Kael ≤ →'), anotacoes: 'Vale se CA ≥ 15 → ataque' }
    const doc = await PDFDocument.create()
    const form = doc.getForm()
    form.createTextField('Nome do Personagem').addToPage(doc.addPage(), { x: 20, y: 700, width: 150, height: 20 })
    const pronto = await preencherModelo(await doc.save(), p)
    expect((await PDFDocument.load(pronto)).getForm().getTextField('Nome do Personagem').getText()).toBe('Kael <= ->')
  })

  it('o que não cabe nas caixas da página 1 continua na página 2', async () => {
    const doc = await PDFDocument.create()
    const form = doc.getForm()
    const pagina1 = doc.addPage()
    const pagina2 = doc.addPage()
    form.createTextField('Nome do Personagem').addToPage(pagina1, { x: 20, y: 700, width: 150, height: 20 })
    const equip = form.createTextField('Equipamento')
    equip.enableMultiline()
    equip.addToPage(pagina1, { x: 20, y: 400, width: 120, height: 60 })
    const tesouro = form.createTextField('Tesouro')
    tesouro.enableMultiline()
    tesouro.addToPage(pagina2, { x: 20, y: 400, width: 300, height: 200 })
    const inventario = Array.from({ length: 30 }, (_, i) => ({
      uid: `u${i}`,
      itemId: null,
      nome: `Item número ${i}`,
      quantidade: 1,
      peso: 1,
      equipado: false,
      notas: '',
    }))
    const p = { ...criar('Kael'), inventario }
    const pronto = await preencherModelo(await doc.save(), p)
    const f = (await PDFDocument.load(pronto)).getForm()
    const emEquipamento = f.getTextField('Equipamento').getText() ?? ''
    const emTesouro = f.getTextField('Tesouro').getText() ?? ''
    expect(emTesouro.startsWith('Equipamento (continuação):')).toBe(true)
    // Nenhum item some nem se repete.
    const todos = [...emEquipamento.split('\n'), ...emTesouro.split('\n').slice(1)]
    for (let i = 0; i < 30; i++) expect(todos.filter((l) => l === `Item número ${i}`)).toHaveLength(1)
  })

  it('campo do modelo com retângulo invertido volta ao normal e as linhas de magia ficam com a mesma letra', async () => {
    const doc = await PDFDocument.create()
    const form = doc.getForm()
    const pagina = doc.addPage()
    form.createTextField('Nome do Personagem').addToPage(pagina, { x: 20, y: 700, width: 150, height: 20 })
    form.createTextField('Preces e Truques 2').addToPage(pagina, { x: 30, y: 604, width: 174, height: -13 })
    const p = criar('Kael')
    const pronto = await preencherModelo(await doc.save(), p)
    const campo = (await PDFDocument.load(pronto)).getForm().getTextField('Preces e Truques 2')
    const r = campo.acroField.getWidgets()[0]!.getRectangle()
    expect(r.height).toBeGreaterThan(0)
    expect(r.y).toBeLessThan(604)
  })

  it('história muito longa não é cortada: continua em páginas novas', async () => {
    const passado = Array.from({ length: 2500 }, (_, i) => `p${i}`).join(' ')
    const base = criar('Kael')
    const p = { ...base, historia: { ...base.historia, passado } }
    const pronto = await PDFDocument.load(await preencherFichaPropria(p))
    expect(pronto.getPageCount()).toBeGreaterThan(3)
    const form = pronto.getForm()
    const partes = [form.getTextField('História do Personagem').getText() ?? '']
    for (let n = 1; form.getFieldMaybe(`Continuação ${n}`); n++) partes.push(form.getTextField(`Continuação ${n}`).getText() ?? '')
    const palavras = new Set(partes.join(' ').split(/\s+/))
    for (let i = 0; i < 2500; i++) expect(palavras.has(`p${i}`), `p${i}`).toBe(true)
  })

  it('ficha sem texto demais continua com 3 páginas', async () => {
    const pronto = await PDFDocument.load(await preencherFichaPropria(criar('Kael')))
    expect(pronto.getPageCount()).toBe(3)
  })
})
