import { expect, test } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

test.describe('aba Dados', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, {})
    await page.goto('#/dados')
  })

  test('o resultado aparece grande no alto, a um toque do dado, e o aviso flutuante não repete', async ({ page }) => {
    const ultima = page.getByRole('region', { name: 'Última rolagem' })
    await expect(ultima).toContainText('Role um dado')
    await page.getByRole('button', { name: 'd20', exact: true }).click()
    await expect(ultima.getByRole('status')).toHaveText(/^\d+/)
    await expect(ultima).toContainText('1d20')
    await expect(page.locator('.resultado')).toBeHidden()
    // Também entra no histórico.
    await expect(page.locator('.historico__item')).toHaveCount(1)
  })

  test('todos os dados têm o mesmo tamanho e as opções avançadas ficam recolhidas até pedir', async ({ page }) => {
    const tamanhos = await Promise.all(
      ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'].map(async (d) => {
        const caixa = (await page.getByRole('button', { name: d, exact: true }).boundingBox())!
        return `${Math.round(caixa.width)}x${Math.round(caixa.height)}`
      }),
    )
    expect(new Set(tamanhos).size).toBe(1)
    await expect(page.getByText('Modificador', { exact: true })).toBeHidden()
    await page.getByText('Opções: quantidade, modificador e como contar').click()
    await expect(page.getByText('Modificador', { exact: true })).toBeVisible()
  })

  test('rolagens favoritas: salva, rola com um toque com o nome, apaga e vale depois de recarregar', async ({ page }) => {
    await page.getByLabel('Nome', { exact: true }).fill('Ataque da espada')
    await page.getByLabel('Rolagem', { exact: true }).fill('1d20+5')
    await page.getByRole('button', { name: 'Salvar' }).click()
    const botao = page.getByRole('button', { name: /^Ataque da espada/ })
    await expect(botao).toBeVisible()
    await botao.click()
    const ultima = page.getByRole('region', { name: 'Última rolagem' })
    await expect(ultima).toContainText('Ataque da espada')
    await expect(ultima).toContainText('1d20+5')
    await page.reload()
    await expect(page.getByRole('button', { name: /^Ataque da espada/ })).toBeVisible()
    await page.getByRole('button', { name: 'Apagar Ataque da espada' }).click()
    await expect(page.getByRole('button', { name: /^Ataque da espada/ })).toHaveCount(0)
  })

  test('favorita inválida mostra o motivo e não salva', async ({ page }) => {
    await page.getByLabel('Nome', { exact: true }).fill('Ruim')
    await page.getByLabel('Rolagem', { exact: true }).fill('banana')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByRole('alert')).toContainText('expressão')
    await expect(page.getByRole('button', { name: /Ruim/ })).toHaveCount(0)
  })

  test('no computador o histórico fica ao lado dos dados, na tela toda', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 800 })
    await page.getByRole('button', { name: 'd20', exact: true }).click()
    const rolar = (await page.locator('.dados__rolar').boundingBox())!
    const hist = (await page.locator('.dados__corpo .historico').boundingBox())!
    expect(hist.x).toBeGreaterThan(rolar.x + rolar.width - 1)
    expect(hist.width).toBeGreaterThan(rolar.width * 0.9)
  })
})
