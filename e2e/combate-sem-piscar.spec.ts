import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, participante, type NuvemSimulada } from './nuvem-simulada'

const ESPERA = 500

/** O mestre abre um combate com uma aliada; toda gravação em participantes e combates demora ESPERA ms. */
async function abrirComRedeLenta(page: Page): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', mestre: EU }],
    combates: [{ vez: 'lia' }],
    participantes: [
      participante({
        id: 'lia',
        nome: 'Capitã Lia',
        usuario: null,
        personagem_id: null,
        pv: 10,
        pv_max: 20,
        morte_sucessos: null,
        morte_falhas: null,
        iniciativa: 15,
      }),
    ],
  })
  await page.route(/\/rest\/v1\/(participantes|combates)/, async (route) => {
    if (route.request().method() === 'PATCH') await new Promise((r) => setTimeout(r, ESPERA))
    await route.fallback()
  })
  await page.goto('#/c/c1/combate')
  return nuvem
}

test.describe('os botões do combate não piscam enquanto a ação grava', () => {
  test('mexer na vida: o botão continua com a mesma cara e a vida muda uma vez só', async ({ page }) => {
    const nuvem = await abrirComRedeLenta(page)
    const mais = page.getByRole('button', { name: 'Dar 1 PV a Capitã Lia' })
    await expect(mais).toBeEnabled()
    await mais.click()
    // No meio da gravação (lenta) nada fica desativado nem apagado. Confere na hora, sem esperar o botão voltar.
    await page.waitForTimeout(150)
    expect(await mais.isDisabled()).toBe(false)
    expect(await page.getByRole('button', { name: 'Tirar 1 PV de Capitã Lia' }).isDisabled()).toBe(false)
    expect(await mais.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    // Um segundo toque com a gravação ainda em andamento é ignorado, não aplicado em cima de um valor velho.
    await mais.click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(11)
    await page.waitForTimeout(ESPERA + 300)
    expect(nuvem.tabela('participantes')[0]!.pv).toBe(11)
  })

  test('Próximo turno também não apaga durante a gravação', async ({ page }) => {
    const nuvem = await abrirComRedeLenta(page)
    const proximo = page.getByRole('button', { name: /Próximo turno/ })
    await proximo.click()
    await page.waitForTimeout(150)
    expect(await proximo.isDisabled()).toBe(false)
    expect(await proximo.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    await expect.poll(() => nuvem.tabela('combates')[0]!.rodada, { timeout: 5000 }).toBe(2)
  })

  test('depois que a ação termina, dá para apertar de novo', async ({ page }) => {
    const nuvem = await abrirComRedeLenta(page)
    const mais = page.getByRole('button', { name: 'Dar 1 PV a Capitã Lia' })
    await mais.click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(11)
    await page.waitForTimeout(400)
    await mais.click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(12)
  })
})
