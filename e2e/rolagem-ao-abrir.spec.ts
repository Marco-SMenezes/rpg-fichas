import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test.describe('abrir uma ficha', () => {
  test('começa no topo, mesmo depois de rolar a lista', async ({ page }) => {
    await ligarNuvem(page, {})
    const fichas = Array.from({ length: 12 }, (_, i) => ({ ...guerreiro(1), id: `f${i}`, nome: `Guerreiro ${i}` }))
    await guardarFichas(page, fichas)
    await page.goto('#/')
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight }))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
    await page.evaluate(() => {
      window.location.hash = '#/p/f11'
    })
    await expect(page.locator('h1')).toHaveText('Guerreiro 11')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('no celular o título da ficha cabe no topo, ao lado dos botões', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 })
    await ligarNuvem(page, {})
    const f = { ...guerreiro(5), nome: 'Eldrit' }
    await guardarFichas(page, [f])
    await page.goto(`#/p/${f.id}`)
    const titulo = page.locator('.topo__titulo')
    await expect(titulo).toHaveText('Eldrit')
    const caixa = (await titulo.boundingBox())!
    expect(caixa.width).toBeGreaterThan(60)
    // O texto não fica cortado: a largura visível cobre o que o texto ocupa.
    expect(await titulo.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  })
})
