import type { Bloco } from '../../escudo/cartoes'

/** Parágrafos e tabelas de um cartão de consulta (o Escudo e o Guia mostram o mesmo conteúdo). */
export function ConteudoDoCartao({ blocos }: { blocos: Bloco[] }) {
  if (!blocos.length) return <p className="suave">Vazio.</p>
  return (
    <>
      {blocos.map((b, i) =>
        b.tipo === 'paragrafo' ? (
          <p key={i}>{b.texto}</p>
        ) : (
          <div key={i} className={`escudo__tabela${b.cabecalho.length >= 3 ? ' escudo__tabela--larga' : ''}`}>
            <table>
              <thead>
                <tr>
                  {b.cabecalho.map((h, j) => (
                    <th key={j} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.linhas.map((l, j) => (
                  <tr key={j}>
                    {l.map((cel, k) => (
                      <td key={k} data-rotulo={b.cabecalho[k]}>
                        {cel}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </>
  )
}
