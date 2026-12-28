import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, vigiarErros } from './nuvem-simulada'

type Regiao = { estilo: string; terreno: string; rios: unknown[]; lugares: { nome: string; tipo: string }[] }

async function arrastar(page: Page, de: [number, number], ate: [number, number]) {
  const tela = page.getByRole('img', { name: 'Mapa Região 1' })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * de[0], q.y + q.height * de[1])
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * ate[0], q.y + q.height * ate[1], { steps: 6 })
  await page.mouse.up()
}

test('o mestre faz um mapa de região: mar, rio, um lugar e os três estilos', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Regiao }).dados

  await arrastar(page, [0.8, 0.1], [0.8, 0.4])
  await expect.poll(() => dados().terreno.includes('a')).toBe(true)
  await page.getByRole('button', { name: 'Rio', exact: true }).click()
  await arrastar(page, [0.2, 0.2], [0.7, 0.3])
  await expect.poll(() => dados().rios.length).toBe(1)

  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect.poll(() => dados().lugares).toMatchObject([{ nome: 'Pedravale', tipo: 'vila' }])

  for (const [botao, estilo] of [
    ['Pergaminho', 'pergaminho'],
    ['Hexágonos', 'hexagonos'],
    ['Pintado', 'pintado'],
  ]) {
    await page.getByRole('button', { name: botao!, exact: true }).click()
    await expect.poll(() => dados().estilo).toBe(estilo)
  }

  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await arrastar(page, [0.4, 0.5], [0.4, 0.5])
  await expect(page.getByRole('region', { name: 'Pedravale' })).toBeVisible()

  // Volta à lista: o de região aparece com o nome, e não vira mapa de batalha.
  await page.getByRole('link', { name: 'Mapas', exact: true }).first().click()
  await expect(page.getByRole('link', { name: /Região 1/ })).toContainText('Região')
  expect(erros).toEqual([])
})
