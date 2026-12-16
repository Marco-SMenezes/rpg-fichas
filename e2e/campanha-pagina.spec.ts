import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, OUTRO } from './nuvem-simulada'

// PNG de 1x1 pixel, só para o campo de imagem ter o que ler.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const IMAGEM = `data:image/png;base64,${PNG.toString('base64')}`

const caixa = async (alvo: ReturnType<Page['locator']>) => (await alvo.boundingBox())!
/** O formulário de editar fica numa janela, aberta pelo botão "Editar campanha" na cabeça. */
const abrirEdicao = async (page: Page) => {
  await page.getByRole('button', { name: 'Editar campanha' }).click()
  return page.getByRole('dialog', { name: 'Editar campanha' })
}

test.describe('página da campanha, para o mestre', () => {
  test('a página abre com a cabeça e a mesa; editar fica numa janela: imagem, depois nome, tema e descrição', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU, tema: 'Fantasia', descricao: 'Uma mina abandonada.' }] })
    await page.goto('#/c/c1')
    await expect(page.getByRole('heading', { name: 'Mesa' })).toBeVisible()
    await expect(page.getByLabel('Nome da campanha')).toHaveCount(0)
    const janela = await abrirEdicao(page)
    const imagem = await caixa(janela.getByText('Imagem da campanha', { exact: true }))
    const nome = await caixa(janela.getByLabel('Nome da campanha'))
    const tema = await caixa(janela.getByLabel('Tema', { exact: true }))
    const descricao = await caixa(janela.getByLabel('Descrição'))
    expect(imagem.y).toBeLessThan(nome.y)
    expect(tema.y).toBeGreaterThanOrEqual(nome.y - 1)
    expect(descricao.y).toBeGreaterThan(tema.y)
    await expect(janela.getByRole('button', { name: 'Apagar campanha' })).toBeVisible()
  })

  test('a imagem é o primeiro campo do formulário, como ao criar personagem e campanha', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    await abrirEdicao(page)
    const form = page.locator('section.campanha__dados')
    await expect(form).toBeVisible()
    const rotulos = await form.locator('.rotulo').allTextContents()
    expect(rotulos[0]).toMatch(/imagem da campanha/i)
    expect(rotulos[1]).toMatch(/nome da campanha/i)
  })

  test('escolher a imagem no campo de cima a põe na campanha, e remover a tira', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    await abrirEdicao(page)
    const form = page.locator('section.campanha__dados')
    await form.locator('input[type="file"]').setInputFiles({ name: 'capa.png', mimeType: 'image/png', buffer: PNG })
    // A imagem passa pela janela de recorte antes de entrar na campanha.
    const recorte = page.getByRole('dialog', { name: 'Recortar imagem' })
    await expect(recorte.getByRole('button', { name: 'Capa (em pé)' })).toHaveAttribute('aria-pressed', 'true')
    await recorte.getByRole('button', { name: 'Largo' }).click()
    await recorte.getByRole('button', { name: 'Usar este recorte' }).click()
    await expect(recorte).toBeHidden()
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toBeVisible()
    expect(String(nuvem.tabela('campanhas')[0]!.imagem)).toMatch(/^data:image\//)
    await form.getByRole('button', { name: 'Remover' }).click()
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toHaveCount(0)
    expect(nuvem.tabela('campanhas')[0]!.imagem).toBeNull()
  })

  test('editar o nome no formulário muda o título da campanha', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    await abrirEdicao(page)
    await page.getByLabel('Nome da campanha').fill('A Mina Reencontrada')
    await page.getByLabel('Tema', { exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'A Mina Reencontrada' })).toBeVisible()
    expect(nuvem.tabela('campanhas')[0]!.nome).toBe('A Mina Reencontrada')
  })

  test('o convite fica na cabeça da mesa e só tem o código', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const mesa = page.locator('section.bloco', { has: page.getByRole('heading', { name: 'Mesa', exact: true }) })
    const convite = mesa.getByRole('group', { name: 'Convite' })
    await expect(convite).toContainText('K7M2QX')
    await expect(convite.getByRole('button', { name: 'Copiar' })).toBeVisible()
    await convite.getByRole('button', { name: 'Mais ações do convite' }).click()
    await expect(page.getByRole('menuitem', { name: 'Gerar outro código' })).toBeVisible()
    await expect(page.getByLabel('Nome da campanha')).toHaveCount(0)
  })

  test('a mesa, estreita, ao lado das anotações; no celular empilha; as rolagens por último', async ({ page }, info) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
    await page.goto('#/c/c1')
    const faixa = (nome: string) => caixa(page.locator('section.bloco', { has: page.getByRole('heading', { name: nome, exact: true }) }).first())
    const mesa = await faixa('Mesa')
    const anotacoes = await faixa('Anotações')
    const rolagens = await caixa(page.getByText('Rolagens ao vivo'))
    expect(rolagens.y).toBeGreaterThan(anotacoes.y + anotacoes.height - 1)
    if (info.project.name === 'computador') {
      expect(mesa.x).toBeLessThan(anotacoes.x)
      expect(mesa.width).toBeLessThan(anotacoes.width)
      // Lado a lado e da mesma altura: nada de buraco embaixo de uma delas.
      expect(Math.abs(mesa.y - anotacoes.y)).toBeLessThan(2)
      expect(Math.abs(mesa.height - anotacoes.height)).toBeLessThan(2)
    } else {
      expect(anotacoes.y).toBeGreaterThan(mesa.y)
      expect(Math.abs(mesa.width - anotacoes.width)).toBeLessThan(2)
    }
  })

  test('com combate rolando, a aba Campanha mostra a rodada, a vez e leva ao combate', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }],
      combates: [{ vez: 'g', rodada: 3 }],
      participantes: [{ id: 'g', nome: 'Goblin 1', tipo: 'monstro', usuario: null, pv: null, pv_max: null, ca: null, iniciativa: 12 }],
    })
    await page.goto('#/c/c1')
    const cartao = page.locator('section', { has: page.getByText('Combate em andamento') })
    await expect(cartao).toContainText('Rodada 3 · vez de Goblin 1')
    await cartao.getByRole('link', { name: 'Ir para o combate' }).click()
    await expect(page).toHaveURL(/#\/c\/c1\/combate/)
  })
})

test.describe('página da campanha, para quem não é o mestre', () => {
  test('vê a imagem, sem formulário nem convite, e a escolha da ficha vem primeiro', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa do amigo', mestre: OUTRO, imagem: IMAGEM }] })
    await page.goto('#/c/c1')
    await expect(page.locator('header.campanha__cabeca img.campanha__imagem')).toBeVisible()
    await expect(page.locator('section.campanha__dados')).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Convite' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Sua ficha nesta campanha' })).toBeVisible()
    await expect(page.locator('header.campanha__cabeca').getByRole('button')).toHaveCount(0)
  })
})
