import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, participante } from './nuvem-simulada'

test.describe('janelas do combate', () => {
  test('a janela de escolher monstro abre maior no computador e ocupa a largura no celular', async ({ page }, info) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}] })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Monstro', exact: true }).click()
    const largura = (await page.getByRole('dialog').boundingBox())!.width
    const tela = page.viewportSize()!.width
    if (info.project.name === 'computador') {
      expect(largura).toBeGreaterThanOrEqual(800)
      expect(largura).toBeLessThanOrEqual(tela - 32)
    } else {
      expect(largura).toBeLessThanOrEqual(tela)
    }
  })

  test('as outras janelas seguem com o tamanho de sempre', async ({ page }, info) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [participante({ id: 'lia', nome: 'Capitã Lia', usuario: null, personagem_id: null })],
    })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Condições de Capitã Lia' }).click()
    const largura = (await page.getByRole('dialog').boundingBox())!.width
    if (info.project.name === 'computador') expect(largura).toBeLessThanOrEqual(540)
  })
})
