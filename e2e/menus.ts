import type { Page } from '@playwright/test'

/** Abre um menu de ações (botão com `aria-label` ou texto `rotulo`) e escolhe o item. */
export async function escolherNoMenu(page: Page, rotulo: string, item: string) {
  await page.getByRole('button', { name: rotulo, exact: true }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** Combate: "Acrescentar" → Jogadores da mesa, Monstro ou Encontros. */
export const acrescentar = (page: Page, item: string) => escolherNoMenu(page, 'Acrescentar ao combate', item)
