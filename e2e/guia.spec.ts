import { expect, test } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

test.describe('guia', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, {})
    await page.goto('#/guia')
  })

  test('a aba se chama Guia e o endereço antigo ainda abre', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Guia', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Guia' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Compêndio' })).toHaveCount(0)
    await page.goto('#/compendio')
    await expect(page.getByRole('heading', { name: 'Guia', level: 1 })).toBeVisible()
  })

  test('as seções novas: Equipamento e Regras', async ({ page }) => {
    await page.getByRole('button', { name: 'Equipamento', exact: true }).click()
    await page.locator('summary', { hasText: 'Armas' }).click()
    await expect(page.getByRole('cell', { name: 'Adaga', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Regras', exact: true }).click()
    await expect(page.getByText('Ações em combate', { exact: true })).toBeVisible()
  })

  test('ordem A a Z e Z a A nas magias, e filtro de livro', async ({ page }) => {
    const nomes = () => page.locator('.compendio__item > summary .compendio__titulo').allTextContents()
    await page
      .locator('label', { has: page.getByText('Ordem', { exact: true }) })
      .locator('select')
      .selectOption('az')
    const az = await nomes()
    expect(az.length).toBeGreaterThan(50)
    expect(az[0]).toMatch(/^A/)
    await page
      .locator('label', { has: page.getByText('Ordem', { exact: true }) })
      .locator('select')
      .selectOption('za')
    const za = await nomes()
    expect(za[0]).toMatch(/^[V-Z]/)
    expect(za).toHaveLength(az.length)
    await page.getByRole('button', { name: 'Livro', exact: true }).click()
    await page.getByRole('checkbox', { name: 'Regras básicas (SRD 5.1)' }).check()
    await expect(page.locator('.guia__livros-botao')).toHaveText('1 marcado')
    await page.getByRole('heading', { name: 'Guia', level: 1 }).click()
    await expect(page.getByRole('group', { name: 'Livros' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Livro', exact: true }).click()
    expect((await nomes()).length).toBeGreaterThan(50)
    await page.getByRole('checkbox', { name: 'Regras básicas (SRD 5.1)' }).uncheck()
    await page.getByRole('checkbox', { name: 'Livro do Jogador (2014)' }).check()
    await expect(page.locator('.guia__contagem')).toHaveText(/^\d+ de \d+ magias/)
  })

  test('antecedentes mostram o equipamento', async ({ page }) => {
    await page.getByRole('button', { name: 'Antecedentes', exact: true }).click()
    await page.locator('summary', { hasText: 'Acólito' }).click()
    await expect(page.getByRole('term').filter({ hasText: 'Equipamento' })).toBeVisible()
  })

  test('raças mostram as mecânicas fora dos traços', async ({ page }) => {
    await page.getByRole('button', { name: 'Raças', exact: true }).click()
    await page.locator('summary', { hasText: 'Anão' }).first().click()
    await expect(page.getByRole('term').filter({ hasText: 'Visão no escuro' }).first()).toBeVisible()
  })

  test('classes mostram proficiências, conjuração e equipamento inicial', async ({ page }) => {
    await page.getByRole('button', { name: 'Classes', exact: true }).click()
    await page.locator('summary', { hasText: 'Mago' }).first().click()
    await expect(page.getByRole('term').filter({ hasText: 'Equipamento inicial' }).first()).toBeVisible()
    await expect(page.getByRole('term').filter({ hasText: 'Conjuração' }).first()).toBeVisible()
  })

  test('classes mostram as listas de escolha, como as invocações do Bruxo', async ({ page }) => {
    await page.getByRole('button', { name: 'Classes', exact: true }).click()
    await page.locator('summary', { hasText: 'Bruxo' }).first().click()
    await expect(page.locator('summary', { hasText: 'Invocação Mística' })).toHaveCount(1)
  })

  test('as magias dizem "Concentração" por extenso', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('bênção')
    await expect(page.getByText('Concentração', { exact: true }).first()).toBeVisible()
  })

  test('busca em Tudo: acha em várias seções e leva à seção inteira', async ({ page }) => {
    await page.getByRole('button', { name: 'Tudo', exact: true }).click()
    await expect(page.getByText('Digite pelo menos 2 letras')).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('agarrado')
    await expect(page.getByRole('heading', { name: /^Condições/ })).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('esquivar')
    await expect(page.getByRole('heading', { name: /^Regras/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /^Condições/ })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('zzzz-nada')
    await expect(page.getByText('Nada encontrado para esta busca.')).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('a')
    await expect(page.getByText('Digite pelo menos 2 letras')).toBeVisible()
  })

  test('favoritos: a estrela fixa no topo, vale depois de recarregar e "Só favoritos" filtra', async ({ page }) => {
    await page.getByRole('button', { name: 'Condições', exact: true }).click()
    const primeira = page.locator('details.compendio__item').first()
    await expect(primeira).toContainText('Agarrado')
    await page.getByRole('button', { name: 'Favoritar: Surdo' }).click()
    await expect(page.locator('details.compendio__item').first()).toContainText('Surdo')
    await page.reload()
    await page.getByRole('button', { name: 'Condições', exact: true }).click()
    await expect(page.locator('details.compendio__item').first()).toContainText('Surdo')
    await page.getByRole('checkbox', { name: 'Só favoritos' }).check()
    await expect(page.locator('details.compendio__item')).toHaveCount(1)
  })

  test('no celular as seções rolam de lado em uma fileira só', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    const fileira = page.locator('.guia__secoes')
    const caixas = await fileira.locator('button').evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)))
    expect(new Set(caixas).size).toBe(1)
    expect(await fileira.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
  })

  test('abrir um item não mexe nas outras colunas, e o aberto continua aberto ao favoritar', async ({ page }, info) => {
    test.skip(info.project.name !== 'computador', 'no celular é uma coluna só')
    await page.getByRole('button', { name: 'Monstros', exact: true }).click()
    const colunas = page.locator('.compendio__coluna')
    await expect(colunas).toHaveCount(3)
    const item = (coluna: number, linha: number) => colunas.nth(coluna).locator('details.compendio__item').nth(linha)
    const topo = async (coluna: number) => (await item(coluna, 1).boundingBox())!.y
    const nome = (await item(1, 0).locator('summary .compendio__titulo').innerText()).trim()
    const antes = [await topo(0), await topo(2)]
    await item(1, 0).locator('summary').click()
    await expect(item(1, 0).locator('.compendio__corpo')).toBeVisible()
    await page.waitForTimeout(600)
    expect([await topo(0), await topo(2)]).toEqual(antes)
    // Favoritar outro item reordena as colunas sem fechar o que estava aberto.
    await item(2, 1)
      .getByRole('button', { name: /^Favoritar/ })
      .click()
    await expect(page.locator('details.compendio__item[open] > summary .compendio__titulo', { hasText: nome })).toBeVisible()
  })
})
