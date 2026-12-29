import { expect, test } from '@playwright/test'
import { abrirAjustes, EU, ligarNuvem, vigiarErros } from './nuvem-simulada'

test('o mestre aumenta e diminui o mapa de região', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { colunas?: number; linhas?: number; terreno: string } }).dados
  const tela = page.locator('canvas.regiao__tela')

  await abrirAjustes(page)
  await page.getByLabel('Largura').selectOption('40')
  await page.getByLabel('Altura').selectOption('52')
  await expect.poll(() => [dados().colunas, dados().linhas]).toEqual([80, 104])
  await expect.poll(() => dados().terreno.length).toBe(80 * 104)
  // O mapa dobrado gasta os mesmos pixels do de sempre.
  await expect(tela).toHaveJSProperty('width', 3000)

  await page.getByLabel('Largura').selectOption('10')
  await expect.poll(() => dados().colunas).toBe(20)
  expect(erros).toEqual([])
})

test('o mestre aumenta a cidade e constrói na área nova; diminuir avisa o que sai', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { largura?: number; pecas: { x: number }[] } }).dados

  await abrirAjustes(page)
  const antes = dados().pecas.length
  await page.getByLabel('Largura').selectOption('30')
  await expect.poll(() => dados().largura).toBe(1500)
  expect(dados().pecas).toHaveLength(antes)
  await expect(page.locator('canvas.regiao__tela')).toHaveAttribute('width', /\d{4}/)

  await page.getByLabel('Largura').selectOption('10')
  await expect(page.getByText('Diminuir apaga parte do mapa')).toBeVisible()
  await page.getByRole('button', { name: 'Diminuir', exact: true }).click()
  await expect.poll(() => dados().largura).toBe(500)
  expect(dados().pecas.length).toBeLessThan(antes)
  expect(erros).toEqual([])
})
