import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { calcularFicha } from '../src/regras/dnd5e/motor/ficha'
import { guardarFichaLivre, guardarFichas, guerreiro } from './fichas'

const thorin = { ...guerreiro(5), id: 'thorin', nome: 'Thorin Pedrafunda' }
const bruna = { ...guerreiro(1), id: 'bruna', nome: 'Bruna da Muralha' }
bruna.estado = { ...bruna.estado, pvAtual: 3 }

const grupo = (page: Page) => page.getByRole('navigation', { name: 'Fichas' })
const membro = (page: Page, nome: string) => grupo(page).getByRole('button', { name: new RegExp(nome) })
const resumo = (page: Page) => page.getByRole('article')

test.describe('lista de personagens em grupo', () => {
  test.beforeEach(async ({ page }) => {
    await guardarFichas(page, [thorin, bruna])
    await guardarFichaLivre(page)
    await page.goto('#/')
  })

  test('o primeiro já vem escolhido, e escolher outro mostra o resumo dele com vida e CA', async ({ page }) => {
    await expect(membro(page, 'Thorin Pedrafunda')).toHaveAttribute('aria-current', 'true')
    await expect(resumo(page).getByRole('heading', { name: 'Thorin Pedrafunda' })).toBeVisible()

    await membro(page, 'Bruna da Muralha').click()
    await expect(membro(page, 'Bruna da Muralha')).toHaveAttribute('aria-current', 'true')
    await expect(membro(page, 'Thorin Pedrafunda')).not.toHaveAttribute('aria-current', 'true')
    const f = calcularFicha(bruna)
    await expect(resumo(page).getByRole('heading', { name: 'Bruna da Muralha' })).toBeVisible()
    await expect(resumo(page)).toContainText(`3 / ${f.pvMaximo}`)
    await expect(resumo(page)).toContainText(String(f.ca.valor))
  })

  test('exportar uma ficha de D&D baixa direto o PDF editável do Tomo, preenchido', async ({ page }) => {
    const baixando = page.waitForEvent('download')
    await resumo(page).getByRole('button', { name: 'Exportar' }).click()
    const download = await baixando
    expect(download.suggestedFilename()).toBe('thorin-pedrafunda.pdf')
    const form = (await PDFDocument.load(readFileSync((await download.path())!))).getForm()
    expect(form.getTextField('Nome do Personagem').getText()).toBe('Thorin Pedrafunda')
    expect(form.getTextField('Classe & Nível').getText()).toContain('5')
  })

  test('com um modelo A-d.pdf escolhido no aparelho, a exportação usa o modelo; dá para voltar à ficha do Tomo', async ({ page }) => {
    // Modelo inventado só com um campo: o PDF de verdade nunca entra no repositório.
    const doc = await PDFDocument.create()
    doc.getForm().createTextField('Nome do Personagem').addToPage(doc.addPage(), { x: 20, y: 700, width: 150, height: 20 })
    const modelo = Buffer.from(await doc.save())

    await page.getByRole('button', { name: 'Arquivos' }).click()
    await page.getByRole('menuitem', { name: 'Usar o modelo A-d.pdf' }).click()
    const escolhendo = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Escolher o PDF' }).click()
    await (await escolhendo).setFiles({ name: 'modelo.pdf', mimeType: 'application/pdf', buffer: modelo })
    await expect(page.getByText('Modelo guardado')).toBeVisible()

    const baixando = page.waitForEvent('download')
    await resumo(page).getByRole('button', { name: 'Exportar' }).click()
    const form = (await PDFDocument.load(readFileSync((await (await baixando).path())!))).getForm()
    expect(form.getFields()).toHaveLength(1)

    await page.getByRole('button', { name: 'Arquivos' }).click()
    await page.getByRole('menuitem', { name: 'Voltar à ficha do Tomo' }).click()
    const outro = page.waitForEvent('download')
    await resumo(page).getByRole('button', { name: 'Exportar' }).click()
    const propria = (await PDFDocument.load(readFileSync((await (await outro).path())!))).getForm()
    expect(propria.getFields().length).toBeGreaterThan(300)
  })

  test('"Abrir ficha" leva à ficha do escolhido', async ({ page }) => {
    await membro(page, 'Bruna da Muralha').click()
    await resumo(page).getByRole('link', { name: 'Abrir ficha' }).click()
    await expect(page).toHaveURL(/#\/p\/bruna/)
  })

  test('duplicar e excluir continuam no resumo', async ({ page }) => {
    await resumo(page).getByRole('button', { name: 'Duplicar' }).click()
    await expect(grupo(page).getByRole('listitem')).toHaveCount(4)
    await membro(page, 'Bruna da Muralha').click()
    await resumo(page).getByRole('button', { name: 'Excluir Bruna da Muralha' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click()
    await expect(membro(page, 'Bruna da Muralha')).toHaveCount(0)
  })

  test('a ficha personalizada entra no grupo e abre o resumo neutro', async ({ page }) => {
    await membro(page, 'Agente Rocha').click()
    await expect(resumo(page)).toContainText('Ficha personalizada · Modelo básico')
    await expect(resumo(page)).not.toHaveClass(/resumo--dnd/)
    await expect(resumo(page).getByRole('link', { name: 'Abrir ficha' })).toHaveAttribute('href', /livre-1/)
  })

  test('as fichas vêm separadas por sistema, e o filtro mostra um sistema só', async ({ page }) => {
    await expect(grupo(page).getByRole('heading', { name: 'D&D 5e' })).toBeVisible()
    await expect(grupo(page).getByRole('heading', { name: 'Modelo básico' })).toBeVisible()
    const filtro = grupo(page).getByRole('group', { name: 'Sistema' })
    await expect(filtro.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')

    await filtro.getByRole('button', { name: 'D&D 5e' }).click()
    await expect(membro(page, 'Agente Rocha')).toHaveCount(0)
    await expect(membro(page, 'Thorin Pedrafunda')).toBeVisible()
    await expect(grupo(page).getByRole('heading')).toHaveCount(0)

    await filtro.getByRole('button', { name: 'Modelo básico' }).click()
    await expect(membro(page, 'Thorin Pedrafunda')).toHaveCount(0)
    await expect(membro(page, 'Agente Rocha')).toHaveAttribute('aria-current', 'true')
    await expect(resumo(page)).toContainText('Ficha personalizada · Modelo básico')

    // O filtro fica lembrado ao voltar à lista.
    await page.goto('#/dados')
    await page.goto('#/')
    await expect(grupo(page).getByRole('group', { name: 'Sistema' }).getByRole('button', { name: 'Modelo básico' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('a ficha personalizada mostra seus campos e tem duplicar, exportar e excluir', async ({ page }) => {
    await membro(page, 'Agente Rocha').click()
    for (const rotulo of ['Vida', 'Esforço', 'Nível', 'Defesa', 'Força']) await expect(resumo(page).getByText(rotulo, { exact: true })).toBeVisible()

    const baixando = page.waitForEvent('download')
    await resumo(page).getByRole('button', { name: 'Exportar' }).click()
    expect((await baixando).suggestedFilename()).toMatch(/\.json$/)

    await resumo(page).getByRole('button', { name: 'Duplicar' }).click()
    await expect(membro(page, 'Agente Rocha \\(cópia\\)')).toBeVisible()

    await membro(page, 'Agente Rocha \\(cópia\\)').click()
    await resumo(page).getByRole('button', { name: 'Excluir Agente Rocha (cópia)' }).click()
    await expect(page.getByRole('dialog', { name: 'Excluir ficha' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click()
    await expect(membro(page, 'Agente Rocha \\(cópia\\)')).toHaveCount(0)
    await expect(membro(page, 'Agente Rocha')).toHaveCount(1)
    const salvas = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:fichaslivres:v1') ?? '[]'))
    expect(salvas).toHaveLength(1)
  })

  test('a escolha fica lembrada ao voltar à lista', async ({ page }) => {
    await membro(page, 'Bruna da Muralha').click()
    await page.goto('#/dados')
    await page.goto('#/')
    await expect(membro(page, 'Bruna da Muralha')).toHaveAttribute('aria-current', 'true')
  })
})

test('com um sistema só, não há filtro nem títulos', async ({ page }) => {
  await guardarFichas(page, [thorin, bruna])
  await page.goto('#/')
  await expect(membro(page, 'Bruna da Muralha')).toBeVisible()
  await expect(grupo(page).getByRole('group', { name: 'Sistema' })).toHaveCount(0)
  await expect(grupo(page).getByRole('heading')).toHaveCount(0)
})

test('no celular, o resumo fica abaixo da lista', async ({ page }, info) => {
  test.skip(info.project.name !== 'celular', 'só no celular')
  await guardarFichas(page, [thorin, bruna])
  await page.goto('#/')
  const lista = await grupo(page).boundingBox()
  const painel = await resumo(page).boundingBox()
  expect(painel!.y).toBeGreaterThan(lista!.y + lista!.height)
})
