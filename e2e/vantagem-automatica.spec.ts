import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const anao = { ...guerreiro(1), id: 'anao', nome: 'Durin', racaId: 'anao', subracaId: 'anao-colina' }

test.describe('vantagem automática nas rolagens', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, { logado: false })
    await guardarFichas(page, [anao])
    await page.goto('#/p/anao')
    await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Geral' }).click()
  })

  test('resistência com vantagem condicional pergunta antes de rolar', async ({ page }) => {
    const linha = page.getByRole('button', { name: /^Constituição \(proficiente\)/ })
    // A vantagem que vale nas seis resistências aparece uma vez só, embaixo da lista.
    await expect(page.getByText('Em todas: vant. contra veneno.')).toBeVisible()
    await linha.click()
    const pergunta = page.getByRole('dialog')
    await pergunta.getByRole('button', { name: /Vantagem contra veneno/ }).click()
    const resultado = page.locator('.resultado')
    await expect(resultado).toContainText('Resistência de Constituição (Resiliência Anã)')
    await expect(resultado).toContainText('vantagem')
  })

  test('"Sem vantagem" rola normal e teste sem vantagem nem pergunta', async ({ page }) => {
    await page.getByRole('button', { name: /^Constituição \(proficiente\)/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Sem vantagem' }).click()
    await expect(page.locator('.resultado')).toContainText('Resistência de Constituição')
    await expect(page.locator('.resultado')).not.toContainText('vantagem')
    // Teste de atributo não tem vantagem de anão: rola direto, sem perguntar.
    await page.getByRole('button', { name: /^Força \d+, modificador/ }).click()
    await expect(page.locator('.resultado')).toContainText('Teste de Força')
    await expect(page.getByRole('dialog')).toBeHidden()
  })
})

test('condição Envenenado dá desvantagem sozinha no teste de perícia', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const envenenado = { ...guerreiro(1), id: 'env', nome: 'Doente' }
  envenenado.estado = { ...envenenado.estado, condicoes: ['envenenado'] }
  await page.addInitScript((f) => localStorage.setItem('tomo:personagens:v1', JSON.stringify([f])), envenenado)
  await page.goto('#/p/env')
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Perícias' }).click()
  await page.locator('button.linha', { hasText: 'Atletismo' }).click()
  const resultado = page.locator('.resultado')
  await expect(resultado).toContainText('Atletismo (Envenenado)')
  await expect(resultado).toContainText('desvantagem')
  await expect(page.getByRole('dialog')).toBeHidden()
})
