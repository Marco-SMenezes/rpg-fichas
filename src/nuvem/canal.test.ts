import { RealtimeClient } from '@supabase/realtime-js'
import { describe, expect, it, vi } from 'vitest'

class SemRede {
  readyState = 0
  send() {}
  close() {}
}
const cliente = new RealtimeClient('ws://exemplo.invalid/realtime', { params: { apikey: 'x' }, transport: SemRede as never })
vi.mock('./nuvem', () => ({ obterCliente: async () => cliente, usuarioAtual: () => 'eu', depoisDeSincronizar: () => {} }))

const { ouvirCombate } = await import('./combate')
const esperar = () => new Promise((r) => setTimeout(r, 0))

describe('ouvir o combate ao trocar de tela', () => {
  it('a tela nova ganha o próprio canal, mesmo com o da tela anterior ainda saindo', async () => {
    const parar = ouvirCombate('camp', () => {})
    await esperar()
    const [velho] = cliente.getChannels()
    parar()
    ouvirCombate('camp', () => {})
    await esperar()
    expect(cliente.getChannels().filter((c) => c !== velho)).toHaveLength(1)
  })

  it('duas telas ouvindo ao mesmo tempo não dão erro', async () => {
    const antes = cliente.getChannels().length
    ouvirCombate('outra', () => {})
    ouvirCombate('outra', () => {})
    await esperar()
    expect(cliente.getChannels().length - antes).toBe(2)
  })
})
