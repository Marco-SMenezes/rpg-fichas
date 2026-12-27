import { expect, test } from '@playwright/test'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('Inventário: busca no catálogo, notas e arma na mochila', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const f = guerreiro(1)
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.locator('.abas-ficha__aba', { hasText: 'Inventário' }).first().click()

  await page.getByRole('button', { name: 'Adicionar item' }).click()
  await page.getByLabel('Buscar').fill('rapieira')
  await page.getByRole('button', { name: 'Rapieira' }).click()
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()

  const linha = page.locator('.item', { hasText: 'Rapieira' })
  await expect(linha).toBeVisible()
  await linha.getByText('Descrição e mais').click()
  await linha.getByLabel('Notas de Rapieira').fill('Presente do mestre')
  await expect(linha.getByLabel('Notas de Rapieira')).toHaveValue('Presente do mestre')

  await linha.getByLabel('Em uso').uncheck()
  await expect(linha.getByLabel('Em uso')).not.toBeChecked()
})

test('Inventário: item mágico com sintonia conta na ficha', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const f = guerreiro(1)
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.locator('.abas-ficha__aba', { hasText: 'Inventário' }).first().click()
  const linha = page.locator('.item').first()
  await linha.getByText('Descrição e mais').click()
  await linha.getByLabel('Item mágico').check()
  await linha.getByLabel('Exige sintonia').check()
  await linha.getByLabel('Sintonizado', { exact: true }).check()
  await expect(page.getByText('Sintonia:')).toContainText('1 / 3')
})

test('Inventário: cargas e item guardado em recipiente', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const f = guerreiro(1)
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.locator('.abas-ficha__aba', { hasText: 'Inventário' }).first().click()
  const primeira = page.locator('.item').first()
  await primeira.getByText('Descrição e mais').click()
  await primeira.getByLabel('Tem cargas').check()
  await expect(primeira.getByRole('group', { name: /cargas de/ })).toBeVisible()
  await primeira.getByLabel('Guarda outros itens').check()
  const segunda = page.locator('.item').nth(1)
  await segunda.locator('details').evaluate((d: HTMLDetailsElement) => (d.open = true))
  await segunda.getByLabel('Guardado em').selectOption({ index: 1 })
  await expect(page.locator('.item--dentro')).toHaveCount(1)
})
