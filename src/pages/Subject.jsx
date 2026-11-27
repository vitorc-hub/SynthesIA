import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Binary,
  BookOpen,
  CheckCircle2,
  Code2,
  Compass,
  FileText,
  Flame,
  Gauge,
  HelpCircle,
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
import { getQuestions, getSubjects, getSubjectTopics, updateSubject } from '../services/api.js'
import { resizeImageToDataUrl } from '../utils/image.js'
import './Subject.css'

const LEVELS = [
  { id: 'facil', label: 'Fácil', Icon: Zap },
  { id: 'medio', label: 'Médio', Icon: Gauge },
  { id: 'dificil', label: 'Difícil', Icon: Flame },
  { id: 'todas', label: 'Todas', Icon: Layers },
]

const COUNTS = [5, 10, 30]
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

function Subject({ subjectId, user }) {
  const [subject, setSubject] = useState(null)
  const [topics, setTopics] = useState([])
  const [guide, setGuide] = useState(null)
  const [selectedTopic, setSelectedTopic] = useState('todos')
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
  const [picked, setPicked] = useState({})
  const [altStep, setAltStep] = useState({})
  const [altPicked, setAltPicked] = useState({})
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    setStarted(false)
    setFinished(false)
    setCurrentIndex(0)
    setQuestions(null)
    setError('')
    Promise.all([getSubjects(), getSubjectTopics(subjectId)])
      .then(([list, { topics: topicList, guide: subjectGuide }]) => {
        setSubject(list.find((s) => s.id === subjectId) || null)
        setTopics(topicList)
        setGuide(subjectGuide)
        setSelectedTopic(topicList[0]?.id || 'todos')
      })
      .catch((err) => setError(err.message))
  }, [subjectId])

  const loadQuiz = useCallback(
    (opts = { level, topic: selectedTopic, count }) => {
      setQuestions(null)
      setPicked({})
      setAltStep({})
      setAltPicked({})
      setShowHint({})
      setCurrentIndex(0)
      setFinished(false)
      setError('')
      setStarted(true)
      getQuestions(subjectId, opts)
        .then(setQuestions)
        .catch((err) => setError(err.message))
    },
    [subjectId, level, selectedTopic, count],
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
  const q = started && questions && !finished ? questions[currentIndex] : null

  const renderSummary = () => {
    const total = questions.length
    let hits = 0
    let wrongCount = 0
    let sumFund = 0
    let sumAtencao = 0
    const improvementCounts = new Map()

    for (const item of questions) {
      const chosen = picked[item.id]
      if (chosen === item.answer) {
        hits += 1
      } else {
        wrongCount += 1
        const diag = item.optionDiagnostics?.[chosen]
        sumFund += diag?.fundamento ?? 60
        sumAtencao += diag?.atencao ?? 40
        for (const pt of item.improvementPoints || []) {
          improvementCounts.set(pt, (improvementCounts.get(pt) || 0) + 1)
        }
      }
    }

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
            <h3>Diagnóstico dos seus erros</h3>
            <div className="prob-row">
              <span>Falta de Fundamento do Assunto</span>
              <strong>{avgFund}%</strong>
            </div>
            <div className="prob-bar">
              <div className="prob-bar__fill is-fund" style={{ width: `${avgFund}%` }} />
            </div>
            <div className="prob-row">
              <span>Falta de Atenção / Leitura rápida</span>
              <strong>{avgAtencao}%</strong>
            </div>
            <div className="prob-bar">
              <div className="prob-bar__fill is-att" style={{ width: `${avgAtencao}%` }} />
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

        {!started && (
          <div className="setup-card">
            <div className="setup-section">
              <h3 className="setup-title">
                <FileText size={19} /> Escolha o assunto
              </h3>
              {topics.length === 0 ? (
                <p className="quiz__empty">Nenhum PDF ou arquivo de assunto encontrado nesta matéria.</p>
              ) : (
                <div className="setup-topics">
                  {topics.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`topic-option ${selectedTopic === t.id ? 'is-active' : ''}`}
                      onClick={() => setSelectedTopic(t.id)}
                    >
                      <div className="topic-option__top">
                        <SubjectIcon size={19} />
                        <strong>{t.name}</strong>
                      </div>
                      {t.sourceFile && (
                        <span className="topic-option__file">{t.sourceFile}</span>
                      )}
                      <span className="topic-option__count">
                        {t.total} questões disponíveis
                      </span>
                    </button>
                  ))}
                  {topics.length > 1 && (
                    <button
                      type="button"
                      className={`topic-option ${selectedTopic === 'todos' ? 'is-active' : ''}`}
                      onClick={() => setSelectedTopic('todos')}
                    >
                      <div className="topic-option__top">
                        <Sparkles size={19} />
                        <strong>Todos os assuntos</strong>
                      </div>
                      <span className="topic-option__count">Mistura todos os PDFs</span>
                    </button>
                  )}
                </div>
              )}
            </div>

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
                    {n === 30 ? 'Todas (até 30)' : `${n} questões`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="setup-start"
              onClick={() => loadQuiz({ level, topic: selectedTopic, count })}
            >
              <Play size={19} /> Começar estudo
            </button>
          </div>
        )}

        {error && <p className="quiz__empty">{error}</p>}
        {started && questions && questions.length === 0 && (
          <p className="quiz__empty">Sem questões para essa combinação de assunto e dificuldade.</p>
        )}

        {started && questions && questions.length > 0 && finished && renderSummary()}

        {q && (() => {
          const chosen = picked[q.id]
          const answered = chosen !== undefined
          const isWrong = answered && chosen !== q.answer
          const diag = isWrong ? q.optionDiagnostics?.[chosen] : null
          const currentAltIdx = altStep[q.id] ?? 0
          const altList = q.alternatives || []
          const altQ = isWrong && altList[currentAltIdx] ? altList[currentAltIdx] : null
          const altKey = altQ ? `${q.id}-${currentAltIdx}` : ''
          const altChosen = altKey ? altPicked[altKey] : undefined
          const altAnswered = altChosen !== undefined
          const altWrong = altAnswered && altChosen !== altQ.answer
          const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100)

          return (
            <div className="quiz__single">
              <div className="quiz__progress">
                <div className="quiz__progress-meta">
                  <span>Questão {currentIndex + 1} de {questions.length}</span>
                  <span className="quiz__progress-level">{q.level}</span>
                </div>
                <div className="quiz__progress-bar">
                  <div className="quiz__progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <section key={q.id} className="quiz__question">
                <p className="quiz__text">
                  <MathText text={q.question} />
                </p>

                {!answered && q.hint && (
                  <div className="hint-wrap">
                    <button
                      type="button"
                      className="quiz__btn quiz__btn--hint"
                      onClick={() => setShowHint((h) => ({ ...h, [q.id]: !h[q.id] }))}
                    >
                      <Lightbulb size={17} /> {showHint[q.id] ? 'Ocultar ajuda' : 'Preciso de uma dica'}
                    </button>
                    {showHint[q.id] && (
                      <p className="hint-box">
                        <MathText text={q.hint} />
                      </p>
                    )}
                  </div>
                )}

                <QuestionTable table={q.table} />
                <div className="quiz__options">
                  {q.options.map((opt, oi) => {
                    let state = ''
                    if (answered && oi === q.answer) state = 'is-correct'
                    else if (answered && oi === chosen) state = 'is-wrong'
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={answered}
                        className={`quiz__option ${state}`}
                        onClick={() => setPicked((p) => ({ ...p, [q.id]: oi }))}
                      >
                        <span className="quiz__opt-letter">{LETTERS[oi] || oi + 1}.</span>{' '}
                        <MathText text={opt} />
                      </button>
                    )
                  })}
                </div>

                {answered && (
                  <div className="quiz__feedback-stack">
                    {isWrong && diag && (
                      <div className="prob-card">
                        <h4 className="prob-card__title">
                          <AlertCircle size={18} /> Probabilidade da causa do erro
                        </h4>
                        <div className="prob-row">
                          <span>Falta de Fundamento do Assunto</span>
                          <strong>{diag.fundamento}%</strong>
                        </div>
                        <div className="prob-bar">
                          <div className="prob-bar__fill is-fund" style={{ width: `${diag.fundamento}%` }} />
                        </div>
                        <div className="prob-row">
                          <span>Falta de Atenção</span>
                          <strong>{diag.atencao}%</strong>
                        </div>
                        <div className="prob-bar">
                          <div className="prob-bar__fill is-att" style={{ width: `${diag.atencao}%` }} />
                        </div>
                        {diag.foco && (
                          <p className="prob-focus">
                            Ponto central: <strong>{diag.foco}</strong>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="analysis-box">
                      <h4 className="analysis-box__title">
                        <Compass size={18} /> Análise de cada alternativa
                      </h4>
                      <ul className="analysis-list">
                        {q.options.map((opt, oi) => {
                          const isRight = oi === q.answer
                          const wasChosen = oi === chosen
                          return (
                            <li
                              key={oi}
                              className={`analysis-item ${isRight ? 'is-correct' : 'is-wrong'} ${wasChosen ? 'is-chosen' : ''}`}
                            >
                              <div className="analysis-item__head">
                                {isRight ? (
                                  <CheckCircle2 size={18} className="icon-ok" />
                                ) : (
                                  <XCircle size={18} className="icon-err" />
                                )}
                                <strong>
                                  {LETTERS[oi] || oi + 1}) <MathText text={opt} />
                                </strong>
                                <span className="analysis-item__badge">
                                  {isRight ? 'Correta' : wasChosen ? 'Sua escolha (Errada)' : 'Errada'}
                                </span>
                              </div>
                              <p className="analysis-item__reason">
                                <MathText text={q.optionReasons?.[oi] || ''} />
                              </p>
                            </li>
                          )
                        })}
                      </ul>
                    </div>

                    {q.confusion && (
                      <div className="confusion-box">
                        <h4 className="confusion-box__title">
                          <HelpCircle size={18} /> Onde você pode ter confundido
                        </h4>
                        <p className="confusion-box__text">
                          <MathText text={q.confusion} />
                        </p>
                      </div>
                    )}

                    {q.improvementPoints?.length > 0 && (
                      <div className="improve-box">
                        <h4 className="improve-box__title">
                          <Target size={18} /> Pontos a melhorar
                        </h4>
                        <div className="improve-tags">
                          {q.improvementPoints.map((pt) => (
                            <span key={pt} className="improve-tag">{pt}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {isWrong && altQ && (
                      <div className="quiz__wrong-box">
                        <p className="quiz__wrong-title">
                          <AlertCircle size={18} /> Pratique com uma questão alternativa ({currentAltIdx + 1} de {altList.length})
                        </p>
                        <div className="quiz__alt-card">
                          <p className="quiz__text"><MathText text={altQ.question} /></p>
                          <QuestionTable table={altQ.table} />
                          <div className="quiz__options">
                            {altQ.options.map((opt, oi) => {
                              let state = ''
                              if (altAnswered && oi === altQ.answer) state = 'is-correct'
                              else if (altAnswered && oi === altChosen) state = 'is-wrong'
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  disabled={altAnswered}
                                  className={`quiz__option ${state}`}
                                  onClick={() => setAltPicked((p) => ({ ...p, [altKey]: oi }))}
                                >
                                  <span className="quiz__opt-letter">{LETTERS[oi] || oi + 1}.</span>{' '}
                                  <MathText text={opt} />
                                </button>
                              )
                            })}
                          </div>

                          {altAnswered && !altWrong && (
                            <p className="quiz__explanation is-correct">
                              <CheckCircle2 size={18} className="quiz__inline-icon" />
                              <span>Acertou na alternativa! <MathText text={altQ.explanation} /></span>
                            </p>
                          )}

                          {altWrong && (
                            <div className="quiz__alt-retry">
                              <p className="quiz__explanation">
                                <MathText text={altQ.wrongReasons?.[altChosen] || altQ.explanation} />
                              </p>
                              {currentAltIdx + 1 < altList.length && (
                                <button
                                  type="button"
                                  className="quiz__btn"
                                  onClick={() =>
                                    setAltStep((s) => ({ ...s, [q.id]: currentAltIdx + 1 }))
                                  }
                                >
                                  Tentar próxima versão alternativa ({currentAltIdx + 2}/{altList.length})
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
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
                    disabled={!answered}
                    onClick={() => setCurrentIndex((i) => i + 1)}
                  >
                    Próxima questão <ArrowRight size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="setup-start"
                    disabled={!answered}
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
