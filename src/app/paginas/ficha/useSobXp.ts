import { useEffect, useState } from 'react'
import { fichaSobXp } from '../../../nuvem/nivel'
import { useNuvem } from '../../estado'

const chave = (fichaId: string) => `tomo:sob-xp:${fichaId}`

function lerGuardado(fichaId: string): boolean {
  try {
    return localStorage.getItem(chave(fichaId)) === '1'
  } catch {
    return false
  }
}

/**
 * Esta ficha está sob XP automático? Começa com a última resposta guardada no aparelho (sem resposta, falso),
 * pergunta à nuvem ao abrir e atualiza o que está guardado. Se a nuvem falhar, `fichaSobXp` devolve falso.
 */
export function useSobXp(fichaId: string): boolean {
  const [sobXp, setSobXp] = useState(() => lerGuardado(fichaId))
  // A sessão chega depois de abrir a página: só pergunta com a conta já entrada.
  const logado = useNuvem().status === 'logado'
  useEffect(() => {
    if (!logado) return
    let vivo = true
    void fichaSobXp(fichaId).then((resposta) => {
      if (!vivo) return
      setSobXp(resposta)
      try {
        localStorage.setItem(chave(fichaId), resposta ? '1' : '0')
      } catch {
        // Sem armazenamento: vale só nesta visita.
      }
    })
    return () => {
      vivo = false
    }
  }, [fichaId, logado])
  return sobXp
}
