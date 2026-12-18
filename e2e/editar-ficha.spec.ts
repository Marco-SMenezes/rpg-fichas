import { expect, test } from '@playwright/test'
import { guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import { escolherNoMenu } from './menus'

const kael = {
  ...criarPersonagem(
    {
      nome: 'Kael', conceito: '', jogador: '', racaId: 'humano', subracaId: null, classeId: 'ladino', antecedenteId: 'criminoso',
      metodoAtributos: 'manual', atributosBase: { for: 8, des: 16, con: 14, int: 12, sab: 14, car: 10 },
      periciasEscolhidas: ['percepcao', 'acrobacia', 'intuicao', 'investigacao'], especializacoes: ['percepcao', 'acrobacia'],
      ferramentasEscolhidas: ['Conjunto de dados', 'Kit de falsificação'], idiomasEscolhidos: ['Élfico'], equipamento: { 'arma-principal': 0, 'arma-secundaria': 0, pacote: 0 },
    },
    new Date('2026-01-01T00:00:00Z'),
  ),
  id: 'kael',
  anotacoes: 'Devo ouro ao Tavares',
}

test('Editar ficha reabre o assistente preenchido, muda o nome e mantém o resto', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [kael])
  await page.goto('#/p/kael')
  await escolherNoMenu(page, 'Mais ações da ficha', 'Editar ficha')
  await expect(page.getByRole('heading', { name: 'Nome e conceito' })).toBeVisible()
  const nome = page.getByLabel('Nome do personagem')
  await expect(nome).toHaveValue('Kael')
  await nome.fill('Kael Sombra')
  // pula direto para a revisão
  await page.getByRole('button', { name: /Revisão/ }).click()
  await expect(page.getByRole('heading', { name: 'Kael Sombra' })).toBeVisible()
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page.getByRole('heading', { name: 'Kael Sombra', level: 1 })).toBeVisible()
  await expect(page).toHaveURL(/#\/p\/kael$/)
  const salvos = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('tomo:personagens')).map(([, v]) => v).join(''))
  expect(salvos).toContain('Devo ouro ao Tavares')
})

test('Editar ficha salva do primeiro passo, sem percorrer o assistente', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [kael])
  await page.goto('#/p/kael')
  await escolherNoMenu(page, 'Mais ações da ficha', 'Editar ficha')
  await page.getByLabel('Nome do personagem').fill('Kael Rápido')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page).toHaveURL(/#\/p\/kael$/)
  await expect(page.getByRole('heading', { name: 'Kael Rápido', level: 1 })).toBeVisible()
})
