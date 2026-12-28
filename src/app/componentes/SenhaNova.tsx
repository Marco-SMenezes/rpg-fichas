import { useState, type FormEvent } from 'react'
import { fecharRecuperacao, trocarSenha } from '../../nuvem/nuvem'
import { MINIMO_DA_SENHA, problemaNaSenha, REGRA_DA_SENHA } from '../../nuvem/senha'
import { useNuvem } from '../estado'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'

/** Janela que abre quando a pessoa chega pelo link de "esqueci minha senha". */
export function SenhaNova() {
  const n = useNuvem()
  return (
    <Dialogo aberto={!!(n.novaSenha || n.avisoDoLink)} titulo="Senha nova" aoFechar={fecharRecuperacao}>
      {n.novaSenha ? (
        <Formulario email={n.email} />
      ) : (
        <p className="aviso" role="alert">
          {n.avisoDoLink}
        </p>
      )}
    </Dialogo>
  )
}

function Formulario({ email }: { email?: string }) {
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const problema = problemaNaSenha(senha) ?? (senha !== confirmacao ? 'As duas senhas estão diferentes.' : null)
    if (problema) {
      setErro(problema)
      return
    }
    setOcupado(true)
    setErro('')
    const falha = await trocarSenha(senha)
    setOcupado(false)
    if (falha) setErro(falha)
    else setPronto(true)
  }

  if (pronto)
    return (
      <div className="conta">
        <p role="status">Senha trocada. Você já está na sua conta.</p>
        <button type="button" className="botao botao--primario" onClick={fecharRecuperacao}>
          Continuar
        </button>
      </div>
    )

  return (
    <form className="conta conta--form" onSubmit={enviar}>
      {email && (
        <p>
          Escolha a senha nova de <strong>{email}</strong>.
        </p>
      )}
      {/* Para o gerenciador de senhas saber de quem é a senha nova. */}
      <input type="email" name="email" autoComplete="username" value={email ?? ''} readOnly hidden />
      <label className="campo">
        <span className="rotulo">Senha nova</span>
        <span className="conta__senha">
          <input
            type={ver ? 'text' : 'password'}
            name="senha-nova"
            autoComplete="new-password"
            required
            minLength={MINIMO_DA_SENHA}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <button
            type="button"
            className="botao botao--fantasma botao--icone"
            onClick={() => setVer(!ver)}
            aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}
          >
            <Icone nome={ver ? 'olho_fechado' : 'olho'} />
          </button>
        </span>
        <span className="campo__ajuda">{REGRA_DA_SENHA}</span>
      </label>
      <label className="campo">
        <span className="rotulo">Confirmar senha</span>
        <input
          type={ver ? 'text' : 'password'}
          name="confirmacao-nova"
          autoComplete="new-password"
          required
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
        />
      </label>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao botao--primario" disabled={ocupado}>
        {ocupado ? 'Salvando…' : 'Salvar senha'}
      </button>
    </form>
  )
}
