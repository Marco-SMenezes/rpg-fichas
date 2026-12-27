import { sinal } from '../../../../rolagem/rolagem'

/** O bônus de acerto de um cartão de ataque, com o rótulo em cima. */
export function BonusDeAcerto({ bonus }: { bonus: number }) {
  return (
    <span className="ataque__bonus ataque__bonus--rotulado numeros">
      <span className="ataque__rotulo">Acerto</span>
      {sinal(bonus)}
    </span>
  )
}

/** O dano de um cartão de ataque: rótulo e o dado numa etiqueta. Ataque sem dano não mostra nada. */
export function DanoDoCartao({ dano, tipo }: { dano: string; tipo: string }) {
  if (!dano) return null
  return (
    <span className="ataque__dano numeros">
      <span className="ataque__rotulo">Dano</span>
      <span className="ataque__dado">
        {dano} {tipo}
      </span>
    </span>
  )
}
