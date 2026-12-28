import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem, vigiarErros } from './nuvem-simulada'

// Erros achados na primeira volta do robô e dos agentes pelo site.

test('vida absurda não trava a ficha nem a lista', async ({ page }) => {
  const erros = vigiarErros(page)
  const ficha = guerreiro(3)
  ficha.estado.pvTemporario = 1e12
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await page.locator('.quadradinhos i').count()).toBeLessThanOrEqual(400)
  await page.getByRole('button', { name: /^Vida \d/ }).click()
  await page.getByLabel('Vida nova').fill('99999999999')
  await page.getByLabel('Vida nova').press('Enter')
  await page.goto('#/')
  await expect(page.getByText(ficha.nome).first()).toBeVisible()
  expect(erros).toEqual([])
})

test('nome comprido sem espaços não passa da tela', async ({ page }) => {
  const nome = 'Supercalifragilistico'.repeat(4).slice(0, 80)
  const ficha = { ...guerreiro(1), nome }
  await guardarFichas(page, [ficha])
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome, mestre: EU }] })
  for (const rota of ['#/', `#/p/${ficha.id}`, '#/campanhas', '#/c/c1']) {
    await page.goto(rota)
    await expect(page.getByText(nome).first()).toBeAttached()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), rota).toBeLessThanOrEqual(1)
  }
})

test('endereço com % solto abre "Página não encontrada" em vez de quebrar', async ({ page }) => {
  const erros = vigiarErros(page)
  await page.goto('#/%')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  expect(erros).toEqual([])
})

test('na criação, o aviso do que falta aparece na tela ao tocar em Próximo', async ({ page }) => {
  await page.goto('#/novo')
  await page.getByRole('button', { name: 'Próximo' }).click()
  await expect(page.getByRole('alert').filter({ hasText: /./ })).toBeInViewport()
})
