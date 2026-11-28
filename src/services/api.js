const LOCAL_SESSION_KEY = 'synthesia_session_user'

async function parseJsonSafe(res) {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export async function getSession() {
  try {
    const res = await fetch('/api/session')
    const data = await parseJsonSafe(res)
    if (res.ok && data && 'user' in data) {
      return data.user ?? null
    }
  } catch {
    /* fallback localStorage */
  }
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export async function login({ mode, username, password, githubToken }) {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, username, password, githubToken }),
    })
    const data = await parseJsonSafe(res)
    if (!data) {
      throw new Error('Servidor local desatualizado. Reinicie o "npm run dev" no terminal.')
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Falha ao entrar.')
    }
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(data.user))
    return data.user
  } catch (err) {
    if (err instanceof TypeError) {
      if (mode === 'dev') {
        throw new Error('Verificação de perfil Dev requer o servidor local.')
      }
      const user = {
        username,
        displayName: username,
        bio: '',
        studyFocus: '',
        avatar: null,
        role: 'user',
      }
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user))
      return user
    }
    throw err
  }
}

export async function logout() {
  localStorage.removeItem(LOCAL_SESSION_KEY)
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    /* ignora se offline */
  }
}

export async function updateProfile(payload) {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('Servidor local desatualizado. Reinicie o "npm run dev" no terminal.')
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Erro ao salvar perfil.')
  }
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(data.user))
  return data.user
}

export async function getDevInfo() {
  const res = await fetch('/api/dev/info')
  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('Servidor local desatualizado. Reinicie o "npm run dev" no terminal.')
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Erro ao carregar dados Dev.')
  }
  return data
}

export async function updateCollaborator(action, username) {
  const res = await fetch('/api/dev/collaborators', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, username }),
  })
  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('Servidor local desatualizado. Reinicie o "npm run dev" no terminal.')
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Erro ao atualizar colaboradores.')
  }
  return data.collaborators
}

async function request(url, options, fallbackMessage) {
  const res = await fetch(url, options)
  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('Servidor local desatualizado. Reinicie o "npm run dev" no terminal.')
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || fallbackMessage)
  }
  return data
}

const jsonPost = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export async function getSubjects() {
  const data = await request('/api/subjects', undefined, 'Erro ao carregar matérias.')
  return data.subjects
}

export async function createSubject(name, image = null, description = '') {
  const data = await request('/api/subjects', jsonPost({ name, image, description }), 'Erro ao criar matéria.')
  return data.subjects
}

export async function updateSubject(id, changes) {
  const data = await request(
    `/api/subjects/${id}`,
    { ...jsonPost(changes), method: 'PUT' },
    'Erro ao salvar matéria.',
  )
  return data.subjects
}

export async function changeDevPassword(current, next) {
  await request('/api/dev/password', jsonPost({ current, next }), 'Erro ao alterar a senha.')
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(`Não foi possível ler "${file.name}".`))
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.readAsDataURL(file)
  })
}

export async function uploadSubjectFile(subjectId, file) {
  const content = await fileToBase64(file)
  return request(
    `/api/subjects/${subjectId}/files`,
    jsonPost({ name: file.name, content }),
    `Erro ao enviar "${file.name}".`,
  )
}

export async function getSubjectTopics(subjectId) {
  const data = await request(
    `/api/subjects/${subjectId}/topics`,
    undefined,
    'Erro ao carregar assuntos.',
  )
  return { topics: data.topics, guides: data.guides ?? {} }
}

export async function getQuestions(
  subjectId,
  { level = '', topic = '', count = 10, exclude = [], only = [], review = false } = {},
) {
  const params = new URLSearchParams()
  if (level) params.set('level', level)
  if (topic) params.set('topic', topic)
  if (count) params.set('count', String(count))
  if (review) params.set('review', 'true')
  if (exclude.length > 0) params.set('exclude', exclude.join(','))
  if (only.length > 0) params.set('only', only.join(','))
  const qs = params.toString() ? `?${params.toString()}` : ''
  const data = await request(
    `/api/subjects/${subjectId}/questions${qs}`,
    undefined,
    'Erro ao gerar questões.',
  )
  return {
    questions: data.questions || [],
    totalMatching: data.totalMatching ?? (data.questions ? data.questions.length : 0),
  }
}

const COMPLETED_PREFIX = 'synthesia_completed_'

export function getCompletedQuestions(username, subjectId) {
  try {
    const raw = localStorage.getItem(`${COMPLETED_PREFIX}${username || 'anon'}_${subjectId}`)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function markQuestionCompleted(username, subjectId, questionKey, meta = {}) {
  if (!questionKey) return getCompletedQuestions(username, subjectId)
  const current = getCompletedQuestions(username, subjectId)
  const updated = {
    ...current,
    [questionKey]: {
      topic: meta.topic || '',
      level: meta.level || '',
      correct: Boolean(meta.correct),
      at: Date.now(),
    },
  }
  try {
    localStorage.setItem(`${COMPLETED_PREFIX}${username || 'anon'}_${subjectId}`, JSON.stringify(updated))
  } catch {
    /* ignore */
  }
  return updated
}

const STATS_PREFIX = 'synthesia_quiz_stats_'

function readLocalStats(subjectId) {
  try {
    return JSON.parse(localStorage.getItem(`${STATS_PREFIX}${subjectId}`) || '{}')
  } catch {
    return {}
  }
}

function writeLocalStats(subjectId, stats) {
  try {
    localStorage.setItem(`${STATS_PREFIX}${subjectId}`, JSON.stringify(stats))
  } catch {
    /* ignore */
  }
}

export async function getQuizStats(subjectId) {
  try {
    const res = await fetch(`/api/subjects/${subjectId}/stats`)
    const data = await parseJsonSafe(res)
    if (res.ok && data?.ok && data.stats) {
      writeLocalStats(subjectId, data.stats)
      return data.stats
    }
  } catch {
    /* fallback localStorage */
  }
  return readLocalStats(subjectId)
}

export async function recordQuizAttempt(subjectId, topic, isCorrect) {
  const cleanTopic = String(topic || 'Geral').trim() || 'Geral'
  const current = readLocalStats(subjectId)
  const prev = current[cleanTopic] || { hits: 0, wrongs: 0 }
  const updated = {
    ...current,
    [cleanTopic]: {
      hits: prev.hits + (isCorrect ? 1 : 0),
      wrongs: prev.wrongs + (isCorrect ? 0 : 1),
    },
  }
  writeLocalStats(subjectId, updated)
  try {
    const res = await fetch(`/api/subjects/${subjectId}/stats`, jsonPost({ topic: cleanTopic, isCorrect }))
    const data = await parseJsonSafe(res)
    if (res.ok && data?.ok && data.stats) {
      writeLocalStats(subjectId, data.stats)
      return data.stats
    }
  } catch {
    /* fallback localStorage */
  }
  return updated
}
