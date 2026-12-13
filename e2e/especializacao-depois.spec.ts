import { expect, test } from '@playwright/test'
import { guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'

// Ladino que foi criado sem escolher a Especialização.
const kael = {
  ...criarPersonagem(
    {
      nome: 'Kael', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'ladino', antecedenteId: 'criminoso',
      metodoAtributos: 'manual', atributosBase: { for: 8, des: 16, con: 14, int: 12, sab: 14, car: 10 },
      periciasEscolhidas: ['furtividade', 'percepcao', 'acrobacia', 'intuicao'], especializacoes: [],
      ferramentasEscolhidas: ['Conjunto de dados'], idiomasEscolhidos: [], equipamento: { 'arma-principal': 0, 'arma-secundaria': 0, pacote: 0 },
    },
    new Date('2026-01-01T00:00:00Z'),
  ),
  id: 'kael',
}

test('dá para marcar a Especialização numa ficha já criada, e ela aparece nos bônus', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [kael])
  await page.goto('#/p/kael')
  await page.getByRole('button', { name: 'Perícias', exact: true }).click()
  await page.getByRole('button', { name: 'Marcar especialização' }).click()
  await page.getByLabel('Especialização em Furtividade').check()
  await expect(page.getByRole('button', { name: /^Furtividade/ })).toContainText('+7')
  await page.getByLabel('Especialização em Furtividade').uncheck()
  await expect(page.getByRole('button', { name: /^Furtividade/ })).toContainText('+5')
  await page.getByLabel('Especialização em Furtividade').check()
  await page.getByLabel('Especialização em Percepção').check()
  await page.getByLabel('Especialização em Acrobacia').check()
  await expect(page.getByText(/Atenção: há mais Especializações/)).toBeVisible()
})
