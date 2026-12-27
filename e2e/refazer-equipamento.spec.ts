import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const anel = { uid: 'ganho', itemId: null, nome: 'Anel do rei', quantidade: 1, peso: 0, equipado: false, notas: '' }
const comAnel = () => {
  const p = guerreiro(3)
  return { ...p, periciasEscolhidas: ['percepcao', 'sobrevivencia'] as typeof p.periciasEscolhidas, inventario: [...p.inventario, anel] }
}

const inventario = (page: Page) =>
  page.evaluate(() =>
    (JSON.parse(localStorage.getItem('tomo:personagens:v1')!) as { inventario: { nome: string }[] }[])[0]!.inventario.map((i) => i.nome),
  )

async function abrirPasso(page: Page) {
  await page.goto('#/p/guerreiro-3/editar')
  await page.getByRole('button', { name: /Equipamento/ }).click()
  await page.getByRole('button', { name: 'Refazer equipamento' }).click()
}

test('Refazer equipamento troca só o que veio da criação', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [comAnel()])
  await abrirPasso(page)
  await expect(page.getByText('Troca só o que veio da criação')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page).toHaveURL(/#\/p\/guerreiro-3$/)
  expect(await inventario(page)).toContain('Anel do rei')
})

test('Ficha antiga avisa e confirma antes de trocar tudo', async ({ page }) => {
  const { daCriacao: _, ...antiga } = comAnel()
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [antiga])
  await abrirPasso(page)
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  expect(await inventario(page)).toContain('Anel do rei')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await page.getByRole('button', { name: 'Trocar e salvar' }).click()
  await expect(page).toHaveURL(/#\/p\/guerreiro-3$/)
  expect(await inventario(page)).not.toContain('Anel do rei')
})

test('Tocar num item da opção e da loja mostra tipo e dano', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [comAnel()])
  await abrirPasso(page)
  await page.getByRole('button', { name: 'Cota de malha', exact: true }).click()
  await expect(page.getByText('Armadura pesada.')).toBeVisible()
})
