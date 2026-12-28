import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'
import { acrescentar } from './menus'

// Monstro inventado só para o teste: o conteúdo de verdade mora na nuvem, nunca no repositório.
const LIVRO = {
  livro: 'mm24',
  versao: 1,
  dados: {
    monstros: [
      {
        id: 'mm24-fera-de-teste',
        nome: 'Fera de Teste',
        nomeOriginal: 'Test Beast',
        tipo: 'Corruptor',
        linhaDoTipo: 'Ínfero Médio (teste), neutro e mau',
        ca: 13,
        pv: 30,
        dadosDeVida: '4d8+12',
        iniciativa: 7,
        deslocamento: '9 m',
        atributos: { for: 14, des: 12, con: 16, int: 8, sab: 10, car: 8 },
        nd: '2',
        acoes: [{ nome: 'Garra', texto: 'Ataque corpo a corpo: +4, alcance 1,5 m. Acerto: 7 (1d10+2) de dano cortante.' }],
      },
    ],
  },
}

async function abrir(page: Page, rota: string, comLivro = true) {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}] })
  if (comLivro) nuvem.tabela('livros_dados').push(LIVRO)
  await page.goto(rota)
  return nuvem
}

const semRolagemLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test.describe('Bestiário com o livro da nuvem', () => {
  test('sem o livro, o bestiário não ganha a aba', async ({ page }) => {
    await abrir(page, '#/bestiario', false)
    await expect(page.locator('li.bestiario__item').first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^LdM 2024/ })).toHaveCount(0)
  })

  test('com o livro, há uma aba própria e o SRD continua', async ({ page }) => {
    await abrir(page, '#/bestiario')
    await page.getByRole('button', { name: 'LdM 2024 (1)' }).click()
    const item = page.locator('li.bestiario__item')
    await expect(item).toHaveCount(1)
    await item.locator('.bestiario__abrir').click()
    await expect(item.getByText('Ínfero Médio (teste), neutro e mau')).toBeVisible()
    await expect(item.getByText('Iniciativa', { exact: true })).toBeVisible()
    expect(await semRolagemLateral(page)).toBe(true)
    await page.getByRole('button', { name: /^SRD/ }).click()
    await expect(page.locator('li.bestiario__item', { hasText: 'Fera de Teste' })).toHaveCount(0)
    await expect(page.locator('li.bestiario__item').first()).toBeVisible()
  })

  test('no combate, o monstro do livro entra com a iniciativa impressa e ataca', async ({ page }) => {
    const nuvem = await abrir(page, '#/c/c1/combate')
    await acrescentar(page, 'Monstro')
    const janela = page.getByRole('dialog')
    await janela.getByRole('button', { name: 'LdM 2024 (1)' }).click()
    await janela.locator('li.bestiario__item', { hasText: 'Fera de Teste' }).getByRole('button', { name: 'Escolher' }).click()
    await janela.getByRole('button', { name: /Adicionar .*ao combate/ }).click()
    const linha = page.locator('li.combate__linha', { hasText: 'Fera de Teste' })
    await expect(linha).toBeVisible()
    expect(nuvem.tabela('participantes').find((x) => x.nome === 'Fera de Teste')).toMatchObject({ desempate: 7 })
    await linha.getByRole('button', { name: 'Fera de Teste', exact: true }).click()
    const ficha = page.getByRole('dialog')
    await expect(ficha.locator('[data-rolar="1d20+7"]')).toBeVisible()
    await expect(ficha.locator('[data-rolar="1d20+4"]')).toBeVisible()
    await expect(ficha.locator('[data-rolar="1d10+2"]')).toBeVisible()
  })

  test('na janela de escolher monstro, as abas ficam numa linha só e os filtros enchem a largura', async ({ page }) => {
    await abrir(page, '#/c/c1/combate')
    await acrescentar(page, 'Monstro')
    const janela = page.getByRole('dialog')
    await expect(janela.getByRole('button', { name: 'LdM 2024 (1)' })).toBeVisible()
    const abas = janela.getByRole('group', { name: 'Origem' })
    const caixas = await abas.getByRole('button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().toJSON()))
    expect(caixas).toHaveLength(3)
    expect(new Set(caixas.map((c) => Math.round(c.y))).size).toBe(1)
    const busca = (await janela.locator('.compendio__filtros input').boundingBox())!
    const tipo = (await janela.locator('.compendio__filtros select').last().boundingBox())!
    expect(Math.abs(tipo.x + tipo.width - (busca.x + busca.width))).toBeLessThanOrEqual(1)
  })

  test('o Guia lista o monstro do livro, marcado, com o link de imagens', async ({ page }) => {
    await abrir(page, '#/guia/monstros')
    await page.getByRole('searchbox').fill('Fera de Teste')
    const item = page.locator('details.compendio__item', { hasText: 'Fera de Teste' })
    await expect(item.getByText('LdM 2024', { exact: true })).toBeVisible()
    await item.locator('.compendio__titulo').click()
    const link = item.locator('.bloco-monstro__cabeca').getByRole('link', { name: 'Ver imagens' })
    await expect(link).toHaveAttribute('href', 'https://www.google.com/search?tbm=isch&q=D%26D%20Test%20Beast')
    expect(await semRolagemLateral(page)).toBe(true)
  })
})
