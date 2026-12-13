import { expect, test } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test.beforeEach(async ({ page }) => {
  await ligarNuvem(page, { logado: false })
})

test('criar um personagem: o papel é o primeiro campo e vem Inimigo', async ({ page }) => {
  await page.goto('#/bestiario')
  await page.getByRole('button', { name: 'Novo personagem' }).click()

  const identidade = page.locator('section.bloco', { has: page.getByRole('heading', { name: 'Identidade' }) })
  const papel = identidade.getByRole('group', { name: 'Papel' })
  await expect(papel).toBeVisible()
  // O grupo do papel vem antes de qualquer outro campo da seção.
  const primeiro = identidade.locator('> *').nth(1)
  await expect(primeiro.getByRole('group', { name: 'Papel' })).toBeVisible()
  await expect(papel.getByRole('button', { name: 'Inimigo' })).toHaveAttribute('aria-pressed', 'true')

  await papel.getByRole('button', { name: 'Aliado' }).click()
  await expect(papel.getByRole('button', { name: 'Aliado' })).toHaveAttribute('aria-pressed', 'true')
  await expect(identidade.getByText('a mesa vê a vida dele')).toBeVisible()

  await identidade.getByLabel('Nome', { exact: true }).fill('Capitã Lia')
  await page
    .getByRole('link', { name: 'Voltar' })
    .click()
    .catch(() => page.goBack())
  await page.goto('#/bestiario')
  const item = page.locator('li.bestiario__item', { hasText: 'Capitã Lia' })
  await expect(item).toBeVisible()
  await expect(item.getByText('Aliado', { exact: true })).toBeVisible()
})

test('a lista mostra a etiqueta de cada papel', async ({ page }) => {
  await guardarPersonagensDoMestre(page, [
    personagemDoMestre('Orc Chefe', 'inimigo'),
    personagemDoMestre('Capitã Lia', 'aliado'),
    personagemDoMestre('Mercador Bram', 'npc'),
  ])
  await page.goto('#/bestiario')
  await expect(page.locator('li.bestiario__item', { hasText: 'Orc Chefe' }).locator('.etiqueta--inimigo')).toHaveText('Inimigo')
  await expect(page.locator('li.bestiario__item', { hasText: 'Capitã Lia' }).locator('.etiqueta--aliado')).toHaveText('Aliado')
  await expect(page.locator('li.bestiario__item', { hasText: 'Mercador Bram' }).locator('.etiqueta').first()).toHaveText('NPC')
})

test('os textos falam de personagens', async ({ page }) => {
  await page.goto('#/bestiario')
  await expect(page.getByRole('button', { name: /Meus personagens \(0\)/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Novo personagem' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exportar meus personagens' })).toBeVisible()
  // Sem personagens a página abre na aba do SRD; a mensagem vazia é a da aba Meus personagens.
  await page.getByRole('button', { name: /Meus personagens \(0\)/ }).click()
  await expect(page.getByText('Você ainda não tem personagens próprios.')).toBeVisible()
  await expect(page.getByText('Novo monstro')).toHaveCount(0)
  await expect(page.getByText('Meus monstros')).toHaveCount(0)
})
