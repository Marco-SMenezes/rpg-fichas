import { expect, test } from '@playwright/test'
import { campanha, ligarNuvem } from './nuvem-simulada'

const CAIXA = /O combate dá XP sozinho/

test.describe('XP automático: a opção da campanha', () => {
  test('criar com XP ligado', async ({ page }) => {
    const nuvem = await ligarNuvem(page)
    await page.goto('#/campanhas')
    await page.getByRole('button', { name: 'Criar campanha' }).click()
    const form = page.getByRole('dialog', { name: 'Criar campanha' }).locator('form')
    await form.getByLabel('Nome', { exact: true }).fill('Sombras de Phandalin')
    await form.getByRole('checkbox', { name: CAIXA }).check()
    await expect(form.getByText('Não dá para desligar depois.')).toBeVisible()
    await form.getByRole('button', { name: 'Criar como mestre' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sombras de Phandalin' })).toBeVisible()
    expect(nuvem.tabela('campanhas')).toEqual([expect.objectContaining({ nome: 'Sombras de Phandalin', xp_automatico: true })])
  })

  test('a caixa só aparece em D&D 5e', async ({ page }) => {
    const nuvem = await ligarNuvem(page)
    await page.goto('#/campanhas')
    await page.getByRole('button', { name: 'Criar campanha' }).click()
    const form = page.getByRole('dialog', { name: 'Criar campanha' }).locator('form')
    const caixa = form.getByRole('checkbox', { name: CAIXA })
    await caixa.check()
    await form.getByRole('combobox').selectOption('personalizada')
    await expect(caixa).toHaveCount(0)
    // Voltar para D&D 5e: a caixa reaparece desmarcada.
    await form.getByRole('combobox').selectOption('dnd5e')
    await expect(caixa).not.toBeChecked()
    await form.getByRole('combobox').selectOption('personalizada')
    await form.getByLabel('Nome', { exact: true }).fill('Mesa livre')
    await form.getByRole('button', { name: 'Criar como mestre' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Mesa livre' })).toBeVisible()
    expect(nuvem.tabela('campanhas')[0].xp_automatico).toBe(false)
  })

  test('ligada, não dá para desligar', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [campanha({ id: 'c-xp', xp_automatico: true })] })
    await page.goto('#/c/c-xp')
    await page.getByRole('button', { name: 'Editar campanha' }).click()
    const janela = page.getByRole('dialog', { name: 'Editar campanha' })
    await expect(janela.getByText('O XP automático está ligado e não desliga.')).toBeVisible()
    await expect(janela.getByRole('checkbox', { name: CAIXA })).toHaveCount(0)
  })

  test('desligada, o mestre pode ligar depois', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [campanha({ id: 'c-xp' })] })
    await page.goto('#/c/c-xp')
    await page.getByRole('button', { name: 'Editar campanha' }).click()
    const janela = page.getByRole('dialog', { name: 'Editar campanha' })
    await janela.getByRole('checkbox', { name: CAIXA }).click()
    await expect(janela.getByText('O XP automático está ligado e não desliga.')).toBeVisible()
    expect(nuvem.tabela('campanhas')[0].xp_automatico).toBe(true)
  })
})
