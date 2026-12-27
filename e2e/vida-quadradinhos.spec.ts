import { test, expect } from '@playwright/test'
import { guerreiro, guardarFichas } from './fichas'

test('até 30 de vida é um quadradinho por ponto', async ({ page }) => {
  const p = guerreiro(1)
  p.estado.pvAtual = 8
  await guardarFichas(page, [p])
  await page.goto(`#/p/${p.id}`)
  const pv = page.locator('.pv').first()
  await expect(pv.locator('.quadradinhos i')).toHaveCount(12)
  await expect(pv.locator('i.cheio')).toHaveCount(8)
})

test('na vida alta cada quadradinho vale 5 e o último esvazia de 1 em 1', async ({ page }) => {
  const p = guerreiro(13)
  p.estado.pvAtual = 87
  await guardarFichas(page, [p])
  await page.goto(`#/p/${p.id}`)
  const pv = page.locator('.pv').first()
  // 134 de vida: 27 quadradinhos; 87 enche 17 e 2/5 do 18º.
  await expect(pv.locator('.quadradinhos i')).toHaveCount(27)
  await expect(pv.locator('i.cheio')).toHaveCount(18)
  await expect(pv.locator('i.cheio').last()).toHaveAttribute('style', /--parte: 40%/)
  await pv.getByRole('button', { name: 'Perder 1 PV (dano)' }).click()
  await expect(pv.locator('i.cheio').last()).toHaveAttribute('style', /--parte: 20%/)
})

test('a vida temporária conta no limite de 30', async ({ page }) => {
  const p = guerreiro(1)
  p.estado.pvAtual = 12
  p.estado.pvTemporario = 66
  await guardarFichas(page, [p])
  await page.goto(`#/p/${p.id}`)
  const pv = page.locator('.pv').first()
  // 78 pontos: cada quadradinho vale 5, então 12 de vida são 3 e 66 temporários são 14.
  await expect(pv.locator('i.cheio')).toHaveCount(3)
  await expect(pv.locator('i.temporario')).toHaveCount(14)
  await expect(pv.locator('.quadradinhos i')).toHaveCount(17)
})
