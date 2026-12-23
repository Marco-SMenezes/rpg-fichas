import { expect, test } from '@playwright/test'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import { guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const grog = {
  ...criarPersonagem(
    {
      nome: 'Grog',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId: 'barbaro',
      antecedenteId: 'soldado',
      metodoAtributos: 'manual',
      atributosBase: { for: 15, des: 13, con: 13, int: 9, sab: 11, car: 13 },
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: ['Conjunto de dados'],
      idiomasEscolhidos: ['Anão'],
      equipamento: {},
    },
    new Date('2026-01-01T00:00:00Z'),
  ),
  id: 'grog',
}

const aba = (page: import('@playwright/test').Page, nome: string) =>
  page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: nome })

test('Fúria ligada dá vantagem de Força sem perguntar, e desligada não dá', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [grog])
  await page.goto('#/p/grog')
  await aba(page, 'Combate').click()
  await page.getByRole('group', { name: 'Fúria' }).getByRole('button', { name: 'Em fúria' }).click()
  await aba(page, 'Geral').click()
  await page.locator('button.linha', { hasText: 'Força' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  const resultado = page.locator('.resultado')
  await expect(resultado).toContainText('Resistência de Força (Fúria)')
  await expect(resultado).toContainText('vantagem')

  await aba(page, 'Combate').click()
  await page.getByRole('group', { name: 'Fúria' }).getByRole('button', { name: 'Fora' }).click()
  await aba(page, 'Geral').click()
  await page.locator('button.linha', { hasText: 'Força' }).click()
  await expect(page.locator('.resultado')).not.toContainText('Fúria')
})
