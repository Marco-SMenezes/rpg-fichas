/** No modo "Números", a lista embaixo do mapa diz qual é qual. */
export function ListaDeNumeros<T extends { nome: string }>({
  lugares,
  marcado,
  aoTocar,
}: {
  lugares: readonly T[]
  marcado: T | null
  aoTocar: (l: T) => void
}) {
  if (!lugares.length) return null
  return (
    <ol className="regiao__numeros" aria-label="Lugares do mapa">
      {lugares.map((l, i) => (
        <li key={i}>
          <button type="button" aria-pressed={l === marcado} onClick={() => aoTocar(l)}>
            <span>{i + 1}.</span> {l.nome}
          </button>
        </li>
      ))}
    </ol>
  )
}
