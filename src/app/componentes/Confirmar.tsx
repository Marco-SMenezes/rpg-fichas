import { Dialogo } from './Dialogo'

/** Confirmação curta para desfazer o que, nas regras, normalmente só volta com descanso. */
export function Confirmar({
  aberto,
  titulo,
  acao,
  aoConfirmar,
  aoFechar,
}: {
  aberto: boolean
  titulo: string
  /** Texto do botão que confirma. */
  acao: string
  aoConfirmar: () => void
  aoFechar: () => void
}) {
  return (
    <Dialogo
      aberto={aberto}
      titulo={titulo}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao botao--primario"
            onClick={() => {
              aoConfirmar()
              aoFechar()
            }}
          >
            {acao}
          </button>
        </>
      }
    >
      <p>Isso normalmente só volta com descanso.</p>
    </Dialogo>
  )
}
