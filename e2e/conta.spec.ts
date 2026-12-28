import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

// No modo "Criar conta" a ajuda fica dentro do rótulo; o name é estável.
const campoSenha = (page: Page) => page.locator('input[name="senha"]')
const campoConfirmacao = (page: Page) => page.locator('input[name="confirmacao"]')

test.beforeEach(async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.goto('#/campanhas')
})

test('criar conta mostra a regra da senha e aponta o que falta', async ({ page }) => {
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Pelo menos 8 caracteres, com letra maiúscula, minúscula e número.')).toBeVisible()
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')

  await campoSenha(page).fill('dragao42')
  await campoConfirmacao(page).fill('dragao42')
  await page.getByRole('button', { name: 'Pedir conta' }).click()
  await expect(page.getByRole('alert')).toHaveText('Falta uma letra maiúscula na senha.')

  await campoSenha(page).fill('Dragaozinho')
  await campoConfirmacao(page).fill('Dragaozinho')
  await page.getByRole('button', { name: 'Pedir conta' }).click()
  await expect(page.getByRole('alert')).toHaveText('Falta um número na senha.')
})

test('senha boa cria a conta e entra', async ({ page }) => {
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await campoSenha(page).fill('Dragao42')
  await campoConfirmacao(page).fill('Dragao42')
  await page.getByRole('button', { name: 'Pedir conta' }).click()
  await expect(page.getByRole('heading', { name: 'Você mestra' })).toBeVisible()
})

test('senhas diferentes não criam a conta', async ({ page }) => {
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await campoSenha(page).fill('Dragao42')
  await campoConfirmacao(page).fill('Dragao43')
  await page.getByRole('button', { name: 'Pedir conta' }).click()
  await expect(page.getByRole('alert')).toHaveText('As duas senhas estão diferentes.')
  await expect(page.getByRole('heading', { name: 'Você mestra' })).toBeHidden()
})

test('entrar não pede confirmação de senha', async ({ page }) => {
  await expect(campoSenha(page)).toBeVisible()
  await expect(campoConfirmacao(page)).toHaveCount(0)
})

test('entrar com senha antiga curta não é barrado no site', async ({ page }) => {
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await campoSenha(page).fill('abc123')
  await page.locator('form.conta--form').getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Você mestra' })).toBeVisible()
})

test('o botão do olho mostra e esconde a senha', async ({ page }) => {
  const senha = campoSenha(page)
  await expect(senha).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(senha).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Esconder senha' }).click()
  await expect(senha).toHaveAttribute('type', 'password')
})
