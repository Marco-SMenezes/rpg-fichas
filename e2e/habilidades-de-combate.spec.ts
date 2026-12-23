import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('Retomar o Fôlego rola, cura e gasta o uso', async ({ page }) => {
  const f = guerreiro(2)
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [{ ...f, estado: { ...f.estado, pvAtual: 1 } }])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  await page
    .getByRole('button', { name: /Retomar o Fôlego/ })
    .first()
    .click()
  await expect(page.getByRole('button', { name: /Retomar o Fôlego/ }).first()).toBeDisabled()
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])
  expect(salvo.estado.pvAtual).toBeGreaterThan(1)
  expect(salvo.estado.recursosGastos.folego).toBe(1)
})

test('Destruição Divina entra no dano e gasta um espaço de magia', async ({ page }) => {
  const f = { ...guerreiro(2), classeId: 'paladino', subclasseId: null, escolhasDeClasse: { estiloDeLuta: 'defesa' } }
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  await page.locator('button.ataque', { hasText: 'Alabarda' }).first().click()
  const janela = page.getByRole('dialog')
  await janela.getByRole('checkbox', { name: /Destruição Divina/ }).check()
  await janela.getByRole('button', { name: /Rolar dano/ }).click()
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])
  expect(salvo.estado.espacosGastos[0]).toBe(1)
})

test('Paralisado: resistência de Força falha sozinha', async ({ page }) => {
  const f = guerreiro(1)
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [{ ...f, estado: { ...f.estado, condicoes: ['paralisado'] } }])
  await page.goto(`#/p/${f.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Geral', exact: true }).click()
  await expect(page.getByText('Falha automática: Paralisado').first()).toBeAttached()
  await expect(page.locator('button.linha', { hasText: 'Força' }).filter({ hasText: 'falha' }).first()).toBeDisabled()
})
