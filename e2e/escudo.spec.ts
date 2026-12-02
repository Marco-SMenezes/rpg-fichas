import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test.describe('escudo do mestre', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }] })
    await page.goto('#/c/c1/escudo')
  })

  test('abre na parte Mesa, com rolagens secretas e anotações, e troca para Consulta', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Rolagens secretas' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Anotações' })).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Buscar regra' })).toBeHidden()
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Buscar regra' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Rolagens secretas' })).toBeHidden()
  })

  test('os cartões abrem um de cada vez; fixar mantém aberto', async ({ page }) => {
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    const condicoes = page.getByRole('button', { name: 'Condições', exact: true })
    const armas = page.getByRole('button', { name: 'Armas', exact: true })
    await expect(condicoes).toHaveAttribute('aria-expanded', 'false')
    await condicoes.click()
    await expect(condicoes).toHaveAttribute('aria-expanded', 'true')
    await armas.click()
    await expect(armas).toHaveAttribute('aria-expanded', 'true')
    await expect(condicoes).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('button', { name: 'Manter Armas aberto' }).click()
    await condicoes.click()
    await expect(condicoes).toHaveAttribute('aria-expanded', 'true')
    await expect(armas).toHaveAttribute('aria-expanded', 'true')
  })

  test('a busca mostra só a linha que bate, sem acento nem maiúsculas', async ({ page }) => {
    await page.getByRole('button', { name: 'Consulta', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Buscar regra' }).fill('AGARRADO')
    await expect(page.getByRole('button', { name: 'Condições', exact: true })).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('cell', { name: 'Agarrado', exact: true })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Amedrontado', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Armas', exact: true })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Buscar regra' }).fill('zzzz-nada')
    await expect(page.getByText('Nada encontrado')).toBeVisible()
  })

  test('as rolagens secretas mostram três e o resto atrás de "Ver todas"', async ({ page }) => {
    await page.getByRole('button', { name: 'Dados', exact: true }).click()
    const rolador = page.getByRole('dialog', { name: 'Rolador de dados' })
    for (let i = 0; i < 5; i++) await rolador.getByRole('button', { name: 'd20', exact: true }).first().click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: /Ver todas/ })).toBeVisible()
    await expect(page.locator('.escudo__secretas li')).toHaveCount(3)
    await page.getByRole('button', { name: /Ver todas/ }).click()
    await expect(page.locator('.escudo__secretas li')).toHaveCount(5)
  })
})
