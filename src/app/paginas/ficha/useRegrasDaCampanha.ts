import { useEffect, useState } from 'react'
import { perguntarRegrasDaCampanha, type RegrasDaFicha } from '../../../nuvem/nivel'
import { useNuvem } from '../../estado'

const chave = (fichaId: string) => `tomo:regras-campanha:${fichaId}`
/** Onde a resposta do XP ficava antes das opções de campanha: continua valendo como resposta guardada. */
const chaveAntiga = (fichaId: string) => `tomo:sob-xp:${fichaId}`

const NADA: RegrasDaFicha = { sobXp: false, opcoes: {} }

function lerGuardado(fichaId: string): RegrasDaFicha | null {
  try {
    const bruto = localStorage.getItem(chave(fichaId))
    if (bruto) {
      const r = JSON.parse(bruto) as Partial<RegrasDaFicha>
      return { sobXp: r.sobXp === true, opcoes: r.opcoes ?? {} }
    }
    const antiga = localStorage.getItem(chaveAntiga(fichaId))
    return antiga === null ? null : { sobXp: antiga === '1', opcoes: {} }
  } catch {
    return null
  }
}

function guardar(fichaId: string, regras: RegrasDaFicha) {
  try {
    localStorage.setItem(chave(fichaId), JSON.stringify(regras))
  } catch {
    // Sem armazenamento: vale só nesta visita.
  }
}

export type Conferencia = 'ok' | 'conferindo' | 'falhou'

/**
 * O que as campanhas impõem a esta ficha. Começa com a última resposta guardada no aparelho, pergunta à nuvem ao abrir,
 * ao voltar para a aba e quando a internet volta. Sem resposta guardada, quem está com a conta conectada espera a nuvem
 * (`conferindo` ou `falhou`); sem conta, nada se aplica.
 */
export function useRegrasDaCampanha(fichaId: string, perguntar = true): RegrasDaFicha & { conferencia: Conferencia } {
  const [resposta, setResposta] = useState(() => lerGuardado(fichaId))
  const [falhou, setFalhou] = useState(false)
  // A sessão chega depois de abrir a página: só pergunta com a conta já entrada.
  const { status } = useNuvem()
  useEffect(() => {
    if (status !== 'logado' || !perguntar) return
    let vivo = true
    const conferir = () =>
      void perguntarRegrasDaCampanha(fichaId).then((nova) => {
        if (!vivo) return
        setFalhou(nova === null)
        if (!nova) return
        setResposta(nova)
        guardar(fichaId, nova)
      })
    conferir()
    window.addEventListener('focus', conferir)
    window.addEventListener('online', conferir)
    return () => {
      vivo = false
      window.removeEventListener('focus', conferir)
      window.removeEventListener('online', conferir)
    }
  }, [fichaId, status, perguntar])

  const semConta = status === 'deslogado' || status === 'desligada'
  const conferencia: Conferencia = resposta || !perguntar || semConta ? 'ok' : falhou ? 'falhou' : 'conferindo'
  return { ...(resposta ?? NADA), conferencia }
}
