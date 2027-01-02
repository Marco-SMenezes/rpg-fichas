/**
 * O risco de prévia das ferramentas de traço (rio, rua, muralha, árvores, pincel, apagador), nos editores de
 * cidade e de região. Ele vive enquanto o dedo risca e, solto, até o mapa novo aparecer; qualquer outro fim do
 * gesto (dois dedos, espaço, botão trocado, captura perdida) o limpa na hora.
 */
import { useRef, useState } from 'react'

export function useTraco<P>() {
  const [traco, setTraco] = useState<P[]>([])
  const riscando = useRef(false)
  const limpar = () => {
    riscando.current = false
    setTraco((t) => (t.length ? [] : t))
  }
  return {
    traco,
    limpar,
    comecar(p: P) {
      riscando.current = true
      setTraco([p])
    },
    seguir(p: P) {
      if (riscando.current) setTraco((t) => [...t, p])
    },
    /** O dedo saiu: o risco fica na tela até `desenhado`. */
    soltar() {
      riscando.current = false
    },
    /** O mapa novo está na tela. Um risco começado enquanto ele era desenhado continua. */
    desenhado() {
      if (!riscando.current) limpar()
    },
    /** Em `onLostPointerCapture`: se o "soltou" não veio, o gesto acabou do mesmo jeito. */
    perdeu() {
      if (riscando.current) limpar()
    },
  }
}
