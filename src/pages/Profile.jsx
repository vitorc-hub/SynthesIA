import { useEffect, useRef, useState } from 'react'
import { changeDevPassword, getDevInfo, getSubjects, updateCollaborator, updateProfile, uploadSubjectFile } from '../services/api.js'
import { resizeImageToDataUrl } from '../utils/image.js'
import './Profile.css'

function Profile({ user, onUserChange, onLogout }) {
  const [displayName, setDisplayName] = useState(user.displayName || user.username)
  const [bio, setBio] = useState(user.bio || '')
  const [studyFocus, setStudyFocus] = useState(user.studyFocus || '')
  const [avatar, setAvatar] = useState(user.avatar || null)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)

  // Estado do painel Dev
  const [devInfo, setDevInfo] = useState(null)
  const [newCollab, setNewCollab] = useState('')
  const [devError, setDevError] = useState('')

  // Envio de arquivos (matérias)
  const [subjects, setSubjects] = useState([])
  const [subjectId, setSubjectId] = useState('')
  const [uploadMsg, setUploadMsg] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const uploadInputRef = useRef(null)

  // Troca da senha Dev
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNext, setPwNext] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const [pwError, setPwError] = useState('')

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwMsg('')
    setPwError('')
    try {
      await changeDevPassword(pwCurrent, pwNext)
      setPwCurrent('')
      setPwNext('')
      setPwMsg('Senha alterada.')
    } catch (err) {
      setPwError(err.message)
    }
  }

  useEffect(() => {
    if (user.role !== 'dev') return
    getSubjects()
      .then((list) => {
        setSubjects(list)
        setSubjectId((current) => current || list[0]?.id || '')
      })
      .catch((err) => setUploadError(err.message))
  }, [user.role])

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0 || !subjectId) return
    setUploading(true)
    setUploadError('')
    setUploadMsg('')
    try {
      let dir = ''
      for (const file of files) {
        const res = await uploadSubjectFile(subjectId, file)
        dir = res.dir
      }
      setUploadMsg(`${files.length} arquivo(s) salvo(s) em: ${dir}`)
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    setDisplayName(user.displayName || user.username)
    setBio(user.bio || '')
    setStudyFocus(user.studyFocus || '')
    setAvatar(user.avatar || null)
  }, [user])

  useEffect(() => {
    if (user.role !== 'dev') return
    getDevInfo()
      .then(setDevInfo)
      .catch((err) => setDevError(err.message))
  }, [user.role])

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setStatus('')
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      setAvatar(dataUrl)
      const updated = await updateProfile({ displayName, bio, studyFocus, avatar: dataUrl })
      onUserChange(updated)
      setStatus('Foto salva com sucesso.')
    } catch (err) {
      setError(err.message)
    }
  }

  const handleRemovePhoto = async () => {
    setError('')
    setStatus('')
    try {
      setAvatar(null)
      const updated = await updateProfile({ displayName, bio, studyFocus, avatar: null })
      onUserChange(updated)
      setStatus('Foto removida.')
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setStatus('')
    try {
      const updated = await updateProfile({ displayName, bio, studyFocus, avatar })
      onUserChange(updated)
      setStatus('Perfil salvo com sucesso.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleAddCollaborator = async (e) => {
    e.preventDefault()
    if (!newCollab.trim()) return
    setDevError('')
    try {
      const collaborators = await updateCollaborator('add', newCollab)
      setDevInfo((prev) => (prev ? { ...prev, collaborators } : prev))
      setNewCollab('')
    } catch (err) {
      setDevError(err.message)
    }
  }

  const handleRemoveCollaborator = async (username) => {
    setDevError('')
    try {
      const collaborators = await updateCollaborator('remove', username)
      setDevInfo((prev) => (prev ? { ...prev, collaborators } : prev))
    } catch (err) {
      setDevError(err.message)
    }
  }

  const initial = (displayName || user.username).charAt(0).toUpperCase()

  return (
    <div className="profile-page">
      <div className="profile-header">
        <button type="button" className="profile-logout" onClick={onLogout}>
          Sair da conta
        </button>
      </div>

      <div className="profile-grid">
        <section className="profile-card">
          <div className="profile-identity">
            <div className="profile-avatar">
              {avatar ? (
                <img src={avatar} alt={`Foto de ${displayName}`} />
              ) : (
                <span>{initial}</span>
              )}
            </div>

            <div className="profile-identity__info">
              <div className="profile-identity__name-row">
                <h2>{displayName || user.username}</h2>
                <span className={`profile-badge ${user.role === 'dev' ? 'is-dev' : ''}`}>
                  {user.role === 'dev' ? 'Dev · Colaborador' : 'Estudante'}
                </span>
              </div>
              <p className="profile-identity__username">@{user.username}</p>

              <div className="profile-photo-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handlePhotoChange}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {avatar ? 'Trocar foto' : 'Enviar foto'}
                </button>
                {avatar && (
                  <button type="button" className="btn-ghost" onClick={handleRemovePhoto}>
                    Remover foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <label className="profile-field">
              <span>Nome de exibição</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </label>

            <label className="profile-field">
              <span>Foco de estudo</span>
              <input
                type="text"
                value={studyFocus}
                onChange={(e) => setStudyFocus(e.target.value)}
                placeholder="Ex: Engenharia de Software, Medicina, Enem..."
              />
            </label>

            <label className="profile-field">
              <span>Bio</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Conte um pouco sobre seus objetivos de estudo"
              />
            </label>

            {error && <p className="profile-msg is-error">{error}</p>}
            {status && <p className="profile-msg is-ok">{status}</p>}

            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar perfil'}
            </button>
          </form>
        </section>

        {user.role === 'dev' && (
          <section className="profile-card profile-card--dev">
            <div className="dev-title-row">
              <h2>Painel Dev</h2>
              <span className="profile-badge is-dev">Acesso ao Repositório</span>
            </div>
            <p className="dev-desc">
              Conectado como colaborador verificado ({user.devMethod || 'Repositório Local'}).
            </p>

            {devInfo && (
              <div className="dev-meta">
                <div>
                  <span>Repositório</span>
                  <strong>{devInfo.repo}</strong>
                </div>
                <div>
                  <span>Branch atual</span>
                  <strong>{devInfo.branch}</strong>
                </div>
                <div>
                  <span>Pasta dos arquivos</span>
                  <strong>{devInfo.uploadsDir}</strong>
                </div>
                <div>
                  <span>Última página salva</span>
                  <strong>{devInfo.lastPage || 'inicio'}</strong>
                </div>
              </div>
            )}

            <div className="dev-upload">
              {subjects.length === 0 ? (
                <p className="dev-desc">Crie uma matéria no Início para adicionar arquivos.</p>
              ) : (
                <>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    aria-label="Matéria"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept=".txt,.md,.pdf,.json"
                    multiple
                    hidden
                    onChange={handleUpload}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={uploading}
                    onClick={() => uploadInputRef.current?.click()}
                  >
                    {uploading ? 'Enviando...' : 'Enviar Arquivo de assunto'}
                  </button>
                </>
              )}
              {uploadMsg && <p className="profile-msg is-ok">{uploadMsg}</p>}
              {uploadError && <p className="profile-msg is-error">{uploadError}</p>}
            </div>

            <form className="dev-password" onSubmit={handleChangePassword}>
              <h3>Senha Dev</h3>
              <div className="dev-password__row">
                <input
                  type="password"
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  placeholder="Senha atual"
                  autoComplete="current-password"
                  required
                />
                <input
                  type="password"
                  value={pwNext}
                  onChange={(e) => setPwNext(e.target.value)}
                  placeholder="Nova senha"
                  autoComplete="new-password"
                  required
                />
                <button type="submit" className="btn-secondary">Alterar senha</button>
              </div>
              {pwMsg && <p className="profile-msg is-ok">{pwMsg}</p>}
              {pwError && <p className="profile-msg is-error">{pwError}</p>}
            </form>

            <div className="dev-collabs">
              <h3>Colaboradores autorizados</h3>
              <ul className="dev-collabs__list">
                {(devInfo?.collaborators || []).map((collab) => (
                  <li key={collab}>
                    <span>@{collab}</span>
                    {collab !== 'vitorc-hub' && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => handleRemoveCollaborator(collab)}
                      >
                        Remover
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              <form className="dev-collabs__form" onSubmit={handleAddCollaborator}>
                <input
                  type="text"
                  value={newCollab}
                  onChange={(e) => setNewCollab(e.target.value)}
                  placeholder="Usuário GitHub do colaborador"
                />
                <button type="submit" className="btn-secondary">
                  Adicionar
                </button>
              </form>
              {devError && <p className="profile-msg is-error">{devError}</p>}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export default Profile
