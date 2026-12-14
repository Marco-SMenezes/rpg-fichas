import { ETIQUETAS, nomeDaEtiqueta, type EtiquetaId } from '../../anotacoes/etiquetas'

/** Selo colorido de uma etiqueta; o nome vem escrito, a cor só reforça. */
export function EtiquetaDeAnotacao({ id }: { id: EtiquetaId | null | undefined }) {
  if (!id) return null
  return <span className={`etiqueta etiqueta--${id}`}>{nomeDaEtiqueta(id)}</span>
}

/** Botões para ver só uma etiqueta (tocar de novo desliga). */
export function FiltroDeEtiqueta({ valor, aoMudar }: { valor: EtiquetaId | null; aoMudar: (e: EtiquetaId | null) => void }) {
  return (
    <div className="etiquetas__filtro" role="group" aria-label="Mostrar só">
      {ETIQUETAS.map((e) => (
        <button
          key={e.id}
          type="button"
          className={`etiqueta etiqueta--${e.id} etiqueta--botao`}
          aria-pressed={valor === e.id}
          onClick={() => aoMudar(valor === e.id ? null : e.id)}
        >
          {e.nome}
        </button>
      ))}
    </div>
  )
}
