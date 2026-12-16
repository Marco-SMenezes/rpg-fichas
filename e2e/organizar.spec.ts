import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { escolherNoMenu } from './menus'

const colunas = (page: Page) => page.locator('.painel--colunas > .painel__coluna:has(.bloco-ficha)')
const coluna = (page: Page, i: number) => colunas(page).nth(i)
const bloco = (page: Page, id: string) => page.locator(`[data-bloco="${id}"]`)
const salvo = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]')[0]?.layout?.larga as { id: string; coluna: number; largura: number; secao: string }[] | undefined)

test.describe('organizar a ficha em colunas (computador)', () => {
  test.skip(({ isMobile }) => isMobile, 'layout de tela larga')

  test.beforeEach(async ({ page }) => {
    await guardarFichas(page, [{ ...guerreiro(5), id: 'eldrit', nome: 'Eldrit' }])
    await page.goto('#/p/eldrit')
    await page.getByRole('button', { name: 'Geral', exact: true }).click()
  })

  test('a aba Geral vem em duas colunas, sem esticar blocos', async ({ page }) => {
    await expect(colunas(page)).toHaveCount(2)
    await expect(coluna(page, 0).locator('[data-bloco]')).toHaveCount(3)
    await expect(coluna(page, 1).locator('[data-bloco="iniciativa"]')).toBeVisible()
    // Os pequenos ficam lado a lado, em ladrilhos.
    const ca = await bloco(page, 'ca').boundingBox()
    const ini = await bloco(page, 'iniciativa').boundingBox()
    expect(Math.abs(ca!.y - ini!.y)).toBeLessThan(2)
  })

  test('pelo ajuste, o bloco vai para uma coluna nova, volta, e a largura vale para a coluna toda', async ({ page }) => {
    await escolherNoMenu(page, 'Mais ações da ficha', 'Organizar')
    await page.getByRole('button', { name: 'Ajustar Iniciativa' }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.getByRole('button', { name: 'Nova coluna' }).click()
    await expect(colunas(page)).toHaveCount(3)
    await expect(coluna(page, 2).locator('[data-bloco]')).toHaveCount(1)
    expect((await salvo(page))!.find((x) => x.id === 'iniciativa')!.coluna).toBe(2)

    await dialogo.getByRole('button', { name: 'Esquerda' }).click()
    await expect(colunas(page)).toHaveCount(2)
    await dialogo.getByRole('group', { name: 'Largura da coluna' }).getByRole('button', { name: '½' }).click()
    const l = (await salvo(page))!
    expect(l.filter((x) => x.secao === 'geral' && x.coluna === 1).every((x) => x.largura === 6)).toBe(true)
  })

  test('arrastar um bloco para o fim de outra coluna', async ({ page }) => {
    await escolherNoMenu(page, 'Mais ações da ficha', 'Organizar')
    const alca = page.getByRole('button', { name: 'Arrastar Testes de resistência' })
    const destino = coluna(page, 0).locator('.painel__soltar')
    const a = (await alca.boundingBox())!
    const d = (await destino.boundingBox())!
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x + 20, a.y + 20, { steps: 5 })
    await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 15 })
    await page.mouse.up()
    await expect(coluna(page, 0).locator('[data-bloco="resistencias"]')).toBeVisible()
    expect((await salvo(page))!.find((x) => x.id === 'resistencias')!.coluna).toBe(0)
  })
})

test('layout salvo antes das colunas abre convertido, sem perder blocos', async ({ page, isMobile }) => {
  test.skip(isMobile, 'layout de tela larga')
  const p = guerreiro(5)
  const antigo = ['pv', 'ca', 'iniciativa', 'atributos', 'resistencias', 'condicoes'].map((id) => ({
    id,
    largura: ['ca', 'iniciativa'].includes(id) ? 2 : id === 'resistencias' || id === 'pv' ? 4 : 8,
    oculto: false,
    secao: 'geral',
  }))
  await guardarFichas(page, [{ ...p, id: 'velho', nome: 'Velho', layout: { larga: antigo } }])
  await page.goto('#/p/velho')
  await page.getByRole('button', { name: 'Geral', exact: true }).click()
  await expect(colunas(page)).toHaveCount(2)
  await expect(coluna(page, 0).locator('[data-bloco="atributos"]')).toBeVisible()
  await expect(coluna(page, 1).locator('[data-bloco="pv"]')).toBeVisible()
  await expect(bloco(page, 'deslocamento')).toBeVisible()
})

test('no celular a ficha vem numa coluna, com os pequenos em ladrilhos', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só no celular')
  await guardarFichas(page, [{ ...guerreiro(5), id: 'eldrit', nome: 'Eldrit' }])
  await page.goto('#/p/eldrit')
  await page.getByRole('button', { name: 'Geral', exact: true }).click()
  await expect(colunas(page)).toHaveCount(1)
  const ca = await bloco(page, 'ca').boundingBox()
  const ini = await bloco(page, 'iniciativa').boundingBox()
  expect(Math.abs(ca!.y - ini!.y)).toBeLessThan(2)
})
