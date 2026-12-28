import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/alegreya/latin-600.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-400-italic.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './estilos/tokens.css'
import './estilos/base.css'
import './estilos/componentes.css'
import './estilos/rolador.css'
import './estilos/paginas.css'
import './estilos/barra-de-nivel.css'
import './estilos/excecoes.css'
import { App } from './App'
import { LimiteDeErro } from './componentes/LimiteDeErro'
import { iniciarTema } from './componentes/Tema'
import { depoisDeSincronizar, iniciarNuvem } from '../nuvem/nuvem'
import { registrarCopiasGuardadas } from '../nuvem/livros'
// Registra modelos e fichas personalizadas na sincronização antes do primeiro envio.
import { listarFichasLivres, listarModelos, livres } from '../universal/armazenamento'
import '../bestiario/meus'
import '../bestiario/fotos'
import { listarPersonagens } from '../armazenamento/personagens'
import { aplicarAjustesPendentes, aplicarRecadosDeNivel, configurarPonte, escutarAjustes, reenviarPendentes } from '../combate/ponte'
import { personagens } from './estado'
import { registrarServico } from '../pwa/registro'

// Combate: a ficha conversa com a mesa (vida e ajustes do mestre).
configurarPonte({
  listarPersonagens,
  salvarPersonagem: (p) => personagens.salvar(p),
  listarFichasLivres,
  salvarFichaLivre: (f) => livres.salvarFicha(f),
  listarModelos,
})
depoisDeSincronizar(() => {
  void reenviarPendentes()
  void aplicarAjustesPendentes()
  void aplicarRecadosDeNivel()
  escutarAjustes()
})
window.addEventListener('online', () => void reenviarPendentes())

// Livros já guardados no aparelho valem desde o primeiro desenho (fichas deles abrem sem esperar a rede).
registrarCopiasGuardadas()
iniciarTema()
void iniciarNuvem()
registrarServico()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <LimiteDeErro>
      <App />
    </LimiteDeErro>
  </StrictMode>,
)
