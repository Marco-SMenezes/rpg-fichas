import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

async function preencher(page: Page, senha: string, confirmacao = senha) {
  await page.locator('input[name="senha"]').fill(senha)
  await page.locator('input[name="confirmacao"]').fill(confirmacao)
  await page.getByRole('button', { name: 'Pedir a troca' }).click()
}

test('quem esqueceu escolhe a senha nova e recebe o código para passar ao dono', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { logado: false })
  await page.goto('#/campanhas')
  await page.getByLabel('E-mail').fill('ana@exemplo.com')
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click()
  await expect(page.getByLabel('E-mail')).toHaveValue('ana@exemplo.com')

  await preencher(page, 'Dragao42', 'Dragao43')
  await expect(page.getByRole('alert')).toHaveText('As duas senhas estão diferentes.')
  await preencher(page, 'dragao42')
  await expect(page.getByRole('alert')).toHaveText('Falta uma letra maiúscula na senha.')
  await preencher(page, 'Dragao42')
  await expect(page.getByRole('status')).toContainText('Diga este código ao dono do Tomo: 4821')
  expect(nuvem.chamadas).toContain('POST rpc/pedir_senha_nova')

  await page.getByRole('button', { name: 'Voltar para entrar' }).click()
  await expect(page.getByRole('button', { name: 'Esqueci minha senha' })).toBeVisible()
})

test('o dono confere o código e aprova em Contas', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page)
  nuvem.admin = true
  nuvem.pedidosDeSenha = [{ usuario: 'u1', email: 'ana@exemplo.com', nome: 'Ana', codigo: '4821', criado_em: '2026-12-28T12:00:00Z' }]
  await page.goto('#/contas')

  await expect(page.getByRole('heading', { name: 'Senhas esquecidas (1)' })).toBeVisible()
  await expect(page.getByText('código 4821')).toBeVisible()
  await page.getByRole('button', { name: 'Aprovar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Aprovar senha nova' })
  await expect(janela).toContainText('4821')
  await janela.getByRole('button', { name: 'O código confere' }).click()

  await expect(page.getByText('Senha nova de Ana aprovada.')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Senhas esquecidas/ })).toBeHidden()
  expect(nuvem.chamadas).toContain('POST rpc/aprovar_senha')
  expect(erros).toEqual([])
})
