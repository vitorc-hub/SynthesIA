import { useEffect, useState } from 'react'
import Header from './components/Header.jsx'
import Login from './pages/Login.jsx'
import Home from './pages/Home.jsx'
import Subject from './pages/Subject.jsx'
import Profile from './pages/Profile.jsx'
import { getSession, logout } from './services/api.js'
import './App.css'

export const PAGES = [
  { id: 'inicio', label: 'Início' },
  { id: 'sumarios', label: 'Sumários' },
  { id: 'estudos', label: 'Estudos' },
  { id: 'questoes', label: 'Questões' },
]

const ALL_ROUTES = [...PAGES, { id: 'perfil', label: 'Perfil' }]
const isValid = (id) => ALL_ROUTES.some((p) => p.id === id) || /^materia\/[a-z0-9-]+$/.test(id)
const fromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return isValid(id) ? id : null
}

function App() {
  const [user, setUser] = useState(null)
  const [page, setPage] = useState(fromHash)
  const [ready, setReady] = useState(false)

  // Carrega a sessão e a última página salva
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      const sessionUser = await getSession()
      let initial = fromHash()
      if (!initial) {
        try {
          const res = await fetch('/api/last-page')
          const data = await res.json()
          if (isValid(data.page)) initial = data.page
        } catch {
          /* sem servidor/arquivo: segue com o padrão */
        }
      }
      if (cancelled) return
      const target = initial ?? PAGES[0].id
      if (sessionUser) {
        window.location.hash = `/${target}`
      }
      setUser(sessionUser)
      setPage(target)
      setReady(true)
    }
    init()
    return () => {
      cancelled = true
    }
  }, [])

  // Acompanha mudanças de hash
  useEffect(() => {
    const onHash = () => {
      const id = fromHash()
      if (id) setPage(id)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Salva a página atual no arquivo sempre que mudar (quando autenticado)
  useEffect(() => {
    if (!ready || !user || !page) return
    fetch('/api/last-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page }),
    }).catch(() => {})
  }, [page, ready, user])

  const handleLogin = (loggedUser) => {
    setUser(loggedUser)
    const target = page || PAGES[0].id
    window.location.hash = `/${target}`
    setPage(target)
  }

  const handleLogout = async () => {
    await logout()
    setUser(null)
  }

  if (!ready) return null

  if (!user) {
    return <Login onLogin={handleLogin} />
  }

  const navCurrent = page?.startsWith('materia/') ? 'inicio' : page

  let content = null
  if (page === 'perfil') {
    content = <Profile user={user} onUserChange={setUser} onLogout={handleLogout} />
  } else if (page === 'inicio') {
    content = <Home user={user} />
  } else if (page?.startsWith('materia/')) {
    content = <Subject subjectId={page.slice('materia/'.length)} user={user} />
  }

  return (
    <div className="layout">
      <Header current={navCurrent} user={user} />
      <main className="main">{content}</main>
    </div>
  )
}

export default App
