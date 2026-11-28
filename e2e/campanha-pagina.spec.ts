import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

// PNG de 1x1 pixel, só para o campo de imagem ter o que ler.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const IMAGEM = `data:image/png;base64,${PNG.toString('base64')}`

const caixa = async (alvo: ReturnType<Page['locator']>) => (await alvo.boundingBox())!

test.describe('página da campanha, para o mestre', () => {
  test('de cima para baixo: imagem, depois nome, tema e descrição, depois a mesa', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU, tema: 'Fantasia', descricao: 'Uma mina abandonada.' }] })
    await page.goto('#/c/c1')
    const imagem = await caixa(page.getByText('Imagem da campanha', { exact: true }))
    const nome = await caixa(page.getByLabel('Nome da campanha'))
    const tema = await caixa(page.getByLabel('Tema', { exact: true }))
    const descricao = await caixa(page.getByLabel('Descrição'))
    const mesa = await caixa(page.getByRole('heading', { name: 'Mesa' }))
    expect(imagem.y).toBeLessThan(nome.y)
    expect(tema.y).toBeGreaterThanOrEqual(nome.y - 1)
    expect(descricao.y).toBeGreaterThan(tema.y)
    expect(mesa.y).toBeGreaterThan(descricao.y + descricao.height - 1)
  })

  test('a imagem é o primeiro campo do formulário, como ao criar personagem e campanha', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const form = page.locator('section.campanha__dados')
    await expect(form).toBeVisible()
    const rotulos = await form.locator('.rotulo').allTextContents()
    expect(rotulos[0]).toMatch(/imagem da campanha/i)
    expect(rotulos[1]).toMatch(/nome da campanha/i)
  })

  test('escolher a imagem no campo de cima a põe na campanha, e remover a tira', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const form = page.locator('section.campanha__dados')
    await form.locator('input[type="file"]').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG })
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toBeVisible()
    expect(String(nuvem.tabela('campanhas')[0]!.imagem)).toMatch(/^data:image\//)
    await form.getByRole('button', { name: 'Remover' }).click()
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toHaveCount(0)
    expect(nuvem.tabela('campanhas')[0]!.imagem).toBeNull()
  })

  test('editar o nome no formulário muda o título da campanha', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    await page.getByLabel('Nome da campanha').fill('A Mina Reencontrada')
    await page.getByLabel('Tema', { exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'A Mina Reencontrada' })).toBeVisible()
    expect(nuvem.tabela('campanhas')[0]!.nome).toBe('A Mina Reencontrada')
  })

  test('o convite só tem o código; nome, tema e descrição saíram dele', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const convite = page.locator('section.bloco', { has: page.getByRole('heading', { name: 'Convite' }) })
    await expect(convite).toContainText('K7M2QX')
    await expect(convite.getByRole('button', { name: 'Copiar' })).toBeVisible()
    await expect(convite.getByRole('button', { name: 'Gerar outro código' })).toBeVisible()
    await expect(convite.getByLabel('Nome da campanha')).toHaveCount(0)
    await expect(convite.getByLabel('Descrição')).toHaveCount(0)
  })

  test('a mesa de um lado; do outro, as anotações e o convite embaixo delas', async ({ page }, info) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const mesa = await caixa(page.getByRole('heading', { name: 'Mesa' }))
    const anotacoes = await caixa(page.getByRole('heading', { name: 'Anotações' }))
    const convite = await caixa(page.getByRole('heading', { name: 'Convite' }))
    expect(convite.y).toBeGreaterThan(anotacoes.y)
    if (info.project.name === 'computador') {
      expect(mesa.x).toBeLessThan(anotacoes.x)
      expect(Math.abs(convite.x - anotacoes.x)).toBeLessThan(2)
    } else {
      // No celular tudo empilha: mesa, anotações e depois o convite.
      expect(anotacoes.y).toBeGreaterThan(mesa.y)
    }
  })
})

test.describe('página da campanha, para quem não é o mestre', () => {
  test('vê a imagem, sem formulário nem convite, e a escolha da ficha vem primeiro', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa do amigo', mestre: OUTRO, imagem: IMAGEM }] })
    await page.goto('#/c/c1')
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toBeVisible()
    await expect(page.locator('section.campanha__dados')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Convite' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Sua ficha nesta campanha' })).toBeVisible()
    await expect(page.locator('header.campanha__cabeca').getByRole('button')).toHaveCount(0)
  })
})
