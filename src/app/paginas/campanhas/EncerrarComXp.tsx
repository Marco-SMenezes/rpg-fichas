import { useEffect, useMemo, useRef, useState } from 'react'
import { candidatosAXp, xpDosDerrotados } from '../../../combate/xpDoCombate'
import { encerrarCombate, type Participante, type Segredo } from '../../../nuvem/combate'
import { mesaDaCampanha, type MembroDaMesa } from '../../../nuvem/campanhas'
import { enviarXp } from '../../../nuvem/nivel'
import { Dialogo } from '../../componentes/Dialogo'
import { dividirXp } from '../../../regras/dnd5e/motor/xp'

/** O diálogo "Encerrar o combate" quando a campanha dá XP automático. */
export function EncerrarComXp({
  campanhaId,
  mestre,
  combateId,
  participantes,
  segredos,
  aberto,
  aoEncerrar,
  aoContinuar,
}: {
  aberto: boolean
  campanhaId: string
  /** Usuário do mestre (não recebe XP). */
  mestre: string
  combateId: string
  participantes: Participante[]
  segredos: Record<string, Segredo | undefined>
  /** Depois de tudo enviado, quem chama fecha o diálogo e recarrega. O combate já foi encerrado aqui. */
  aoEncerrar: () => void
  aoContinuar: () => void
}) {
  const { total: totalDosMortos, derrotados } = useMemo(() => xpDosDerrotados(participantes, segredos), [participantes, segredos])
  // Os outros membros da mesa chegam depois de abrir; se a leitura falhar, ficam só os jogadores do combate.
  const [membros, setMembros] = useState<MembroDaMesa[]>([])
  useEffect(() => {
    let vivo = true
    mesaDaCampanha(campanhaId)
      .then((m) => vivo && setMembros(m))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [campanhaId])
  const candidatos = useMemo(() => candidatosAXp(participantes, membros, mestre), [participantes, membros, mestre])
  const [total, setTotal] = useState(String(totalDosMortos))
  // Só guarda o que o mestre mexeu; o resto vale a marca inicial de cada candidato.
  const [mexidos, setMexidos] = useState<Record<string, boolean>>({})
  const marcado = (c: { id: string; marcado: boolean }) => mexidos[c.id] ?? c.marcado
  // Depois de um envio parcial, o valor e quem recebe ficam travados: todos recebem o mesmo.
  const [valorTravado, setValorTravado] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  // Recados já enviados: se uma tentativa falhar no meio, a seguinte não repete quem já recebeu.
  const enviados = useRef(new Set<string>())

  const xpTotal = Math.max(0, Math.floor(Number(total) || 0))
  const escolhidos = candidatos.filter((c) => marcado(c) && !c.semFicha)
  const porPessoa = valorTravado ?? dividirXp(xpTotal, escolhidos.length)

  async function darXp() {
    setEnviando(true)
    setErro('')
    let atual = ''
    try {
      for (const c of escolhidos) {
        if (enviados.current.has(c.id)) continue
        atual = c.nome
        await enviarXp(campanhaId, c.usuario!, c.personagemId!, porPessoa)
        enviados.current.add(c.id)
        setValorTravado(porPessoa)
      }
    } catch {
      setErro(`Não foi possível enviar o XP a ${atual}.`)
      setEnviando(false)
      return
    }
    try {
      // Só agora: apagar o combate leva os participantes junto.
      await encerrarCombate(combateId)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.')
      setEnviando(false)
      return
    }
    aoEncerrar()
  }

  async function semXp() {
    setEnviando(true)
    try {
      await encerrarCombate(combateId)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.')
      setEnviando(false)
      return
    }
    aoEncerrar()
  }

  return (
    <Dialogo
      aberto={aberto}
      titulo="Encerrar o combate"
      aoFechar={() => {
        if (!enviando) aoContinuar()
      }}
      rodape={
        <>
          <button type="button" className="botao" disabled={enviando} onClick={aoContinuar}>
            Continuar o combate
          </button>
          <button type="button" className="botao" disabled={enviando} onClick={() => void semXp()}>
            Encerrar sem XP
          </button>
          <button
            type="button"
            className="botao botao--perigo"
            disabled={enviando || escolhidos.length === 0 || xpTotal === 0}
            onClick={() => void darXp()}
          >
            Encerrar e dar XP
          </button>
        </>
      }
    >
      <p>A ordem, os monstros e a vida deles somem. A vida dos jogadores continua nas fichas.</p>
      <p>
        Derrotados: <strong>{derrotados.join(', ')}</strong>
      </p>
      <label className="campo">
        XP total
        <input type="number" inputMode="numeric" min={0} value={total} disabled={valorTravado !== null} onChange={(e) => setTotal(e.target.value)} />
      </label>
      <ul className="encerrar-xp">
        {candidatos.map((c) => (
          <li key={c.id}>
            <label className="alternar">
              <input
                type="checkbox"
                checked={marcado(c) && !c.semFicha}
                disabled={c.semFicha || valorTravado !== null}
                onChange={(e) => setMexidos({ ...mexidos, [c.id]: e.target.checked })}
              />{' '}
              {c.nome}
              {c.semFicha ? ' (sem ficha vinculada)' : marcado(c) ? ` — ${porPessoa} XP` : ''}
            </label>
          </li>
        ))}
      </ul>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
    </Dialogo>
  )
}
