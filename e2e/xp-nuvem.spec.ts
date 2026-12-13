import { expect, test, type Page } from '@playwright/test'
import { campanha, EU, ligarNuvem, OUTRO } from './nuvem-simulada'

// Confere a nuvem simulada contra o que a migração 0025 faz no banco (o cliente em si é testado em src/nuvem/nivel.test.ts).
const URL = 'https://msvdwmrpzgyexjmcxsje.supabase.co/rest/v1'

async function pedir(page: Page, metodo: string, caminho: string, corpo?: unknown) {
  return page.evaluate(
    async ([u, m, c]) => {
      const r = await fetch(u as string, {
        method: m as string,
        headers: { 'content-type': 'application/json' },
        body: c ? JSON.stringify(c) : undefined,
      })
      return { status: r.status, corpo: await r.json().catch(() => null) }
    },
    [`${URL}/${caminho}`, metodo, corpo] as const,
  )
}

test.describe('XP na nuvem simulada', () => {
  test('a mesa traz xp e subida liberada, e a campanha nasce sem XP automático', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1' }), campanha({ id: 'c2', xp_automatico: true })],
      membros: [
        { campanha_id: 'c2', usuario: EU, personagem_id: 'f1', xp: 300, subida_liberada: true },
        { campanha_id: 'c2', usuario: OUTRO, personagem_id: null },
      ],
    })
    expect(nuvem.tabela('campanhas')[0]!.xp_automatico).toBe(false)
    await page.goto('#/campanhas')
    const r = await pedir(page, 'POST', 'rpc/mesa_da_campanha', { c: 'c2' })
    expect(r.corpo).toMatchObject([
      { personagem_id: 'f1', xp: 300, subida_liberada: true },
      { personagem_id: null, xp: null, subida_liberada: false },
    ])
  })

  test('confirmar_ajuste_de_nivel marca aplicado só no meu recado e aceita a segunda chamada', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c2', xp_automatico: true })],
      membros: [{ campanha_id: 'c2', usuario: EU, personagem_id: 'f1' }],
    })
    nuvem
      .tabela('ajustes_de_nivel')
      .push(
        { id: 1, campanha_id: 'c2', usuario: EU, personagem_id: 'f1', xp: 50, liberar: null, aplicado: false },
        { id: 2, campanha_id: 'c2', usuario: OUTRO, personagem_id: 'f9', xp: null, liberar: true, aplicado: false },
      )
    await page.goto('#/campanhas')
    expect((await pedir(page, 'POST', 'rpc/confirmar_ajuste_de_nivel', { a: 1 })).status).toBe(200)
    expect((await pedir(page, 'POST', 'rpc/confirmar_ajuste_de_nivel', { a: 1 })).status).toBe(200)
    await pedir(page, 'POST', 'rpc/confirmar_ajuste_de_nivel', { a: 2 })
    expect(nuvem.tabela('ajustes_de_nivel').map((x) => x.aplicado)).toEqual([true, false])
    // O filtro de pendentes do cliente: usuario=eq.EU & aplicado=eq.false.
    const pend = await pedir(page, 'GET', `ajustes_de_nivel?select=*&usuario=eq.${EU}&aplicado=eq.false&order=id`)
    expect(pend.corpo).toEqual([])
  })

  test('inserir recado de nível guarda com id numérico, aplicado falso, e só vale com XP automático e membro', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1' }), campanha({ id: 'c2', xp_automatico: true })],
      membros: [
        { campanha_id: 'c1', usuario: OUTRO, personagem_id: 'f1' },
        { campanha_id: 'c2', usuario: OUTRO, personagem_id: 'f1' },
      ],
    })
    await page.goto('#/campanhas')
    const recado = { campanha_id: 'c2', usuario: OUTRO, personagem_id: 'f1', xp: 80 }
    expect((await pedir(page, 'POST', 'ajustes_de_nivel', recado)).status).toBe(200)
    expect((await pedir(page, 'POST', 'ajustes_de_nivel', { ...recado, campanha_id: 'c1' })).status).toBe(403)
    expect((await pedir(page, 'POST', 'ajustes_de_nivel', { ...recado, personagem_id: 'outra' })).status).toBe(403)
    expect(nuvem.tabela('ajustes_de_nivel')).toMatchObject([{ id: 1, campanha_id: 'c2', xp: 80, aplicado: false }])
  })
})
