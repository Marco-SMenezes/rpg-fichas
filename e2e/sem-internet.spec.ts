import { expect, test } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'
import { guardarFichas, guerreiro } from './fichas'

// Os outros testes bloqueiam o service worker; aqui ele é o assunto.
test.use({ serviceWorkers: 'allow' })

const servicoPronto = () => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)

test('o manifesto e os ícones de instalar existem', async ({ page, request }) => {
  await page.goto('./')
  const endereco = await page.locator('link[rel="manifest"]').evaluate((l: HTMLLinkElement) => l.href)
  const manifesto = await (await request.get(endereco)).json()
  expect(manifesto.display).toBe('standalone')
  for (const icone of manifesto.icons) expect((await request.get(new URL(icone.src, endereco).href)).ok()).toBe(true)
  expect((await request.get(new URL('icones/apple-touch-icon.png', endereco).href)).ok()).toBe(true)
})

test('sem internet a ficha abre, muda e a mudança sobe quando a conexão volta', async ({ page, context }) => {
  const nuvem = await ligarNuvem(page)
  const ficha = guerreiro(3)
  await guardarFichas(page, [ficha])
  await page.goto('./')
  await expect.poll(() => page.evaluate(servicoPronto)).toBe(true)
  await expect.poll(() => nuvem.tabela('personagens').length).toBe(1)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: /^Guerreiro 3/ }).click()
  await expect(page.getByRole('heading', { name: 'Guerreiro 3' })).toBeVisible()
  expect(
    await page.evaluate(() =>
      fetch('./nao-guardado').then(
        () => 'com rede',
        () => 'sem rede',
      ),
    ),
  ).toBe('sem rede')

  // A mudança fica no aparelho (o addInitScript regrava a lista a cada carga, então confere sem recarregar).
  await page.evaluate(() => {
    const lista = JSON.parse(localStorage.getItem('tomo:personagens:v1')!)
    lista[0] = { ...lista[0], nome: 'Mudou sem rede', atualizadoEm: new Date().toISOString() }
    localStorage.setItem('tomo:personagens:v1', JSON.stringify(lista))
  })
  await context.setOffline(false)
  await expect.poll(() => (nuvem.tabela('personagens')[0]?.dados as { nome?: string })?.nome).toBe('Mudou sem rede')
})

test('mudou aqui e na nuvem: fica a mais nova e a outra vira cópia', async ({ page }) => {
  const nuvem = await ligarNuvem(page)
  const ficha = { ...guerreiro(3), atualizadoEm: '2026-01-01T10:00:00.000Z' }
  const daNuvem = { ...ficha, nome: 'Da nuvem', atualizadoEm: '2026-01-01T12:00:00.000Z' }
  nuvem
    .tabela('personagens')
    .push({ id: ficha.id, dono: '00000000-0000-0000-0000-00000000000a', dados: daNuvem, atualizado_em: daNuvem.atualizadoEm, excluido: false })
  await page.addInitScript(
    ([id, quando]) => localStorage.setItem('tomo:sincronizado:v1', JSON.stringify({ [id!]: [quando] })),
    [ficha.id, ficha.atualizadoEm],
  )
  await guardarFichas(page, [{ ...ficha, nome: 'Daqui', atualizadoEm: '2026-01-01T11:00:00.000Z' }])
  await page.goto('./')
  await expect(page.getByRole('button', { name: /^Daqui \(outra versão\)/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Da nuvem/ })).toBeVisible()
  await expect.poll(() => nuvem.tabela('personagens').length).toBe(2)
})
