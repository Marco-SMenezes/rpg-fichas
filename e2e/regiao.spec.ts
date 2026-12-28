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

test('no computador, a rodinha dá zoom na região e a ferramenta Mover arrasta', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'é do mouse')
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const caixa = async () => (await tela.boundingBox())!
  const antes = await caixa()
  await page.mouse.move(antes.x + 300, antes.y + 200)
  await page.mouse.wheel(0, -200)
  await expect.poll(async () => (await caixa()).width).toBeGreaterThan(antes.width * 1.3)
  const perto = await caixa()
  await page.mouse.down()
  await page.mouse.move(antes.x + 360, antes.y + 240, { steps: 4 })
  await page.mouse.up()
  const andado = await caixa()
  expect(andado.x - perto.x).toBeCloseTo(60, 0)
  expect(andado.y - perto.y).toBeCloseTo(40, 0)
  await page.mouse.wheel(0, 200)
  await page.mouse.wheel(0, 200)
  await expect.poll(async () => Math.round((await caixa()).x)).toBe(Math.round(antes.x))
})

test('na região, dois dedos dão zoom sem pintar nem abrir lugar, e dois toques aproximam', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const largura = async () => (await tela.boundingBox())!.width
  const antes = await largura()
  // Um dedo encosta e o segundo entra: é pinça.
  await tela.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dedo = (n: number, x: number) => new Touch({ identifier: n, target: el, clientX: r.left + x, clientY: r.top + 100 })
    const enviar = (tipo: string, dedos: Touch[]) => el.dispatchEvent(new TouchEvent(tipo, { touches: dedos, bubbles: true, cancelable: true }))
    const ponteiro = (tipo: string) =>
      el.dispatchEvent(new PointerEvent(tipo, { pointerId: 1, isPrimary: true, pointerType: 'touch', button: 0, clientX: r.left + 100, clientY: r.top + 100, bubbles: true }))
    // Sem ponteiro de verdade, não há o que capturar.
    el.setPointerCapture = () => {}
    ponteiro('pointerdown')
    enviar('touchstart', [dedo(1, 100), dedo(2, 160)])
    enviar('touchmove', [dedo(1, 70), dedo(2, 190)])
    enviar('touchend', [])
    ponteiro('pointerup')
  })
  await expect.poll(largura).toBeGreaterThan(antes * 1.8)
  await expect(page.getByRole('dialog', { name: 'Novo lugar' })).toBeHidden()
  expect((nuvem.tabela('mapas')[0] as { dados: { lugares: unknown[] } }).dados.lugares).toHaveLength(0)

  await page.getByRole('button', { name: 'Diminuir o zoom' }).click()
  await page.getByRole('button', { name: 'Diminuir o zoom' }).click()
  await expect.poll(largura).toBeCloseTo(antes, 0)
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.dblclick(q.x + 100, q.y + 100)
  await expect.poll(largura).toBeGreaterThan(antes * 2.4)
  await page.mouse.dblclick(q.x + 100, q.y + 100)
  await expect.poll(largura).toBeCloseTo(antes, 0)
  expect(erros).toEqual([])
})
