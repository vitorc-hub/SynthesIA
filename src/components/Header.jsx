import { useEffect, useState } from 'react'
import { BookOpen, FileText, HelpCircle, Home } from 'lucide-react'
import { PAGES } from '../App.jsx'
import './Header.css'

const ICONS = {
  inicio: Home,
  sumarios: FileText,
  estudos: BookOpen,
  questoes: HelpCircle,
}

function Header({ current, user }) {
  const [open, setOpen] = useState(false)
  const displayName = user?.displayName || user?.username || 'Usuário'
  const initial = displayName.charAt(0).toUpperCase()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <div
        className={`header__backdrop ${open ? 'is-visible' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <header className={`header ${open ? 'header--open' : ''}`}>
        <div className="header__container">
          <button
            type="button"
            className="header__logo"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="header-nav"
          >
            <span className="header__logo-short">S</span>
            <span className="header__logo-full">SynthesIA</span>
          </button>

          <nav id="header-nav" className="header__nav" aria-hidden={!open}>
            {PAGES.map((p) => {
              const Icon = ICONS[p.id] || BookOpen
              return (
                <a
                  key={p.id}
                  href={`#/${p.id}`}
                  tabIndex={open ? 0 : -1}
                  className={current === p.id ? 'is-active' : ''}
                  aria-current={current === p.id ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon className="header__icon" size={20} strokeWidth={1.9} aria-hidden="true" />
                  {p.label}
                </a>
              )
            })}
          </nav>

          <a
            href="#/perfil"
            className={`header__profile ${current === 'perfil' ? 'is-active' : ''}`}
            title={displayName}
            aria-current={current === 'perfil' ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <span className="header__avatar" aria-hidden="true">
              {user?.avatar ? (
                <img src={user.avatar} alt="" className="header__avatar-img" />
              ) : (
                initial
              )}
            </span>
            <span className="header__profile-meta">
              <span className="header__username">{displayName}</span>
              {user?.role === 'dev' && <span className="header__dev-tag">DEV</span>}
            </span>
          </a>
        </div>
      </header>
    </>
  )
}

export default Header
