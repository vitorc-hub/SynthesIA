import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Binary,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileText,
  Flame,
  Gauge,
  Layers,
  Lightbulb,
  Monitor,
  Pencil,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Target,
  XCircle,
  Zap,
} from 'lucide-react'
import MathText from '../components/MathText.jsx'
import SketchPad from '../components/SketchPad.jsx'
import {
  getCompletedQuestions,
  getQuestions,
  getQuizStats,
  getSubjects,
  getSubjectTopics,
  markQuestionCompleted,
  recordQuizAttempt,
  updateSubject,
} from '../services/api.js'
import { resizeImageToDataUrl } from '../utils/image.js'
import './Subject.css'

const LEVELS = [
  { id: 'facil', label: 'Fácil', Icon: Zap },
  { id: 'medio', label: 'Médio', Icon: Gauge },
  { id: 'dificil', label: 'Difícil', Icon: Flame },
  { id: 'todas', label: 'Todas', Icon: Layers },
]

const COUNTS = [5, 10, 30, 50]
const LETTERS = ['A', 'B', 'C', 'D', 'E']

function getSubjectIcon(id, name = '') {
  const key = `${id} ${name}`.toLowerCase()
  if (key.includes('logica') || key.includes('lógica') || key.includes('program')) return Binary
  if (key.includes('software') || key.includes('codigo') || key.includes('código')) return Code2
  if (key.includes('interface') || key.includes('humano') || key.includes('ihc')) return Monitor
  return BookOpen
}

function QuestionTable({ table }) {
  if (!table) return null
  return (
    <div className="quiz__table-wrap">
      <table className="quiz__table">
        <thead>
          <tr>
            {table.colunas.map((c, ci) => (
              <th key={ci}><MathText text={c} /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.linhas.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci}><MathText text={cell} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const TAG_RE = /^(P\d+|C|F|De|Para):\s+(.*)$/
const ROMAN_RE = /^(\(I{1,3}\))\s+(.*)$/
const LABEL_RE = /^(Premissas|Conclusão|Fórmula|Ramo|Frase):$/

// Mostra o enunciado em linhas organizadas: rótulos, premissas numeradas e texto solto.
function QuestionText({ text }) {
  const lines = String(text || '').split('\n')
  return (
    <div className="qtext">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="qtext__gap" />
        if (LABEL_RE.test(line)) {
          return (
            <div key={i} className="qtext__label">
              {line.slice(0, -1)}
            </div>
          )
        }
        const m = line.match(TAG_RE) || line.match(ROMAN_RE)
        if (m) {
          return (
            <div key={i} className="qtext__row">
              <span className="qtext__tag">{m[1].replace(/^\((.*)\)$/, '$1')}</span>
              <span className="qtext__line">
                <MathText text={m[2]} />
              </span>
            </div>
          )
        }
        return (
          <div key={i} className="qtext__plain">
            <MathText text={line} />
          </div>
        )
      })}
    </div>
  )
}

// Alternativas com 2 linhas: a primeira vira título (ex.: VÁLIDO), o resto é o motivo.
function OptionText({ text }) {
  if (typeof text === 'string' && text.includes('\n')) {
    const [head, ...rest] = text.split('\n')
    return (
      <span className="opt">
        <span className="opt__head">
          <MathText text={head} />
        </span>
        <span className="opt__body">
          <MathText text={rest.join('\n')} />
        </span>
      </span>
    )
  }
  return <MathText text={text} />
}

function TopicVisual({ name, isAll }) {
  const key = (name || '').toLowerCase()
  if (isAll) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <rect x="8" y="10" width="28" height="20" rx="5" fill="rgba(255,107,107,0.18)" stroke="#ff8a8a" strokeWidth="2" />
        <rect x="52" y="10" width="28" height="20" rx="5" fill="rgba(74,222,128,0.16)" stroke="#86efac" strokeWidth="2" />
        <rect x="30" y="34" width="28" height="20" rx="5" fill="rgba(250,204,21,0.16)" stroke="#fde047" strokeWidth="2" />
        <path d="M36 20 H52 M22 30 L34 38 M66 30 L54 38" stroke="#d4d4d8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (key.includes('silogismo')) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <circle cx="34" cy="32" r="20" fill="rgba(255,107,107,0.16)" stroke="#ff8a8a" strokeWidth="2.2" />
        <circle cx="54" cy="32" r="20" fill="rgba(250,204,21,0.12)" stroke="#fde047" strokeWidth="2.2" />
        <text x="44" y="37" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="800">×</text>
      </svg>
    )
  }
  if (key.includes('infer')) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <text x="44" y="21" textAnchor="middle" fill="#fca5a5" fontSize="13" fontWeight="700">P → Q</text>
        <text x="44" y="36" textAnchor="middle" fill="#e4e4e7" fontSize="13" fontWeight="700">P</text>
        <line x1="18" y1="42" x2="70" y2="42" stroke="#ff8a8a" strokeWidth="2" strokeLinecap="round" />
        <text x="44" y="56" textAnchor="middle" fill="#86efac" fontSize="13" fontWeight="800">⊢ Q</text>
      </svg>
    )
  }
  if (key.includes('tableaux') || key.includes('tableux')) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <circle cx="44" cy="12" r="5" fill="#ff8a8a" />
        <path d="M44 17 L24 36 M44 17 L64 36" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="40" r="4.5" fill="rgba(248,113,113,0.25)" stroke="#f87171" strokeWidth="2" />
        <circle cx="64" cy="40" r="4.5" fill="rgba(74,222,128,0.25)" stroke="#4ade80" strokeWidth="2" />
        <text x="24" y="56" textAnchor="middle" fill="#fca5a5" fontSize="12" fontWeight="800">×</text>
        <text x="64" y="56" textAnchor="middle" fill="#86efac" fontSize="12" fontWeight="800">✓</text>
      </svg>
    )
  }
  if (key.includes('condicional') || key.includes('absurdo')) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <rect x="14" y="10" width="60" height="44" rx="8" fill="rgba(255,107,107,0.12)" stroke="#ff8a8a" strokeWidth="2" strokeDasharray="4 3" />
        <text x="44" y="28" textAnchor="middle" fill="#fde047" fontSize="12" fontWeight="700">Supor A</text>
        <text x="44" y="45" textAnchor="middle" fill="#86efac" fontSize="12" fontWeight="800">⊢ B | ⊥</text>
      </svg>
    )
  }
  if (key.includes('predicado')) {
    return (
      <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
        <text x="27" y="36" textAnchor="middle" fill="#ff8a8a" fontSize="24" fontWeight="800">∀x</text>
        <text x="61" y="36" textAnchor="middle" fill="#fde047" fontSize="24" fontWeight="800">∃y</text>
        <text x="44" y="54" textAnchor="middle" fill="#d4d4d8" fontSize="11" fontWeight="700">P(x) → Q(x)</text>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 88 64" className="topic-visual__svg" aria-hidden="true">
      <rect x="18" y="12" width="52" height="40" rx="8" fill="rgba(255,107,107,0.14)" stroke="#ff8a8a" strokeWidth="2" />
      <text x="44" y="38" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="800">⊢</text>
    </svg>
  )
}

function Subject({ subjectId, user }) {
  const [subject, setSubject] = useState(null)
  const [topics, setTopics] = useState([])
  const [guides, setGuides] = useState({})
  const [stats, setStats] = useState({})
  const [selectedPeriod, setSelectedPeriod] = useState('todos')
  const [carouselIndex, setCarouselIndex] = useState(0)
  const [selectedTopic, setSelectedTopic] = useState(null)
  const [level, setLevel] = useState('facil')
  const [count, setCount] = useState(10)
  const [started, setStarted] = useState(false)
  const [finished, setFinished] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showHint, setShowHint] = useState({})

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState(null)

  const [questions, setQuestions] = useState(null)
  const [totalMatching, setTotalMatching] = useState(0)
  const [completedMap, setCompletedMap] = useState({})
  const [reviewMode, setReviewMode] = useState(false)
  const [showSketch, setShowSketch] = useState(false)
  const [picked, setPicked] = useState({})
  const [altStep, setAltStep] = useState({})
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const recordedRef = useRef(new Set())

  useEffect(() => {
    setStarted(false)
    setFinished(false)
    setCurrentIndex(0)
    setQuestions(null)
    setTotalMatching(0)
    setReviewMode(false)
    setError('')
    setCompletedMap(getCompletedQuestions(user?.username, subjectId))
    Promise.all([getSubjects(), getSubjectTopics(subjectId), getQuizStats(subjectId)])
      .then(([list, { topics: topicList, guides: subjectGuides }, topicStats]) => {
        setSubject(list.find((s) => s.id === subjectId) || null)
        setTopics(topicList)
        setGuides(subjectGuides)
        setStats(topicStats || {})
        const periods = Array.from(new Set(topicList.map((t) => t.period).filter((p) => p != null))).sort((a, b) => a - b)
        setSelectedPeriod(periods[0] ?? 'todos')
        setCarouselIndex(0)
        setSelectedTopic(null)
      })
      .catch((err) => setError(err.message))
  }, [subjectId, user?.username])

  const loadQuiz = useCallback(
    (opts = { level, topic: selectedTopic, count, review: reviewMode }) => {
      const useReview = opts.review ?? reviewMode
      const doneKeys = Object.keys(getCompletedQuestions(user?.username, subjectId))
      setQuestions(null)
      setTotalMatching(0)
      setPicked({})
      setAltStep({})
      setShowHint({})
      recordedRef.current = new Set()
      setCurrentIndex(0)
      setFinished(false)
      setError('')
      setStarted(true)
      getQuestions(subjectId, {
        ...opts,
        review: useReview,
        exclude: useReview ? [] : doneKeys,
        only: useReview ? doneKeys : [],
      })
        .then(({ questions: list, totalMatching: total }) => {
          setQuestions(list)
          setTotalMatching(total)
        })
        .catch((err) => setError(err.message))
    },
    [subjectId, level, selectedTopic, count, reviewMode, user?.username],
  )

  const startEdit = () => {
    setName(subject?.name || '')
    setDescription(subject?.description || '')
    setImage(subject?.image || null)
    setError('')
    setEditing(true)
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

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const list = await updateSubject(subjectId, { name, description, image })
      setSubject(list.find((s) => s.id === subjectId) || null)
      setEditing(false)
    } catch (err) {
      setError(err.message)
    }
  }

  const SubjectIcon = getSubjectIcon(subjectId, subject?.name)
  const guide = selectedTopic && selectedTopic !== 'todos' ? guides[selectedTopic] || null : null
  const q = started && questions && !finished ? questions[currentIndex] : null

  const renderSummary = () => {
    const total = questions.length
    let hits = 0
    let wrongCount = 0
    let sumFund = 0
    let sumAtencao = 0
    const improvementCounts = new Map()
    const wrongDetails = []

    questions.forEach((item, idx) => {
      const chosen = picked[item.id]
      if (chosen === item.answer) {
        hits += 1
      } else {
        wrongCount += 1
        const diag = item.optionDiagnostics?.[chosen]
        const fundPct = diag?.fundamento ?? 60
        const attPct = diag?.atencao ?? 40
        sumFund += fundPct
        sumAtencao += attPct

        let patternLabel = 'Mistura de base e atenção'
        if (fundPct >= 75) patternLabel = 'Escolha desconexa / Falta de base'
        else if (fundPct >= 60) patternLabel = 'Falta de fundamento'
        else if (attPct >= 60) patternLabel = 'Leitura rápida / Distração'

        const why =
          diag?.foco ||
          item.confusion ||
          item.optionReasons?.[chosen] ||
          (attPct >= 60
            ? 'Possível leitura rápida ou desatenção nos detalhes do enunciado.'
            : 'Conceito ainda não consolidado; vale revisar os fundamentos deste tópico.')

        wrongDetails.push({
          id: item.id,
          number: idx + 1,
          chosenLetter: LETTERS[chosen] || chosen + 1,
          chosenText: String(item.options?.[chosen] || '').split('\n')[0],
          correctLetter: LETTERS[item.answer] || item.answer + 1,
          fundPct,
          attPct,
          patternLabel,
          why,
        })

        for (const pt of item.improvementPoints || []) {
          improvementCounts.set(pt, (improvementCounts.get(pt) || 0) + 1)
        }
      }
    })

    const avgFund = wrongCount ? Math.round(sumFund / wrongCount) : 0
    const avgAtencao = wrongCount ? Math.round(sumAtencao / wrongCount) : 0
    const sortedImprovements = Array.from(improvementCounts.entries()).sort((a, b) => b[1] - a[1])

    return (
      <div className="summary-card">
        <div className="summary-card__head">
          <Award size={36} className="summary-card__icon" />
          <div>
            <h2>Resultado do estudo</h2>
            <p className="summary-card__score">
              Você acertou <strong>{hits}</strong> de <strong>{total}</strong> questões (
              {total ? Math.round((hits / total) * 100) : 0}%).
            </p>
          </div>
        </div>

        {wrongCount > 0 && (
          <div className="prob-card">
            <h3>
              <AlertCircle size={18} /> Causa do erro ({wrongCount}{' '}
              {wrongCount === 1 ? 'erro analisado' : 'erros analisados'})
            </h3>
            <div className="prob-row">
              <span>Probabilidade por Falta de Fundamento</span>
              <strong>{avgFund}%</strong>
            </div>
            <div className="prob-bar">
              <div className="prob-bar__fill is-fund" style={{ width: `${avgFund}%` }} />
            </div>
            <div className="prob-row">
              <span>Probabilidade por Falta de Atenção / Leitura rápida</span>
              <strong>{avgAtencao}%</strong>
            </div>
            <div className="prob-bar">
              <div className="prob-bar__fill is-att" style={{ width: `${avgAtencao}%` }} />
            </div>

            <div className="wrong-breakdown">
              {wrongDetails.map((w) => (
                <div key={w.id} className="wrong-breakdown__item">
                  <div className="wrong-breakdown__head">
                    <strong>Questão {w.number}</strong>
                    <span className="wrong-breakdown__tag">{w.patternLabel}</span>
                    <span className="wrong-breakdown__pct">
                      {w.fundPct}% base · {w.attPct}% atenção
                    </span>
                  </div>
                  <p className="wrong-breakdown__choice">
                    Marcou <strong>{w.chosenLetter})</strong> {w.chosenText} · Correta:{' '}
                    <strong>{w.correctLetter})</strong>
                  </p>
                  <p className="wrong-breakdown__why">
                    <MathText text={w.why} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {sortedImprovements.length > 0 ? (
          <div className="summary-card__improve">
            <h3>
              <Target size={19} /> Pontos específicos a melhorar
            </h3>
            <div className="improve-tags">
              {sortedImprovements.map(([pt, qty]) => (
                <span key={pt} className="improve-tag">
                  {pt} ({qty})
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="quiz__explanation is-correct">
            <CheckCircle2 size={20} className="quiz__inline-icon" />
            <span>Excelente! Você acertou todas as questões desta sessão.</span>
          </p>
        )}

        <div className="summary-card__actions">
          <button type="button" className="setup-start" onClick={() => loadQuiz()}>
            <RefreshCw size={18} /> Refazer com novas questões
          </button>
          <button type="button" className="quiz__btn" onClick={() => setStarted(false)}>
            <SlidersHorizontal size={17} /> Alterar assunto / dificuldade
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`subject-layout ${guide ? 'has-aside' : ''}`}>
      <div className="quiz">
        <div className="quiz__bar">
          <a href="#/inicio" className="quiz__btn quiz__btn--ghost">
            <ArrowLeft size={17} /> Início
          </a>
          {started && (
            <>
              <button type="button" className="quiz__btn" onClick={() => setStarted(false)}>
                <SlidersHorizontal size={17} /> Alterar assunto / dificuldade
              </button>
              <button type="button" className="quiz__btn" onClick={() => loadQuiz()}>
                <RefreshCw size={17} /> Novas questões
              </button>
            </>
          )}
          {user.role === 'dev' && subject && !editing && (
            <button type="button" className="quiz__btn" onClick={startEdit}>
              <Pencil size={17} /> Editar matéria
            </button>
          )}
        </div>

        {editing ? (
          <form className="quiz__edit" onSubmit={handleSave}>
            <div className="quiz__edit-fields">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder="Nome da matéria"
                required
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={220}
                placeholder="Descrição da matéria"
              />
            </div>
            <div className="quiz__edit-actions">
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePhoto} />
              <button type="button" className="quiz__btn" onClick={() => fileRef.current?.click()}>
                {image ? 'Trocar foto' : 'Enviar Foto'}
              </button>
              {image && (
                <>
                  <img src={image} alt="" className="quiz__thumb" />
                  <button
                    type="button"
                    className="quiz__btn quiz__btn--ghost"
                    onClick={() => setImage(null)}
                  >
                    Remover foto
                  </button>
                </>
              )}
              <button type="submit" className="quiz__btn">Salvar</button>
              <button
                type="button"
                className="quiz__btn quiz__btn--ghost"
                onClick={() => setEditing(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          !started &&
          subject && (
            <div className="quiz__subject">
              <div className="quiz__media" aria-hidden="true">
                {subject.image ? (
                  <img src={subject.image} alt="" className="quiz__thumb" />
                ) : (
                  <SubjectIcon className="quiz__subject-icon" size={36} strokeWidth={1.9} />
                )}
              </div>
              <div className="quiz__subject-info">
                <h2>{subject.name}</h2>
                <p className="quiz__desc">
                  {subject.description ||
                    (user.role === 'dev'
                      ? 'Sem descrição. Clique em "Editar matéria" para adicionar.'
                      : 'Sem descrição')}
                </p>
              </div>
            </div>
          )
        )}

        {!started && (() => {
          const periods = Array.from(
            new Set(topics.map((t) => t.period).filter((p) => p != null)),
          ).sort((a, b) => a - b)
          const visibleTopics =
            selectedPeriod === 'todos'
              ? topics
              : topics.filter((t) => t.period === selectedPeriod || t.period == null)

          const carouselItems = [
            ...visibleTopics,
            ...(visibleTopics.length > 1
              ? [
                  {
                    id: 'todos',
                    name: 'Todos os assuntos',
                    isAll: true,
                    description: 'Mistura questões de todos os assuntos deste período em uma única sessão.',
                    total: visibleTopics.reduce((acc, item) => acc + item.total, 0),
                  },
                ]
              : []),
          ]
          const safeIndex = carouselItems.length
            ? ((carouselIndex % carouselItems.length) + carouselItems.length) % carouselItems.length
            : 0
          const activeCard = carouselItems[safeIndex] || null
          const activeTopicObj = carouselItems.find((t) => t.id === selectedTopic)

          const getTopicStats = (item) => {
            if (!item) return { hits: 0, wrongs: 0 }
            if (item.isAll) {
              return visibleTopics.reduce(
                (acc, t) => {
                  const st = stats[t.name] || stats[t.id] || { hits: 0, wrongs: 0 }
                  return { hits: acc.hits + (st.hits || 0), wrongs: acc.wrongs + (st.wrongs || 0) }
                },
                { hits: 0, wrongs: 0 },
              )
            }
            return stats[item.name] || stats[item.id] || { hits: 0, wrongs: 0 }
          }

          const cardStats = getTopicStats(activeCard)
          const cardAttempts = cardStats.hits + cardStats.wrongs
          const hitPct = cardAttempts ? Math.round((cardStats.hits / cardAttempts) * 100) : 0
          const wrongPct = cardAttempts ? 100 - hitPct : 0

          return (
            <div className="setup-card">
              {periods.length > 0 && (
                <div className="setup-section">
                  <h3 className="setup-title">
                    <Calendar size={19} /> Escolha o período
                  </h3>
                  <div className="quiz__levels" role="tablist" aria-label="Período">
                    {periods.map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="tab"
                        aria-selected={selectedPeriod === p}
                        className={`quiz__level-btn ${selectedPeriod === p ? 'is-active' : ''}`}
                        onClick={() => {
                          setSelectedPeriod(p)
                          setCarouselIndex(0)
                          setSelectedTopic(null)
                        }}
                      >
                        {p}º Período
                      </button>
                    ))}
                    {periods.length > 1 && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selectedPeriod === 'todos'}
                        className={`quiz__level-btn ${selectedPeriod === 'todos' ? 'is-active' : ''}`}
                        onClick={() => {
                          setSelectedPeriod('todos')
                          setCarouselIndex(0)
                          setSelectedTopic(null)
                        }}
                      >
                        Todos os períodos
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="setup-section">
                <div className="setup-section__head">
                  <h3 className="setup-title">
                    <FileText size={19} /> Escolha o assunto
                  </h3>
                  {carouselItems.length > 0 && (
                    <span className="topic-carousel__counter">
                      {safeIndex + 1} de {carouselItems.length}
                    </span>
                  )}
                </div>

                {carouselItems.length === 0 ? (
                  <p className="quiz__empty">Nenhum PDF ou arquivo de assunto encontrado neste período.</p>
                ) : (
                  <div className="topic-carousel-single">
                    <button
                      type="button"
                      className="topic-carousel__arrow"
                      aria-label="Assunto anterior"
                      onClick={() =>
                        setCarouselIndex((i) => (i - 1 + carouselItems.length) % carouselItems.length)
                      }
                    >
                      <ChevronLeft size={24} />
                    </button>

                    {activeCard && (
                      <div
                        className={`topic-card-single ${selectedTopic === activeCard.id ? 'is-active' : ''}`}
                      >
                        <div className="topic-card-single__head">
                          <div className="topic-card-single__identity">
                            <div className="topic-card-single__visual">
                              <TopicVisual name={activeCard.name} isAll={activeCard.isAll} />
                            </div>
                            <div className="topic-option__top">
                              {activeCard.isAll ? <Sparkles size={22} /> : <SubjectIcon size={22} />}
                              <strong>{activeCard.name}</strong>
                            </div>
                          </div>
                          {activeCard.difficulty && (
                            <span
                              className={`topic-option__badge is-${activeCard.difficulty
                                .normalize('NFD')
                                .replace(/[\u0300-\u036f]/g, '')
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '-')}`}
                            >
                              Dificuldade: {activeCard.difficulty}
                            </span>
                          )}
                        </div>

                        {activeCard.description && (
                          <p className="topic-card-single__desc">{activeCard.description}</p>
                        )}

                        {activeCard.difficultyReason && (
                          <p className="topic-option__diff-reason">
                            <strong>Por que essa dificuldade?</strong> {activeCard.difficultyReason}
                          </p>
                        )}

                        {activeCard.prerequisites?.length > 0 && (
                          <div className="topic-card-single__prereqs">
                            <span className="topic-card-single__label">Assuntos que mais puxam este:</span>
                            <div className="topic-card-single__tags">
                              {activeCard.prerequisites.map((req) => (
                                <span key={req} className="prereq-tag">
                                  {req}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="topic-card-single__stats">
                          <div className="topic-card-single__stats-row">
                            <span className="topic-card-single__label">Seu histórico neste assunto:</span>
                            {cardAttempts > 0 ? (
                              <span className="stats-summary">
                                <span className="stats-hit">{cardStats.hits} acertos ({hitPct}%)</span>
                                <span className="stats-sep">•</span>
                                <span className="stats-wrong">{cardStats.wrongs} erros ({wrongPct}%)</span>
                              </span>
                            ) : (
                              <span className="stats-empty">Ainda não praticado</span>
                            )}
                          </div>
                          {cardAttempts > 0 && (
                            <div className="stats-bar" aria-label={`${hitPct}% de acertos e ${wrongPct}% de erros`}>
                              <div className="stats-bar__hit" style={{ width: `${hitPct}%` }} />
                              <div className="stats-bar__wrong" style={{ width: `${wrongPct}%` }} />
                            </div>
                          )}
                        </div>

                        <div className="topic-card-single__footer">
                          <div className="topic-card-single__meta">
                            {activeCard.sourceFile && (
                              <span className="topic-option__file">{activeCard.sourceFile}</span>
                            )}
                            <span className="topic-option__count">
                              {activeCard.total} questões disponíveis
                            </span>
                            {(() => {
                              const doneCount = Object.values(completedMap).filter(
                                (item) => activeCard.isAll || item.topic === activeCard.name || item.topic === activeCard.id,
                              ).length
                              if (doneCount === 0) return null
                              return (
                                <span className="topic-done-badge">
                                  <CheckCircle2 size={14} /> {doneCount} {doneCount === 1 ? 'questão feita' : 'questões feitas'}
                                </span>
                              )
                            })()}
                          </div>
                          <button
                            type="button"
                            className={`setup-start topic-card-single__select ${
                              selectedTopic === activeCard.id ? 'is-selected' : ''
                            }`}
                            onClick={() => setSelectedTopic(activeCard.id)}
                          >
                            {selectedTopic === activeCard.id ? (
                              <>
                                <CheckCircle2 size={18} /> Assunto selecionado
                              </>
                            ) : (
                              'Selecionar este assunto'
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      className="topic-carousel__arrow"
                      aria-label="Próximo assunto"
                      onClick={() => setCarouselIndex((i) => (i + 1) % carouselItems.length)}
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>
                )}

                {carouselItems.length > 1 && (
                  <div className="topic-carousel__dots" role="tablist" aria-label="Assuntos disponíveis">
                    {carouselItems.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Ir para ${item.name}`}
                        aria-selected={idx === safeIndex}
                        className={`topic-carousel__dot ${idx === safeIndex ? 'is-active' : ''}`}
                        onClick={() => setCarouselIndex(idx)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {selectedTopic ? (
                <div className="setup-config">
                  <p className="setup-config__selected">
                    Quiz selecionado:{' '}
                    <strong>
                      {selectedTopic === 'todos' ? 'Todos os assuntos' : activeTopicObj?.name || selectedTopic}
                    </strong>
                  </p>

                  <div className="setup-section">
                    <h3 className="setup-title">
                      <SlidersHorizontal size={19} /> Dificuldade
                    </h3>
                    <div className="quiz__levels" role="tablist" aria-label="Nível das questões">
                      {LEVELS.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={level === id}
                          className={`quiz__level-btn ${level === id ? 'is-active' : ''}`}
                          onClick={() => setLevel(id)}
                        >
                          <Icon size={17} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="setup-section">
                    <h3 className="setup-title">
                      <Layers size={19} /> Quantidade de questões
                    </h3>
                    <div className="quiz__levels">
                      {COUNTS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`quiz__level-btn ${count === n ? 'is-active' : ''}`}
                          onClick={() => setCount(n)}
                        >
                          {n === 50 ? 'Todas (até 50)' : `${n} questões`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="setup-actions-row">
                    <button
                      type="button"
                      className="setup-start"
                      onClick={() => loadQuiz({ level, topic: selectedTopic, count, review: reviewMode })}
                    >
                      <Play size={19} /> {reviewMode ? 'Revisar questões vistas' : 'Começar estudo'}
                    </button>

                    {Object.keys(completedMap).length > 0 && (
                      <button
                        type="button"
                        className={`quiz__level-btn setup-review-btn ${reviewMode ? 'is-active' : ''}`}
                        onClick={() => setReviewMode((r) => !r)}
                      >
                        <CheckCircle2 size={17} />
                        Revisar questões já vistas ({Object.keys(completedMap).length})
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                carouselItems.length > 0 && (
                  <p className="setup-hint">
                    Navegue pelas setas e clique em &ldquo;Selecionar este assunto&rdquo; para escolher a dificuldade e a quantidade de questões.
                  </p>
                )
              )}
            </div>
          )
        })()}

        {error && <p className="quiz__empty">{error}</p>}
        {started && questions && questions.length === 0 && (
          <div className="quiz__empty-box">
            {!reviewMode && totalMatching > 0 ? (
              <>
                <p className="quiz__empty">
                  Você já concluiu todas as {totalMatching} questões disponíveis neste filtro!
                </p>
                <button
                  type="button"
                  className="setup-start"
                  onClick={() => {
                    setReviewMode(true)
                    loadQuiz({ level, topic: selectedTopic, count, review: true })
                  }}
                >
                  <CheckCircle2 size={18} /> Revisar questões já vistas
                </button>
              </>
            ) : (
              <p className="quiz__empty">Sem questões para essa combinação de assunto e dificuldade.</p>
            )}
          </div>
        )}

        {started && questions && questions.length > 0 && finished && renderSummary()}

        {q && (() => {
          const altList = q.alternatives || []
          const altIdx = altStep[q.id]
          const inAlt = altIdx !== undefined && Boolean(altList[altIdx])
          const cur = inAlt ? altList[altIdx] : q
          const chosen = picked[cur.id]
          const answered = chosen !== undefined
          const isWrong = answered && chosen !== cur.answer
          const origAnswered = picked[q.id] !== undefined
          const hint = cur.hint || q.hint
          const nextAltIdx = inAlt ? altIdx + 1 : 0
          const canPracticeAlt = isWrong && altList.length > 0 && nextAltIdx < altList.length
          const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100)
          const currentTopicObj =
            topics.find((t) => t.name === q.topic || t.id === q.topic) ||
            topics.find((t) => t.id === selectedTopic)
          const materialDesc = currentTopicObj?.description || q.topic || subject?.description || ''

          return (
            <div className="quiz__single">
              <div className="quiz__progress">
                <div className="quiz__progress-header">
                  <div className="quiz__progress-logo" aria-hidden="true">
                    {subject?.image ? (
                      <img src={subject.image} alt="" className="quiz__thumb" />
                    ) : (
                      <SubjectIcon className="quiz__subject-icon" size={20} strokeWidth={2} />
                    )}
                  </div>
                  <div className="quiz__progress-info">
                    <div className="quiz__progress-meta">
                      <span>
                        Questão {currentIndex + 1} / {questions.length}
                      </span>
                      <span className="quiz__progress-tags">
                        {completedMap[q.key] && (
                          <span className="quiz__done-badge">
                            <CheckCircle2 size={14} /> Já feita
                          </span>
                        )}
                        {inAlt && (
                          <span className="quiz__alt-badge">
                            Versão alternativa {altIdx + 1} de {altList.length}
                          </span>
                        )}
                        <span className="quiz__progress-level">{q.level}</span>
                      </span>
                    </div>
                    {materialDesc && <p className="quiz__progress-desc">{materialDesc}</p>}
                  </div>
                </div>
                <div className="quiz__progress-bar">
                  <div className="quiz__progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <section key={cur.id} className="quiz__question">
                {inAlt && (
                  <button
                    type="button"
                    className="quiz__btn quiz__btn--ghost quiz__back-original"
                    onClick={() =>
                      setAltStep((st) => {
                        const next = { ...st }
                        delete next[q.id]
                        return next
                      })
                    }
                  >
                    <ArrowLeft size={16} /> Voltar à questão original
                  </button>
                )}

                <QuestionText text={cur.question} />

                <div className="quiz__tools-row">
                  {!answered && hint && (
                    <button
                      type="button"
                      className="quiz__btn quiz__btn--hint"
                      onClick={() => setShowHint((h) => ({ ...h, [cur.id]: !h[cur.id] }))}
                    >
                      <Lightbulb size={17} /> {showHint[cur.id] ? 'Ocultar ajuda' : 'Preciso de uma dica'}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`quiz__btn quiz__btn--sketch ${showSketch ? 'is-active' : ''}`}
                    onClick={() => setShowSketch((s) => !s)}
                  >
                    <Pencil size={16} /> {showSketch ? 'Ocultar rascunho' : 'Rascunho / Venn'}
                  </button>
                </div>

                {!answered && hint && showHint[cur.id] && (
                  <p className="hint-box">
                    <MathText text={hint} />
                  </p>
                )}

                <QuestionTable table={cur.table} />

                {canPracticeAlt && (
                  <div className="quiz__options-actions">
                    <button
                      type="button"
                      className="quiz__alt-reload"
                      title="Treinar com uma versão alternativa deste exercício"
                      onClick={() => setAltStep((st) => ({ ...st, [q.id]: nextAltIdx }))}
                    >
                      <RefreshCw size={14} />
                      <span>Versão alternativa ({nextAltIdx + 1}/{altList.length})</span>
                    </button>
                  </div>
                )}

                <div className="quiz__options">
                  {cur.options.map((opt, oi) => {
                    const isRight = oi === cur.answer
                    const wasChosen = oi === chosen
                    let state = ''
                    if (answered && isRight) state = 'is-correct'
                    else if (answered && wasChosen) state = 'is-wrong'
                    else if (answered) state = 'is-dimmed'

                    const reason = cur.optionReasons?.[oi] || (isRight ? cur.explanation : '')

                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={answered}
                        className={`quiz__option ${state} ${answered ? 'is-answered' : ''}`}
                        onClick={() => {
                          setPicked((p) => ({ ...p, [cur.id]: oi }))
                          if (!inAlt && !recordedRef.current.has(q.id)) {
                            recordedRef.current.add(q.id)
                            const topicKey = q.topic || (selectedTopic !== 'todos' ? selectedTopic : 'Geral')
                            setCompletedMap(
                              markQuestionCompleted(user?.username, subjectId, q.key, {
                                topic: topicKey,
                                level: q.level,
                                correct: oi === q.answer,
                              }),
                            )
                            recordQuizAttempt(subjectId, topicKey, oi === q.answer)
                              .then(setStats)
                              .catch(() => {})
                          }
                        }}
                      >
                        <div className="quiz__opt-content">
                          <div className="quiz__opt-head">
                            <span className="quiz__opt-letter">{LETTERS[oi] || oi + 1}.</span>
                            {answered && (
                              <span
                                className={`quiz__opt-signal ${
                                  isRight ? 'is-correct' : wasChosen ? 'is-wrong' : 'is-muted'
                                }`}
                              >
                                {isRight ? (
                                  <>
                                    <CheckCircle2 size={16} />
                                    <span>{wasChosen ? 'Acertou!' : 'Correta'}</span>
                                  </>
                                ) : wasChosen ? (
                                  <>
                                    <XCircle size={16} />
                                    <span>Errou</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle size={15} />
                                    <span>Errada</span>
                                  </>
                                )}
                              </span>
                            )}
                          </div>
                          <span className="quiz__opt-text">
                            {answered && reason ? (
                              <span className="quiz__opt-explanation">
                                <MathText text={reason} />
                              </span>
                            ) : (
                              <OptionText text={opt} />
                            )}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {showSketch && <SketchPad />}
              </section>

              <div className="quiz__nav-footer">
                <button
                  type="button"
                  className="quiz__btn quiz__btn--ghost"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft size={17} /> Anterior
                </button>

                {currentIndex + 1 < questions.length ? (
                  <button
                    type="button"
                    className="setup-start"
                    disabled={!origAnswered}
                    onClick={() => setCurrentIndex((i) => i + 1)}
                  >
                    Próxima questão <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="setup-start"
                    disabled={!origAnswered}
                    onClick={() => setFinished(true)}
                  >
                    Ver resultado <Award size={18} />
                  </button>
                )}
              </div>
            </div>
          )
        })()}
      </div>

      {guide && (
        <aside className="subject-aside" aria-label="Guia rápido do assunto">
          <div className="guide-card">
            <div className="guide-card__head">
              <BookOpen size={22} className="guide-card__icon" />
              <div>
                <h3>{guide.titulo}</h3>
                {guide.resumo && <p>{guide.resumo}</p>}
              </div>
            </div>
            <div className="guide-list">
              {guide.itens.map((item, idx) => (
                <div key={idx} className="guide-item">
                  <div className="guide-item__symbol">
                    <MathText text={item.simbolo} />
                  </div>
                  <div className="guide-item__body">
                    <strong>{item.nome}</strong>
                    <p><MathText text={item.explicacao} /></p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}
    </div>
  )
}

export default Subject
