import { useState } from 'react'
import { login } from '../services/api.js'
import './Login.css'

function Login({ onLogin }) {
  const [mode, setMode] = useState('user')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setPassword('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await login({ mode, username, password, githubToken })
      onLogin(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-card__brand">
          <span className="login-card__mark">S</span>
          <div>
            <h1 className="login-card__title">SynthesIA</h1>
            <p className="login-card__subtitle">Sumários, estudos e questões</p>
          </div>
        </div>

        <div className="login-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'user'}
            className={`login-tabs__btn ${mode === 'user' ? 'is-active' : ''}`}
            onClick={() => switchMode('user')}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'dev'}
            className={`login-tabs__btn ${mode === 'dev' ? 'is-active' : ''}`}
            onClick={() => switchMode('dev')}
          >
            Perfil Dev
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-field">
            <span>{mode === 'dev' ? 'Usuário do GitHub' : 'Escolha seu nome'}</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={mode === 'dev' ? 'ex: vitorc-hub' : 'Como quer ser chamado'}
              autoComplete="username"
              maxLength={40}
              required
            />
          </label>

          {mode === 'dev' && (
            <>
              <label className="login-field">
                <span>Senha Dev</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <label className="login-field">
                <span>Token do GitHub (opcional)</span>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_... (confirma na API do GitHub)"
                />
              </label>
            </>
          )}

          {error && <p className="login-error" role="alert">{error}</p>}

          <button type="submit" className="login-submit" disabled={loading}>
            {loading ? 'Verificando...' : mode === 'dev' ? 'Entrar como Dev' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Login
