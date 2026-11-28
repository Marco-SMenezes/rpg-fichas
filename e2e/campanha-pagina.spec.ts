import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

// PNG de 1x1 pixel, só para o campo de imagem ter o que ler.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const IMAGEM = `data:image/png;base64,${PNG.toString('base64')}`

test.describe('página da campanha', () => {
  test('o mestre troca a imagem lá em cima, logo abaixo dela', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU, imagem: IMAGEM }] })
    await page.goto('#/c/c1')
    const cabeca = page.locator('header.campanha__cabeca')
    await expect(cabeca.locator('img.campanha__imagem')).toBeVisible()
    await expect(cabeca.getByRole('button', { name: 'Trocar foto' })).toBeVisible()
    await expect(cabeca.getByRole('button', { name: 'Remover' })).toBeVisible()
    // Os controles ficam entre a imagem e o título.
    const img = (await cabeca.locator('img.campanha__imagem').boundingBox())!
    const botao = (await cabeca.getByRole('button', { name: 'Trocar foto' }).boundingBox())!
    const titulo = (await cabeca.getByRole('heading', { level: 1 }).boundingBox())!
    expect(botao.y).toBeGreaterThanOrEqual(img.y + img.height - 1)
    expect(botao.y + botao.height).toBeLessThanOrEqual(titulo.y + 1)

    await cabeca.getByRole('button', { name: 'Remover' }).click()
    await expect(cabeca.locator('img.campanha__imagem')).toHaveCount(0)
    expect(nuvem.tabela('campanhas')[0]!.imagem).toBeNull()
  })

  test('sem imagem, o mestre vê o botão de escolher no topo e a imagem escolhida entra na campanha', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const cabeca = page.locator('header.campanha__cabeca')
    await expect(cabeca.locator('img.campanha__imagem')).toHaveCount(0)
    await expect(cabeca.getByRole('button', { name: 'Escolher foto' })).toBeVisible()
    await cabeca.locator('input[type="file"]').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG })
    await expect(cabeca.locator('img.campanha__imagem')).toBeVisible()
    expect(String(nuvem.tabela('campanhas')[0]!.imagem)).toMatch(/^data:image\//)
  })

  test('quem não é o mestre vê a imagem, mas não os botões de trocar', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa do amigo', mestre: OUTRO, imagem: IMAGEM }] })
    await page.goto('#/c/c1')
    const cabeca = page.locator('header.campanha__cabeca')
    await expect(cabeca.locator('img.campanha__imagem')).toBeVisible()
    await expect(cabeca.getByRole('button')).toHaveCount(0)
  })

  test('o convite fica abaixo das anotações', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const anotacoes = (await page.getByRole('heading', { name: 'Anotações' }).boundingBox())!
    const convite = (await page.getByRole('heading', { name: 'Convite' }).boundingBox())!
    expect(convite.y).toBeGreaterThan(anotacoes.y)
    // Ficam na mesma coluna: o convite começa depois de onde as anotações terminam.
    const notas = (await page.locator('section.bloco', { has: page.getByRole('heading', { name: 'Anotações' }) }).boundingBox())!
    expect(convite.y).toBeGreaterThanOrEqual(notas.y + notas.height - 1)
  })

  test('para o jogador, a escolha da ficha continua no começo e não há convite', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa do amigo', mestre: OUTRO }] })
    await page.goto('#/c/c1')
    await expect(page.getByRole('heading', { name: 'Sua ficha nesta campanha' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Convite' })).toHaveCount(0)
  })
})
