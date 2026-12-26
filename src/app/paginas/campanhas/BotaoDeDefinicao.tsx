import { mudarAlta, useAlta } from '../../../mapas/definicao'

export function BotaoDeDefinicao() {
  const alta = useAlta()
  return (
    <button type="button" className="botao" aria-pressed={alta} onClick={() => mudarAlta(!alta)}>
      Alta definição
    </button>
  )
}
