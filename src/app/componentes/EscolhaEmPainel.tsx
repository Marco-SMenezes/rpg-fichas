import { useState, type ReactNode } from 'react'
import { Dialogo } from './Dialogo'

export interface OpcaoDoPainel {
  id: string
  nome: string
  /** Selo ao lado do nome (ex.: a edição). */
  selo?: ReactNode
  /** Linha antes da descrição (ex.: pré-requisito). */
  antes?: ReactNode
  /** O que a opção faz. */
  detalhe?: ReactNode
  /** Por que não dá para escolher agora; a opção aparece apagada. */
  motivo?: string | null
  /** Bloqueada sem motivo escrito (ex.: já escolhida em outro campo). */
  desativada?: boolean
  /** Texto extra para a busca encontrar (efeito, pré-requisito). */
  busca?: string
}

interface Props {
  /** Título do painel e nome da lista. */
  titulo: string
  opcoes: OpcaoDoPainel[]
  valor: string | null | undefined
  aoEscolher: (id: string) => void
  /** Texto do botão quando nada foi escolhido. */
  textoEscolher?: string
  /** Texto do botão quando já há uma escolha. */
  textoTrocar?: string
  rotuloBusca?: string
  /** Mostra a escolha feita (com descrição) acima do botão. Desligue quando quem usa já mostra. */
  mostrarEscolhida?: boolean
}

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/**
 * Botão que abre um painel com todas as opções e o que cada uma faz. Escolher fecha o painel.
 * Usado nas listas longas (talentos, ferramentas, escolhas de classe com muitas opções).
 */
export function EscolhaEmPainel({
  titulo,
  opcoes,
  valor,
  aoEscolher,
  textoEscolher = 'Escolher',
  textoTrocar = 'Trocar',
  rotuloBusca = 'Procurar',
  mostrarEscolhida = true,
}: Props) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const escolhida = opcoes.find((o) => o.id === valor)
  const termo = semAcento(busca.trim())
  const visiveis = termo
    ? opcoes.filter((o) => semAcento(`${o.nome} ${o.busca ?? ''} ${typeof o.detalhe === 'string' ? o.detalhe : ''}`).includes(termo))
    : opcoes

  const fechar = () => {
    setAberto(false)
    setBusca('')
  }
  const escolher = (id: string) => {
    if (id !== valor) aoEscolher(id)
    fechar()
  }

  return (
    <div className="escolha-painel">
      {mostrarEscolhida && escolhida && (
        <div className="escolha-painel__escolhida">
          <strong>
            {escolhida.nome}
            {escolhida.selo}
          </strong>
          {escolhida.antes && <span className="campo__ajuda">{escolhida.antes}</span>}
          {escolhida.detalhe && <span className="campo__ajuda">{escolhida.detalhe}</span>}
          {escolhida.motivo && <span className="campo__ajuda opcao__motivo">{escolhida.motivo}</span>}
        </div>
      )}
      <div>
        <button type="button" className={escolhida ? 'botao botao--fantasma' : 'botao'} aria-haspopup="dialog" onClick={() => setAberto(true)}>
          {escolhida ? textoTrocar : textoEscolher}
        </button>
      </div>

      <Dialogo aberto={aberto} titulo={titulo} aoFechar={fechar} larga>
        {opcoes.length > 8 && (
          <label className="campo">
            <span className="rotulo">{rotuloBusca}</span>
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou efeito…" autoComplete="off" />
          </label>
        )}
        <div className="lista-opcoes escolha-painel__lista" role="radiogroup" aria-label={titulo}>
          {visiveis.map((o) => {
            const bloqueada = (!!o.motivo || !!o.desativada) && o.id !== valor
            return (
              <label key={o.id} className="opcao">
                <input
                  type="radio"
                  name={`painel-${titulo}`}
                  checked={o.id === valor}
                  disabled={bloqueada}
                  onChange={() => escolher(o.id)}
                  // Tocar na opção que já estava escolhida também fecha o painel.
                  onClick={() => o.id === valor && fechar()}
                />
                <span className="opcao__texto">
                  <span className="opcao__titulo">
                    {o.nome}
                    {o.selo}
                  </span>
                  {o.antes && <span className="opcao__detalhe">{o.antes}</span>}
                  {o.detalhe && <span className="opcao__detalhe">{o.detalhe}</span>}
                  {o.motivo && <span className="opcao__detalhe opcao__motivo">{o.motivo}</span>}
                </span>
              </label>
            )
          })}
          {visiveis.length === 0 && <p className="suave">Nada com esse nome ou efeito.</p>}
        </div>
      </Dialogo>
    </div>
  )
}
