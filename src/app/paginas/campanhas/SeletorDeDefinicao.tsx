import { DEFINICOES, mudarDefinicao, useDefinicao } from '../../../mapas/definicao'

export function SeletorDeDefinicao() {
  const escolhida = useDefinicao()
  return (
    <div className="mapa__definicao">
      <span id="mapa-definicao">Definição</span>
      <div className="segmentos segmentos--iguais" role="group" aria-labelledby="mapa-definicao">
        {DEFINICOES.map((d) => (
          <button key={d.id} type="button" aria-pressed={escolhida === d.id} onClick={() => mudarDefinicao(d.id)}>
            {d.nome}
          </button>
        ))}
      </div>
    </div>
  )
}
