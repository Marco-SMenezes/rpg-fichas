import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('a segunda arma é um botão dentro do cartão da arma, sem cartão repetido', async ({ page }) => {
  const f = { ...guerreiro(2), inventario: ['espadaCurta', 'adaga'].map((itemId) => ({ uid: itemId, itemId, nome: itemId === 'adaga' ? 'Adaga' : 'Espada curta', quantidade: 1, peso: 0.5, equipado: true, notas: '' })) }
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  await expect(page.locator('button.ataque', { hasText: 'segunda arma' })).toHaveCount(0)
  await expect(page.locator('button.ataque', { hasText: 'Adaga' }).locator('.ataque__dado')).toHaveText(/1d4\+3 perfurante/)
  // Tocar na parte de cima contorna o cartão inteiro, com o botão junto.
  const cartao = page.locator('li.ataques__com-segunda', { hasText: 'Adaga' })
  await cartao.locator('button.ataque').hover()
  await expect(cartao).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
  await expect(cartao.locator('button.ataque')).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
  await page.getByRole('button', { name: 'Segunda arma · 1d4: Adaga', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Adaga (segunda arma)')
})
