/** A barra de cima do mapa aberto em tela cheia. Os botões ficam nela, para nada cobrir o desenho. */
import type { ReactNode } from 'react'
import { Icone } from '../../componentes/Icone'
import '../../estilos/mapas.css'

export function TopoDoMapa({
  voltar,
  nome,
  aoRenomear,
  estado,
  ajustes,
  aoAjustar,
  children,
}: {
  voltar: string
  nome: string
  aoRenomear?: (nome: string) => void
  estado?: string
  /** Só no editor: no celular os ajustes do mapa ficam guardados neste botão. */
  ajustes?: boolean
  aoAjustar?: () => void
  children?: ReactNode
}) {
  return (
    <div className="editor-mapa__topo">
      <a className="botao botao--fantasma botao--icone" href={voltar} aria-label="Voltar aos mapas" title="Voltar aos mapas">
        <Icone nome="voltar" />
      </a>
      {aoRenomear ? (
        <label className="mapas__nome">
          <span className="editor-mapa__rotulo">Nome</span>
          <input value={nome} maxLength={80} onChange={(e) => aoRenomear(e.target.value)} />
        </label>
      ) : (
        <h2>{nome}</h2>
      )}
      {estado !== undefined && (
        <span className="suave editor-mapa__estado" role="status">
          {estado}
        </span>
      )}
      {children}
      {aoAjustar && (
        <button type="button" className="botao editor-mapa__abrir-ajustes" aria-pressed={ajustes} onClick={aoAjustar}>
          Ajustes
        </button>
      )}
    </div>
  )
}

export function BotoesDoMapa({
  aoDesfazer,
  podeDesfazer,
  aoDiminuir,
  podeDiminuir,
  aoAumentar,
  podeAumentar,
}: {
  aoDesfazer?: () => void
  podeDesfazer?: boolean
  aoDiminuir: () => void
  podeDiminuir: boolean
  aoAumentar: () => void
  podeAumentar: boolean
}) {
  return (
    <div className="editor-mapa__botoes">
      {aoDesfazer && (
        <button type="button" className="botao" disabled={!podeDesfazer} onClick={aoDesfazer}>
          Desfazer
        </button>
      )}
      <button type="button" className="botao botao--icone" aria-label="Diminuir o zoom" disabled={!podeDiminuir} onClick={aoDiminuir}>
        <Icone nome="menos" />
      </button>
      <button type="button" className="botao botao--icone" aria-label="Aumentar o zoom" disabled={!podeAumentar} onClick={aoAumentar}>
        <Icone nome="mais" />
      </button>
    </div>
  )
}
