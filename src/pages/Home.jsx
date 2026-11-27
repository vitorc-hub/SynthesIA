import { useEffect, useRef, useState } from 'react'
import { Binary, BookOpen, Code2, Monitor, Plus } from 'lucide-react'
import { createSubject, getSubjects } from '../services/api.js'
import { resizeImageToDataUrl } from '../utils/image.js'
import './Home.css'

function getSubjectIcon(id, name = '') {
  const key = `${id} ${name}`.toLowerCase()
  if (key.includes('logica') || key.includes('lógica') || key.includes('program')) return Binary
  if (key.includes('software') || key.includes('codigo') || key.includes('código')) return Code2
  if (key.includes('interface') || key.includes('humano') || key.includes('ihc')) return Monitor
  return BookOpen
}

function Home({ user }) {
  const [subjects, setSubjects] = useState([])
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState(null)
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    getSubjects()
      .then(setSubjects)
      .catch((err) => setError(err.message))
  }, [])

  const reset = () => {
    setName('')
    setDescription('')
    setImage(null)
    setAdding(false)
  }

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setImage(await resizeImageToDataUrl(file, 320))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    setError('')
    try {
      setSubjects(await createSubject(name, image, description))
      reset()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="home">
      {user.role === 'dev' &&
        (adding ? (
          <form className="home__add-form" onSubmit={handleAdd}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome da matéria"
              maxLength={60}
              autoFocus
              required
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição da matéria (opcional)"
              maxLength={220}
            />
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePhoto} />
            <button type="button" className="home__btn" onClick={() => fileRef.current?.click()}>
              {image ? 'Trocar foto' : 'Enviar Foto'}
            </button>
            {image && <img src={image} alt="" className="home__preview" />}
            <button type="submit" className="home__btn">Salvar</button>
            <button type="button" className="home__btn home__btn--ghost" onClick={reset}>
              Cancelar
            </button>
          </form>
        ) : (
          <button type="button" className="home__btn home__btn--icon" onClick={() => setAdding(true)}>
            <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
            Adicionar nova Matéria
          </button>
        ))}

      {error && <p className="home__error">{error}</p>}

      <div className="home__grid">
        {subjects.map((s) => {
          const Icon = getSubjectIcon(s.id, s.name)
          return (
            <a key={s.id} href={`#/materia/${s.id}`} className="subject-card">
              <div className="subject-card__media" aria-hidden="true">
                {s.image ? (
                  <img src={s.image} alt="" className="subject-card__img" />
                ) : (
                  <Icon className="subject-card__icon" size={52} strokeWidth={1.6} />
                )}
              </div>
              <div className="subject-card__body">
                <span className="subject-card__title">{s.name}</span>
                <p className="subject-card__desc">
                  {s.description || 'Sem descrição'}
                </p>
              </div>
            </a>
          )
        })}
      </div>
    </div>
  )
}

export default Home
