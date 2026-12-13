import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { campanha, EU, ligarNuvem, OUTRO } from './nuvem-simulada'
import type { Personagem } from '../src/regras/dnd5e/tipos'
const de = (ano: string) => `Aceitar fichas com regras de ${ano}`

test.describe('Campanha: edições aceitas', () => {
  test('nascem as duas ligadas; desligar uma grava e a última ligada não desliga', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [campanha({ id: 'c1', mestre: EU })] })
    await page.goto('#/c/c1')
    await page.getByRole('button', { name: 'Editar campanha', exact: true }).click()
    const a2014 = page.getByRole('checkbox', { name: de('2014') })
    const a2024 = page.getByRole('checkbox', { name: de('2024') })
    const guardada = () => nuvem.tabela('campanhas')[0]!.opcoes as Record<string, boolean>
    await expect(a2014).toBeChecked()
    await expect(a2024).toBeChecked()

    await a2024.click()
    await expect.poll(() => guardada()['edicao-2024']).toBe(false)
    await expect(a2024).not.toBeChecked()
    // Sobrou só a de 2014: ela não pode ser desligada.
    await expect(a2014).toBeDisabled()

    await a2024.click()
    await expect.poll(() => guardada()['edicao-2024']).toBe(true)
    await expect(a2014).toBeEnabled()
  })
})

test.describe('Ficha: edição que a campanha não aceita', () => {
  const abrir = async (page: Page, ficha: Personagem, opcoes: Record<string, boolean>) => {
    await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1', mestre: OUTRO, opcoes })],
      membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: ficha.id }],
    })
    await guardarFichas(page, [ficha])
    await page.goto(`#/p/${ficha.id}`)
  }
  const aviso = (page: Page) => page.getByText(/a campanha não aceita/)

  test('ficha de 2024 em campanha só 2014 é avisada, e segue aberta', async ({ page }) => {
    await abrir(page, { ...guerreiro(1), edicao: '2024' }, { 'edicao-2024': false })
    await expect(aviso(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Subir de nível' })).toBeEnabled()
  })

  test('ficha sem edição (2014) não recebe aviso numa campanha só 2014', async ({ page }) => {
    await abrir(page, guerreiro(1), { 'edicao-2024': false })
    await expect(page.getByRole('button', { name: 'Subir de nível' })).toBeEnabled()
    await expect(aviso(page)).toHaveCount(0)
  })
})
