import { useEffect } from 'react'
import { ConteudoRolador, Historico, UltimaRolagem, useRolador } from '../componentes/Rolador'
import { RolagensFavoritas } from '../componentes/RolagensFavoritas'
import { Topo } from '../componentes/Topo'

const MODOS = [
  ['desvantagem', 'Desvantagem'],
  ['normal', 'Normal'],
  ['vantagem', 'Vantagem'],
] as const

/** Aba Dados: o resultado grande no alto, os dados a um toque, as favoritas e o histórico. */
export function Dados() {
  const { rolar, modo, setModo, historico, limparHistorico } = useRolador()

  // Aqui o resultado já aparece grande no alto: o aviso flutuante de rolagem não precisa repetir.
  useEffect(() => {
    document.documentElement.classList.add('na-aba-dados')
    return () => document.documentElement.classList.remove('na-aba-dados')
  }, [])

  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina dados">
        <div className="lista__cabeca">
          <div>
            <h1>Dados</h1>
            <p className="suave">Rolagens livres. As da ficha também aparecem no histórico.</p>
          </div>
          <div className="segmentos" role="group" aria-label="Próxima rolagem de d20">
            {MODOS.map(([id, nome]) => (
              <button key={id} type="button" aria-pressed={modo === id} onClick={() => setModo(id)}>
                {nome}
              </button>
            ))}
          </div>
        </div>

        <UltimaRolagem rolagem={historico[0] ?? null} />

        <div className="dados__corpo">
          <div className="dados__rolar">
            <ConteudoRolador
              historico={historico}
              aoLimpar={limparHistorico}
              aoRolar={(e) => rolar(e, { rotulo: 'Rolagem livre' })}
              modo={modo}
              semHistorico
              opcoesRecolhidas
            />
            <RolagensFavoritas aoRolar={(expressao, nome) => rolar(expressao, { rotulo: nome })} />
          </div>
          <Historico historico={historico} aoLimpar={limparHistorico} />
        </div>
      </main>
    </>
  )
}
