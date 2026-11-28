import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const REPO_OWNER = 'vitorc-hub'
const REPO_NAME = 'SynthesIA'

function readJsonBody(req, limit = 2_000_000) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > limit) reject(new Error('Arquivo muito grande'))
    })
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch {
        reject(new Error('JSON inválido'))
      }
    })
  })
}

function getGitConfig(key) {
  try {
    return execSync(`git config ${key}`, { encoding: 'utf-8' }).trim()
  } catch {
    return ''
  }
}

function getGitBranch() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf-8' }).trim()
  } catch {
    return 'main'
  }
}

function readLastPage(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8')).page ?? null
  } catch {
    return null
  }
}

const DEFAULT_DEV_PASSWORD = '12345678'

const makePasswordRecord = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex')
  return { salt, hash: crypto.scryptSync(pw, salt, 32).toString('hex') }
}

// Sem senha salva ainda, vale a senha padrão (1 a 8).
const checkPassword = (pw, record) => {
  if (typeof pw !== 'string') return false
  if (!record) return pw === DEFAULT_DEV_PASSWORD
  const hash = crypto.scryptSync(pw, record.salt, 32)
  const expected = Buffer.from(record.hash, 'hex')
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected)
}

const validImage = (img) =>
  img === null || (typeof img === 'string' && /^data:image\//.test(img) && img.length < 500_000)

const ALLOWED_EXT = ['.txt', '.md', '.pdf', '.json']

const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)

const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function formatQuestionItem(q, idPrefix, shuffleFn) {
  const indexes = q.opcoes.map((_, k) => k)
  const order = q.fixarOrdem ? indexes : shuffleFn(indexes)
  const t = q.tabela
  const table =
    t && Array.isArray(t.colunas) && Array.isArray(t.linhas)
      ? {
          colunas: t.colunas.map(String),
          linhas: t.linhas.filter(Array.isArray).map((r) => r.map(String)),
        }
      : null

  const errosMap = q.errosPorOpcao && typeof q.errosPorOpcao === 'object' ? q.errosPorOpcao : {}
  const wrongReasons = order.map((origIdx) =>
    typeof errosMap[String(origIdx)] === 'string' ? errosMap[String(origIdx)] : '',
  )
  const diagMap = q.diagnosticoPorOpcao && typeof q.diagnosticoPorOpcao === 'object' ? q.diagnosticoPorOpcao : {}
  const optionDiagnostics = order.map((origIdx) => {
    const d = diagMap[String(origIdx)]
    if (d && typeof d === 'object') {
      return {
        fundamento: Number(d.fundamento) || 50,
        atencao: Number(d.atencao) || 50,
        foco: typeof d.foco === 'string' ? d.foco : '',
      }
    }
    return null
  })
  const answer = order.indexOf(q.resposta)
  const explanation = typeof q.explicacao === 'string' ? q.explicacao : ''
  const optionReasons = order.map((_, idx) =>
    idx === answer ? explanation : wrongReasons[idx] || 'Alternativa incorreta para o enunciado proposto.',
  )

  return {
    id: `${idPrefix}-${q.enunciado.slice(0, 24)}`,
    question: q.enunciado,
    level: typeof q.nivel === 'string' ? q.nivel.toLowerCase() : 'facil',
    hint: typeof q.dica === 'string' ? q.dica : '',
    table,
    options: order.map((k) => q.opcoes[k]),
    answer,
    explanation,
    wrongReasons,
    optionReasons,
    optionDiagnostics,
    confusion: typeof q.confusao === 'string' ? q.confusao : '',
    improvementPoints: Array.isArray(q.pontosMelhorar) ? q.pontosMelhorar.map(String) : [],
  }
}

const isValidQuestionObj = (q) =>
  q &&
  typeof q.enunciado === 'string' &&
  Array.isArray(q.opcoes) &&
  q.opcoes.length >= 2 &&
  q.opcoes.every((o) => typeof o === 'string') &&
  Number.isInteger(q.resposta) &&
  q.resposta >= 0 &&
  q.resposta < q.opcoes.length

const hashQuestion = (q) =>
  crypto
    .createHash('sha1')
    .update(`${q.enunciado}\n${(q.opcoes || []).join('|')}`)
    .digest('hex')
    .slice(0, 12)

// Monta o quiz a partir de uploads/<matéria>/questoes.json (escrito pela IA do dev).
// A cada chamada sorteia as questões do assunto/nível escolhido e embaralha as alternativas.
// Formato documentado em docs/formato-questoes.md
function buildQuiz(raw, { level = '', topic = '', count = 10, exclude = [], only = [], review = false } = {}) {
  let list
  try {
    const parsed = JSON.parse(raw)
    list = Array.isArray(parsed) ? parsed : parsed.questoes
  } catch {
    return { questions: [], totalMatching: 0 }
  }
  if (!Array.isArray(list)) return { questions: [], totalMatching: 0 }

  const cleanLevel = String(level || '').toLowerCase()
  const cleanTopic = String(topic || '').trim().toLowerCase()
  const limit = Number.isFinite(Number(count)) && Number(count) > 0 ? Number(count) : 10
  const excludeSet = new Set(exclude)
  const onlySet = new Set(only)

  const matching = list
    .filter((q) => {
      if (!isValidQuestionObj(q)) return false
      if (cleanLevel && cleanLevel !== 'todas') {
        if (String(q.nivel || 'facil').toLowerCase() !== cleanLevel) return false
      }
      if (cleanTopic && cleanTopic !== 'todos') {
        const qTopic = String(q.assunto || '').trim().toLowerCase()
        if (qTopic && qTopic !== cleanTopic) return false
      }
      return true
    })
    .map((q) => ({ q, key: q.id ? String(q.id) : hashQuestion(q) }))

  const filtered = review
    ? matching.filter(({ key }) => onlySet.has(key))
    : matching.filter(({ key }) => !excludeSet.has(key))

  const questions = shuffle(filtered)
    .slice(0, limit)
    .map(({ q, key }, i) => {
      const base = formatQuestionItem(q, `${cleanLevel || 'q'}-${i}`, shuffle)
      const alts = Array.isArray(q.alternativas)
        ? q.alternativas.filter(isValidQuestionObj).map((alt, ai) =>
            formatQuestionItem(alt, `${base.id}-alt-${ai}`, shuffle),
          )
        : []
      return { ...base, key, topic: q.assunto || '', alternatives: alts }
    })

  return { questions, totalMatching: matching.length }
}

function titleFromFilename(filename) {
  const base = path.basename(filename, path.extname(filename))
  return base.replace(/^(lista|aula|resumo|capitulo|capítulo)\s*[-–—:]\s*/i, '').trim() || base
}

function listSubjectTopics(dir, quizRaw) {
  const topicsMap = new Map()

  try {
    const files = fs.readdirSync(dir)
    for (const file of files) {
      const ext = path.extname(file).toLowerCase()
      if (!['.pdf', '.md', '.txt'].includes(ext)) continue
      const title = titleFromFilename(file)
      const key = title.toLowerCase()
      if (!topicsMap.has(key)) {
        topicsMap.set(key, { id: title, name: title, sourceFile: file, total: 0, byLevel: { facil: 0, medio: 0, dificil: 0 } })
      }
    }
  } catch {
    /* pasta ainda vazia */
  }

  try {
    const parsed = JSON.parse(quizRaw)
    const list = Array.isArray(parsed) ? parsed : parsed.questoes
    const metaMap = new Map()
    if (parsed && typeof parsed.assuntos === 'object' && parsed.assuntos) {
      for (const [name, info] of Object.entries(parsed.assuntos)) {
        metaMap.set(name.trim().toLowerCase(), info)
      }
    }
    if (Array.isArray(list)) {
      for (const q of list) {
        if (!isValidQuestionObj(q)) continue
        const topicName = String(q.assunto || '').trim() || 'Geral'
        const key = topicName.toLowerCase()
        const meta = metaMap.get(key)
        if (!topicsMap.has(key)) {
          topicsMap.set(key, {
            id: topicName,
            name: topicName,
            sourceFile: meta?.arquivo || null,
            difficulty: meta?.dificuldade || null,
            difficultyReason: meta?.motivo || null,
            description: meta?.descricao || null,
            prerequisites: Array.isArray(meta?.prerequisitos) ? meta.prerequisitos : [],
            period: meta?.periodo ?? null,
            total: 0,
            byLevel: { facil: 0, medio: 0, dificil: 0 },
          })
        }
        const entry = topicsMap.get(key)
        if (!entry.difficulty && meta?.dificuldade) entry.difficulty = meta.dificuldade
        if (!entry.difficultyReason && meta?.motivo) entry.difficultyReason = meta.motivo
        if (!entry.description && meta?.descricao) entry.description = meta.descricao
        if ((!entry.prerequisites || entry.prerequisites.length === 0) && Array.isArray(meta?.prerequisitos)) {
          entry.prerequisites = meta.prerequisitos
        }
        if (!entry.sourceFile && meta?.arquivo) entry.sourceFile = meta.arquivo
        if (entry.period == null && meta?.periodo != null) entry.period = meta.periodo
        entry.total += 1
        const lv = String(q.nivel || 'facil').toLowerCase()
        if (lv in entry.byLevel) entry.byLevel[lv] += 1
      }
    }
  } catch {
    /* sem questoes.json ainda */
  }

  // Ordena pela ordem do campo "assuntos" do questoes.json (do mais fácil ao mais difícil)
  let order = []
  try {
    const parsedOrder = JSON.parse(quizRaw)
    order = Object.keys(parsedOrder.assuntos || {}).map((n) => n.trim().toLowerCase())
  } catch {
    order = []
  }
  const rank = (t) => {
    const i = order.indexOf(t.name.trim().toLowerCase())
    return i === -1 ? order.length : i
  }
  return Array.from(topicsMap.values()).sort((a, b) => rank(a) - rank(b))
}

// Salva a última página visitada em .last-page.json
function lastPageFile() {
  const file = path.resolve(process.cwd(), '.last-page.json')

  const handler = (req, res, next) => {
    if (req.url.split('?')[0] !== '/api/last-page') return next()
    res.setHeader('Content-Type', 'application/json')

    if (req.method === 'GET') {
      res.end(JSON.stringify({ page: readLastPage(file) }))
      return
    }

    if (req.method === 'POST') {
      readJsonBody(req)
        .then(({ page }) => {
          if (typeof page !== 'string' || page.length > 100) throw new Error('invalid')
          fs.writeFileSync(file, JSON.stringify({ page }))
          res.end(JSON.stringify({ ok: true }))
        })
        .catch(() => {
          res.statusCode = 400
          res.end(JSON.stringify({ ok: false }))
        })
      return
    }

    res.statusCode = 405
    res.end()
  }

  return {
    name: 'last-page-file',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}

// Backend local para sessão, perfil com foto salva e verificação de perfil Dev
function localBackend() {
  const dataFile = path.resolve(process.cwd(), '.synthesia-data.json')
  const lastPagePath = path.resolve(process.cwd(), '.last-page.json')
  const uploadsRoot = path.resolve(process.cwd(), 'uploads')

  const readSubjectQuiz = (id) => {
    try {
      return fs.readFileSync(path.join(uploadsRoot, id, 'questoes.json'), 'utf-8')
    } catch {
      return ''
    }
  }

  const loadData = () => {
    const gitUser = getGitConfig('user.name')
    const defaultCollabs = Array.from(
      new Set([REPO_OWNER, gitUser].filter(Boolean).map((u) => u.toLowerCase())),
    )
    try {
      const raw = JSON.parse(fs.readFileSync(dataFile, 'utf-8'))
      return {
        sessionUsername: raw.sessionUsername ?? null,
        users: raw.users ?? {},
        subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
        devPassword: raw.devPassword ?? null,
        collaborators: Array.isArray(raw.collaborators) && raw.collaborators.length > 0
          ? raw.collaborators
          : defaultCollabs,
      }
    } catch {
      return {
        sessionUsername: null,
        users: {},
        subjects: [],
        devPassword: null,
        collaborators: defaultCollabs,
      }
    }
  }

  const saveData = (data) => {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2))
  }

  const sanitizeUser = (u) => {
    if (!u) return null
    const { password: _, ...safe } = u
    return safe
  }

  const verifyGithubCollaborator = async (username, token) => {
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'SynthesIA-Local',
    }
    const meRes = await fetch('https://api.github.com/user', { headers })
    if (!meRes.ok) return { ok: false, reason: 'Token do GitHub inválido ou expirado.' }
    const me = await meRes.json()
    if (me.login?.toLowerCase() !== username.toLowerCase()) {
      return { ok: false, reason: `O token pertence a "${me.login}", não a "${username}".` }
    }
    const collabRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/collaborators/${encodeURIComponent(me.login)}`,
      { headers },
    )
    if (collabRes.status === 204 || collabRes.status === 200) {
      return { ok: true, method: 'GitHub API', githubAvatar: me.avatar_url || null }
    }
    return { ok: false, reason: `Usuário "${me.login}" não é colaborador de ${REPO_OWNER}/${REPO_NAME}.` }
  }

  const handler = async (req, res, next) => {
    const urlPath = req.url.split('?')[0]
    if (!urlPath.startsWith('/api/') || urlPath === '/api/last-page') return next()

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    const send = (status, payload) => {
      res.statusCode = status
      res.end(JSON.stringify(payload))
    }

    try {
      const data = loadData()

      if (urlPath === '/api/session' && req.method === 'GET') {
        const user = data.sessionUsername ? sanitizeUser(data.users[data.sessionUsername]) : null
        return send(200, { user })
      }

      if (urlPath === '/api/auth/login' && req.method === 'POST') {
        const { mode, username, password, githubToken } = await readJsonBody(req)
        const cleanUser = (username || '').trim()
        if (!cleanUser) return send(400, { ok: false, error: 'Informe um nome de usuário.' })

        const key = cleanUser.toLowerCase()

        if (mode === 'dev') {
          if (!checkPassword(password, data.devPassword)) {
            return send(401, { ok: false, error: 'Senha Dev incorreta.' })
          }
          let verifiedMethod = null
          let githubAvatar = null

          if (githubToken && githubToken.trim()) {
            const check = await verifyGithubCollaborator(cleanUser, githubToken.trim())
            if (!check.ok) return send(403, { ok: false, error: check.reason })
            verifiedMethod = check.method
            githubAvatar = check.githubAvatar
          } else {
            const isListed = data.collaborators.includes(key)
            if (!isListed) {
              return send(403, {
                ok: false,
                error: `"${cleanUser}" não consta como colaborador local de ${REPO_OWNER}/${REPO_NAME}. Informe um token do GitHub ou peça para um Dev adicioná-lo.`,
              })
            }
            verifiedMethod = 'Repositório Local'
          }

          const existing = data.users[key]
          data.users[key] = {
            username: cleanUser,
            displayName: existing?.displayName || cleanUser,
            bio: existing?.bio || `Colaborador do repositório ${REPO_OWNER}/${REPO_NAME}`,
            studyFocus: existing?.studyFocus || 'Desenvolvimento & Estudos',
            avatar: existing?.avatar || githubAvatar || null,
            role: 'dev',
            devMethod: verifiedMethod,
            password: existing?.password || '',
          }
          data.sessionUsername = key
          saveData(data)
          return send(200, { ok: true, user: sanitizeUser(data.users[key]) })
        }

        // Perfil normal: só escolhe o nome, sem senha
        const existing = data.users[key]
        if (existing?.role === 'dev') {
          return send(403, {
            ok: false,
            error: 'Este nome pertence a um perfil Dev. Use a aba "Perfil Dev" ou escolha outro nome.',
          })
        }
        if (!existing) {
          data.users[key] = {
            username: cleanUser,
            displayName: cleanUser,
            bio: '',
            studyFocus: '',
            avatar: null,
            role: 'user',
          }
        }

        data.sessionUsername = key
        saveData(data)
        return send(200, { ok: true, user: sanitizeUser(data.users[key]) })
      }

      if (urlPath === '/api/auth/logout' && req.method === 'POST') {
        data.sessionUsername = null
        saveData(data)
        return send(200, { ok: true })
      }

      if (urlPath === '/api/profile' && req.method === 'PUT') {
        const key = data.sessionUsername
        if (!key || !data.users[key]) return send(401, { ok: false, error: 'Não autenticado.' })
        const { displayName, bio, studyFocus, avatar } = await readJsonBody(req)
        const current = data.users[key]
        data.users[key] = {
          ...current,
          displayName: typeof displayName === 'string' ? displayName.trim() || current.username : current.displayName,
          bio: typeof bio === 'string' ? bio.slice(0, 300) : current.bio,
          studyFocus: typeof studyFocus === 'string' ? studyFocus.slice(0, 100) : current.studyFocus,
          avatar: avatar === undefined ? current.avatar : avatar,
        }
        saveData(data)
        return send(200, { ok: true, user: sanitizeUser(data.users[key]) })
      }

      if (urlPath === '/api/dev/info' && req.method === 'GET') {
        const user = data.sessionUsername ? data.users[data.sessionUsername] : null
        if (!user || user.role !== 'dev') return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
        return send(200, {
          ok: true,
          repo: `${REPO_OWNER}/${REPO_NAME}`,
          branch: getGitBranch(),
          collaborators: data.collaborators,
          lastPage: readLastPage(lastPagePath),
          uploadsDir: uploadsRoot,
        })
      }

      if (urlPath === '/api/dev/collaborators' && req.method === 'POST') {
        const user = data.sessionUsername ? data.users[data.sessionUsername] : null
        if (!user || user.role !== 'dev') return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
        const { action, username } = await readJsonBody(req)
        const target = (username || '').trim().toLowerCase()
        if (!target) return send(400, { ok: false, error: 'Informe o usuário GitHub.' })

        if (action === 'add' && !data.collaborators.includes(target)) {
          data.collaborators.push(target)
        } else if (action === 'remove') {
          if (target === REPO_OWNER.toLowerCase()) {
            return send(400, { ok: false, error: 'Não é possível remover o dono do repositório.' })
          }
          data.collaborators = data.collaborators.filter((c) => c !== target)
        }
        saveData(data)
        return send(200, { ok: true, collaborators: data.collaborators })
      }

      const sessionUser = data.sessionUsername ? data.users[data.sessionUsername] : null
      const isDev = sessionUser?.role === 'dev'

      if (urlPath === '/api/subjects' && req.method === 'GET') {
        if (!sessionUser) return send(401, { ok: false, error: 'Não autenticado.' })
        return send(200, { ok: true, subjects: data.subjects })
      }

      if (urlPath === '/api/subjects' && req.method === 'POST') {
        if (!isDev) return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
        const { name, description, image } = await readJsonBody(req)
        const clean = (name || '').trim().slice(0, 60)
        if (!clean) return send(400, { ok: false, error: 'Informe o nome da matéria.' })
        if (image !== undefined && !validImage(image)) {
          return send(400, { ok: false, error: 'Foto inválida.' })
        }
        const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 220) : ''
        const base = slugify(clean) || 'materia'
        let id = base
        let n = 2
        while (data.subjects.some((s) => s.id === id)) id = `${base}-${n++}`
        data.subjects.push({ id, name: clean, description: cleanDesc, image: image ?? null })
        fs.mkdirSync(path.join(uploadsRoot, id), { recursive: true })
        saveData(data)
        return send(200, { ok: true, subjects: data.subjects })
      }

      const subjectOnly = urlPath.match(/^\/api\/subjects\/([a-z0-9-]+)$/)
      if (subjectOnly && req.method === 'PUT') {
        if (!isDev) return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
        const subject = data.subjects.find((s) => s.id === subjectOnly[1])
        if (!subject) return send(404, { ok: false, error: 'Matéria não encontrada.' })
        const { name, description, image } = await readJsonBody(req)
        if (name !== undefined) {
          const clean = String(name).trim().slice(0, 60)
          if (!clean) return send(400, { ok: false, error: 'Informe o nome da matéria.' })
          subject.name = clean
        }
        if (description !== undefined) {
          subject.description = String(description).trim().slice(0, 220)
        }
        if (image !== undefined) {
          if (!validImage(image)) return send(400, { ok: false, error: 'Foto inválida.' })
          subject.image = image
        }
        saveData(data)
        return send(200, { ok: true, subjects: data.subjects })
      }

      if (urlPath === '/api/dev/password' && req.method === 'POST') {
        if (!isDev) return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
        const { current, next } = await readJsonBody(req)
        if (!checkPassword(current, data.devPassword)) {
          return send(401, { ok: false, error: 'Senha atual incorreta.' })
        }
        if (typeof next !== 'string' || next.length < 4 || next.length > 100) {
          return send(400, { ok: false, error: 'A nova senha precisa ter pelo menos 4 caracteres.' })
        }
        data.devPassword = makePasswordRecord(next)
        saveData(data)
        return send(200, { ok: true })
      }

      const subjectMatch = urlPath.match(/^\/api\/subjects\/([a-z0-9-]+)\/(files|questions|topics|stats)$/)
      if (subjectMatch) {
        const [, id, kind] = subjectMatch
        if (!data.subjects.some((s) => s.id === id)) {
          return send(404, { ok: false, error: 'Matéria não encontrada.' })
        }

        if (kind === 'stats') {
          if (!sessionUser) return send(401, { ok: false, error: 'Não autenticado.' })
          const userRecord = data.users[data.sessionUsername]
          const allStats = userRecord.quizStats || {}
          const subjectStats = allStats[id] || {}
          if (req.method === 'GET') {
            return send(200, { ok: true, stats: subjectStats })
          }
          if (req.method === 'POST') {
            const { topic, isCorrect } = await readJsonBody(req)
            const cleanTopic = String(topic || 'Geral').trim() || 'Geral'
            const prev = subjectStats[cleanTopic] || { hits: 0, wrongs: 0 }
            subjectStats[cleanTopic] = {
              hits: (Number(prev.hits) || 0) + (isCorrect ? 1 : 0),
              wrongs: (Number(prev.wrongs) || 0) + (isCorrect ? 0 : 1),
            }
            allStats[id] = subjectStats
            userRecord.quizStats = allStats
            saveData(data)
            return send(200, { ok: true, stats: subjectStats })
          }
        }

        if (kind === 'topics' && req.method === 'GET') {
          if (!sessionUser) return send(401, { ok: false, error: 'Não autenticado.' })
          const rawQuiz = readSubjectQuiz(id)
          const topics = listSubjectTopics(path.join(uploadsRoot, id), rawQuiz)
          let guides = {}
          try {
            const parsedQuiz = JSON.parse(rawQuiz)
            guides = parsedQuiz.guias && typeof parsedQuiz.guias === 'object' ? parsedQuiz.guias : {}
          } catch {
            guides = {}
          }
          return send(200, { ok: true, topics, guides })
        }

        if (kind === 'files' && req.method === 'POST') {
          if (!isDev) return send(403, { ok: false, error: 'Acesso restrito a Devs.' })
          const { name, content } = await readJsonBody(req, 15_000_000)
          const ext = path.extname(name || '').toLowerCase()
          if (!ALLOWED_EXT.includes(ext) || typeof content !== 'string') {
            return send(400, { ok: false, error: 'Use arquivos .txt, .md, .pdf ou .json.' })
          }
          const safeName = path.basename(name).replace(/[^\p{L}\p{N}._ -]/gu, '_')
          const dir = path.join(uploadsRoot, id)
          fs.mkdirSync(dir, { recursive: true })
          fs.writeFileSync(path.join(dir, safeName), Buffer.from(content, 'base64'))
          return send(200, { ok: true, file: safeName, dir })
        }

        if (kind === 'questions' && req.method === 'GET') {
          if (!sessionUser) return send(401, { ok: false, error: 'Não autenticado.' })
          const queryStr = req.url.split('?')[1] || ''
          const params = new URLSearchParams(queryStr)
          const level = params.get('level') || ''
          const topic = params.get('topic') || ''
          const count = params.get('count') || '10'
          const review = params.get('review') === 'true'
          const exclude = (params.get('exclude') || '').split(',').filter(Boolean)
          const only = (params.get('only') || '').split(',').filter(Boolean)
          const { questions, totalMatching } = buildQuiz(readSubjectQuiz(id), {
            level,
            topic,
            count,
            exclude,
            only,
            review,
          })
          return send(200, {
            ok: true,
            questions,
            totalMatching,
          })
        }
      }

      return send(404, { ok: false, error: 'Rota não encontrada.' })
    } catch (err) {
      return send(400, { ok: false, error: err.message || 'Erro na requisição.' })
    }
  }

  return {
    name: 'synthesia-local-backend',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}

export default defineConfig({
  plugins: [react(), lastPageFile(), localBackend()],
})
