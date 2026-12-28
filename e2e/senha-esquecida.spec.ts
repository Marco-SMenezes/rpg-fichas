import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem, vigiarErros, type NuvemSimulada } from './nuvem-simulada'

const janela = (page: Page) => page.getByRole('dialog', { name: 'Senha nova' })

async function abrirPedido(page: Page): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { logado: false })
  await page.goto('#/campanhas')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click()
  return nuvem
}

async function escolherSenha(page: Page, senha: string, confirmacao = senha) {
  await janela(page).locator('input[name="senha-nova"]').fill(senha)
  await janela(page).locator('input[name="confirmacao-nova"]').fill(confirmacao)
  await janela(page).getByRole('button', { name: 'Salvar senha' }).click()
}

test('pedir o link leva o e-mail já digitado e avisa para olhar o e-mail', async ({ page }) => {
  const nuvem = await abrirPedido(page)
  await expect(page.getByLabel('E-mail')).toHaveValue('ana@exemplo.com')
  await page.getByRole('button', { name: 'Enviar link' }).click()
  await expect(page.getByRole('status')).toContainText('Se houver uma conta com ana@exemplo.com')
  expect(nuvem.chamadas.some((c) => c.startsWith('POST recover'))).toBe(true)
  await page.getByRole('button', { name: 'Voltar para entrar' }).click()
  await expect(page.getByRole('button', { name: 'Esqueci minha senha' })).toBeVisible()
})

test('sem envio de e-mail, manda pedir ajuda ao dono', async ({ page }) => {
  const nuvem = await abrirPedido(page)
  nuvem.falhaNoEmail = 'Email address not authorized'
  await page.getByRole('button', { name: 'Enviar link' }).click()
  await expect(page.getByRole('alert')).toHaveText('O Tomo não conseguiu mandar o e-mail. Peça ajuda ao dono do Tomo.')
})

test('o link do e-mail em português abre a senha nova e salva', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { logado: false })
  await page.goto('?token_hash=abc&type=recovery')
  await escolherSenha(page, 'Dragao42', 'Dragao43')
  await expect(janela(page).getByRole('alert')).toHaveText('As duas senhas estão diferentes.')
  await escolherSenha(page, 'Dragao42')
  await expect(janela(page).getByRole('status')).toHaveText('Senha trocada. Você já está na sua conta.')
  expect(nuvem.chamadas.some((c) => c.startsWith('PUT user'))).toBe(true)
  expect(page.url()).not.toContain('token_hash')
  await janela(page).getByRole('button', { name: 'Continuar' }).click()
  await expect(janela(page)).toBeHidden()
  expect(erros).toEqual([])
})

test('o link padrão do Supabase, no mesmo navegador, abre a senha nova', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.goto('#/campanhas')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click()
  await page.getByRole('button', { name: 'Enviar link' }).click()
  await expect(page.getByRole('status')).toBeVisible()
  await page.goto('?code=abc')
  await escolherSenha(page, 'Dragao42')
  await expect(janela(page).getByRole('status')).toBeVisible()
  expect(page.url()).not.toContain('code=')
})

test('link vencido explica o que fazer', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.goto('?error=access_denied&error_code=otp_expired#error=access_denied&error_code=otp_expired')
  await expect(janela(page).getByRole('alert')).toContainText('venceu ou já foi usado')
  expect(page.url()).not.toContain('error')
})

test('link aberto em outro navegador explica o que fazer', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.goto('?code=abc')
  await expect(janela(page).getByRole('alert')).toContainText('mesmo navegador')
})
