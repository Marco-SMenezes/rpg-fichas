import { useRef, useState, type ReactNode } from 'react'
import type { MembroDaMesa } from '../../../nuvem/campanhas'
import { enviarLiberacao, enviarLiberacaoDoMestre, enviarXp, type RecadoDeNivel } from '../../../nuvem/nivel'
import type { LiberacaoDoMestre } from '../../../regras/sistemas'
import { Dialogo } from '../../componentes/Dialogo'
import { MenuDeAcoes, type AcaoDoMenu } from '../../componentes/MenuDeAcoes'

const XP_MAXIMO = 1_000_000

/**
 * O que o mestre faz por um jogador da mesa (XP, subida de nível e liberações), guardado no menu ⋮ da linha.
 * Recebe os outros botões da linha: os de antes e os de depois do menu.
 */
export function AcoesDoMembro({
  membro,
  campanhaId,
  comXp,
  liberacoes,
  pendentes,
  aoMudar,
  antes,
  depois,
}: {
  membro: MembroDaMesa
  campanhaId: string
  comXp: boolean
  liberacoes: LiberacaoDoMestre[]
  pendentes: RecadoDeNivel[]
  /** Depois de enviar: quem chama relê os recados pendentes. */
  aoMudar: () => void | Promise<void>
  antes?: ReactNode
  depois?: ReactNode
}) {
  const [texto, setTexto] = useState('')
  const [dandoXp, setDandoXp] = useState(false)
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const nome = membro.apelido || membro.personagem_nome || 'jogador'
  const idAviso = `aviso-xp-${membro.usuario}`
  const doMembro = pendentes.filter((p) => p.usuario === membro.usuario && p.personagem_id === membro.personagem_id)
  const aguardando = doMembro.length > 0
  // Já liberada (na ficha ou num recado ainda não aplicado): outro toque só criaria um recado repetido.
  const jaLiberada = membro.subida_liberada === true || doMembro.some((p) => p.liberar === true)
  const temMenu = comXp || liberacoes.length > 0
  const nivelEXp = [membro.nivel != null && `Nível ${membro.nivel}`, membro.xp != null && `${membro.xp.toLocaleString('pt-BR')} XP`]
    .filter(Boolean)
    .join(' · ')

  async function enviar(tarefa: () => Promise<unknown>, falha: string): Promise<boolean> {
    setOcupado(true)
    setAviso('')
    try {
      await tarefa()
    } catch {
      setAviso(falha)
      setOcupado(false)
      return false
    }
    setOcupado(false)
    try {
      await aoMudar()
    } catch {
      // O recado já foi enviado; só a lista de pendentes não atualizou.
    }
    return true
  }

  async function darXp() {
    const valor = texto.trim()
    const n = Number(valor)
    if (!/^\d+$/.test(valor) || n < 1 || n > XP_MAXIMO) {
      setAviso('Digite um número inteiro de 1 a 1.000.000.')
      campo.current?.focus()
      return
    }
    if (await enviar(() => enviarXp(campanhaId, membro.usuario, membro.personagem_id!, n), 'Não foi possível enviar o XP.')) fechar()
  }

  function fechar() {
    setDandoXp(false)
    setTexto('')
    setAviso('')
  }

  const acoes: AcaoDoMenu[] = [
    ...(comXp
      ? [
          {
            texto: 'Dar XP',
            detalhe: nivelEXp,
            desabilitado: ocupado,
            aoEscolher: () => {
              setAviso('')
              setDandoXp(true)
            },
          },
          {
            texto: jaLiberada ? 'Subida liberada' : 'Liberar subida',
            detalhe: jaLiberada ? 'A subida de nível já está liberada.' : 'Deixa o jogador subir um nível.',
            desabilitado: ocupado || jaLiberada,
            aoEscolher: () =>
              void enviar(() => enviarLiberacao(campanhaId, membro.usuario, membro.personagem_id!), 'Não foi possível liberar a subida.'),
          },
        ]
      : []),
    ...liberacoes.map((x) => ({
      texto: x.rotulo,
      detalhe: x.detalhe,
      desabilitado: ocupado,
      aoEscolher: () =>
        void enviar(
          () => enviarLiberacaoDoMestre(campanhaId, membro.usuario, membro.personagem_id!, x.chave),
          'Não foi possível enviar a liberação.',
        ),
    })),
  ]

  return (
    <>
      <span className="mesa__acoes">
        {antes}
        {temMenu && <MenuDeAcoes rotulo={`Mais ações de ${nome}`} acoes={acoes} />}
        {depois}
      </span>
      {temMenu && (aguardando || ocupado || (aviso && !dandoXp)) && (
        <div className="mesa__aviso">
          {ocupado ? (
            <p className="suave" role="status">
              Enviando…
            </p>
          ) : (
            aguardando && <p className="suave">aguardando o aparelho de {nome}</p>
          )}
          {aviso && !dandoXp && (
            <p className="aviso" role="alert">
              {aviso}
            </p>
          )}
        </div>
      )}
      {comXp && (
        <Dialogo
          aberto={dandoXp}
          titulo={`Dar XP a ${nome}`}
          aoFechar={fechar}
          rodape={
            <button type="button" className="botao botao--primario" disabled={ocupado} aria-label={`Dar XP a ${nome}`} onClick={() => void darXp()}>
              Dar XP
            </button>
          }
        >
          <label className="campo">
            <span className="sr-only">XP para {nome}</span>
            <input
              ref={campo}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="XP"
              value={texto}
              disabled={ocupado}
              aria-invalid={aviso.startsWith('Digite') || undefined}
              aria-describedby={aviso ? idAviso : undefined}
              onChange={(e) => {
                setTexto(e.target.value)
                setAviso('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void darXp()
              }}
            />
          </label>
          <p className="suave">{nivelEXp}</p>
          {aviso && (
            <p id={idAviso} className="aviso" role="alert">
              {aviso}
            </p>
          )}
        </Dialogo>
      )}
    </>
  )
}
