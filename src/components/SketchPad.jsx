import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Circle,
  Eraser,
  MousePointer,
  Pencil,
  Plus,
  Shapes,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
  X,
} from 'lucide-react'
import './SketchPad.css'

const COLORS = [
  { id: 'black', label: 'Preta', hex: '#18181b' },
  { id: 'red', label: 'Vermelha', hex: '#dc2626' },
  { id: 'blue', label: 'Azul', hex: '#2563eb' },
]

const STROKE_WIDTHS = [
  { id: 'thin', label: 'Fina', value: 1.6, dot: 4 },
  { id: 'medium', label: 'Média', value: 2.8, dot: 7 },
  { id: 'thick', label: 'Grossa', value: 5.5, dot: 11 },
]

const TOOLS = [
  { id: 'select', label: 'Selecionar', Icon: MousePointer },
  { id: 'pen', label: 'Caneta', Icon: Pencil },
  { id: 'eraser', label: 'Borracha', Icon: Eraser },
  { id: 'circle', label: 'Círculo', Icon: Circle },
  { id: 'rect', label: 'Retângulo', Icon: Square },
  { id: 'triangle', label: 'Triângulo', Icon: Triangle },
  { id: 'text', label: 'Texto', Icon: Type },
]

const CANVAS_W = 640
const CANVAS_H = 360
const MAX_TABS = 3

let nextItemId = 1
const makeId = () => `sk-${nextItemId++}`

function getItemBounds(item, ctx) {
  if (item.type === 'pen') {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of item.points) {
      if (p.x < minX) minX = p.x
      if (p.y < minY) minY = p.y
      if (p.x > maxX) maxX = p.x
      if (p.y > maxY) maxY = p.y
    }
    return { x1: minX - 6, y1: minY - 6, x2: maxX + 6, y2: maxY + 6 }
  }
  if (item.type === 'text') {
    let w = item.value.length * 7.5
    if (ctx) {
      ctx.save()
      ctx.font = '700 13px Nunito, system-ui, sans-serif'
      w = Math.max(16, ctx.measureText(item.value).width)
      ctx.restore()
    }
    return { x1: item.x - 4, y1: item.y - 4, x2: item.x + w + 4, y2: item.y + 16 }
  }
  return {
    x1: Math.min(item.x1, item.x2) - 4,
    y1: Math.min(item.y1, item.y2) - 4,
    x2: Math.max(item.x1, item.x2) + 4,
    y2: Math.max(item.y1, item.y2) + 4,
  }
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - x1, py - y1)
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function hitTest(item, x, y, ctx) {
  if (item.type === 'pen') {
    for (let i = 0; i < item.points.length; i++) {
      const a = item.points[i]
      const b = item.points[i + 1] || a
      if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= 10) return true
    }
    return false
  }
  if (item.type === 'circle') {
    const cx = (item.x1 + item.x2) / 2
    const cy = (item.y1 + item.y2) / 2
    const rx = Math.max(6, Math.abs(item.x2 - item.x1) / 2)
    const ry = Math.max(6, Math.abs(item.y2 - item.y1) / 2)
    const norm = Math.hypot((x - cx) / rx, (y - cy) / ry)
    return Math.abs(norm - 1) <= 0.18 || (rx < 18 && norm <= 1)
  }
  const b = getItemBounds(item, ctx)
  return x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2
}

function moveItem(item, dx, dy) {
  if (item.type === 'pen') {
    return { ...item, points: item.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
  }
  if (item.type === 'text') {
    return { ...item, x: item.x + dx, y: item.y + dy }
  }
  return {
    ...item,
    x1: item.x1 + dx,
    y1: item.y1 + dy,
    x2: item.x2 + dx,
    y2: item.y2 + dy,
  }
}

function drawItem(ctx, item) {
  ctx.save()
  ctx.strokeStyle = item.color
  ctx.fillStyle = item.color
  ctx.lineWidth = item.lineWidth || 2.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (item.type === 'pen') {
    if (item.points.length === 0) {
      ctx.restore()
      return
    }
    ctx.beginPath()
    ctx.moveTo(item.points[0].x, item.points[0].y)
    if (item.points.length === 1) {
      ctx.lineTo(item.points[0].x + 0.01, item.points[0].y + 0.01)
    } else {
      for (let i = 1; i < item.points.length; i++) {
        ctx.lineTo(item.points[i].x, item.points[i].y)
      }
    }
    ctx.stroke()
  } else if (item.type === 'rect') {
    ctx.strokeRect(item.x1, item.y1, item.x2 - item.x1, item.y2 - item.y1)
  } else if (item.type === 'circle') {
    const cx = (item.x1 + item.x2) / 2
    const cy = (item.y1 + item.y2) / 2
    const rx = Math.max(1, Math.abs(item.x2 - item.x1) / 2)
    const ry = Math.max(1, Math.abs(item.y2 - item.y1) / 2)
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (item.type === 'triangle') {
    const midX = (item.x1 + item.x2) / 2
    ctx.beginPath()
    ctx.moveTo(midX, item.y1)
    ctx.lineTo(item.x2, item.y2)
    ctx.lineTo(item.x1, item.y2)
    ctx.closePath()
    ctx.stroke()
  } else if (item.type === 'text') {
    ctx.font = '700 13px Nunito, system-ui, sans-serif'
    ctx.textBaseline = 'top'
    ctx.fillText(item.value, item.x, item.y)
  }

  ctx.restore()
}

function SketchPad() {
  const canvasRef = useRef(null)
  const textInputRef = useRef(null)
  const dragRef = useRef(null)

  const [tabs, setTabs] = useState([{ id: 1, label: 'Rascunho 1', items: [], history: [] }])
  const [activeTabId, setActiveTabId] = useState(1)
  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState('#18181b')
  const [strokeWidth, setStrokeWidth] = useState(2.8)
  const [selectedId, setSelectedId] = useState(null)
  const [draftShape, setDraftShape] = useState(null)
  const [textDraft, setTextDraft] = useState(null)

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0]
  const items = activeTab.items

  const updateActiveTab = useCallback(
    (updater) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? updater(t) : t)),
      )
    },
    [activeTab.id],
  )

  useEffect(() => {
    if (textDraft && textInputRef.current) {
      textInputRef.current.focus()
    }
  }, [textDraft])

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

    for (const item of items) {
      drawItem(ctx, item)
    }
    if (draftShape) {
      drawItem(ctx, draftShape)
    }
    if (selectedId) {
      const sel = items.find((i) => i.id === selectedId)
      if (sel) {
        const b = getItemBounds(sel, ctx)
        ctx.save()
        ctx.strokeStyle = '#2563eb'
        ctx.lineWidth = 1.5
        ctx.setLineDash([5, 4])
        ctx.strokeRect(b.x1 - 3, b.y1 - 3, b.x2 - b.x1 + 6, b.y2 - b.y1 + 6)
        ctx.restore()
      }
    }
  }, [items, draftShape, selectedId])

  useEffect(() => {
    renderCanvas()
  }, [renderCanvas])

  const getCoords = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * CANVAS_W) / rect.width,
      y: ((e.clientY - rect.top) * CANVAS_H) / rect.height,
      xPct: ((e.clientX - rect.left) / rect.width) * 100,
      yPct: ((e.clientY - rect.top) / rect.height) * 100,
    }
  }

  const commitText = () => {
    if (!textDraft) return
    const value = textDraft.value.trim()
    if (value) {
      const newItem = { id: makeId(), type: 'text', color, x: textDraft.x, y: textDraft.y, value }
      updateActiveTab((t) => ({
        ...t,
        history: [...t.history.slice(-24), t.items],
        items: [...t.items, newItem],
      }))
      setSelectedId(newItem.id)
    }
    setTextDraft(null)
  }

  const handlePointerDown = (e) => {
    if (textDraft) {
      commitText()
      return
    }
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const { x, y, xPct, yPct } = getCoords(e)

    if (tool === 'text') {
      e.preventDefault()
      setSelectedId(null)
      setTextDraft({ x, y, xPct, yPct, value: '' })
      return
    }

    canvas.setPointerCapture(e.pointerId)

    if (tool === 'select') {
      const hit = [...items].reverse().find((it) => hitTest(it, x, y, ctx))
      if (hit) {
        setSelectedId(hit.id)
        dragRef.current = {
          mode: 'move',
          id: hit.id,
          lastX: x,
          lastY: y,
          pushedHistory: false,
        }
      } else {
        setSelectedId(null)
        dragRef.current = null
      }
      return
    }

    if (tool === 'eraser') {
      setSelectedId(null)
      const hit = [...items].reverse().find((it) => hitTest(it, x, y, ctx))
      if (hit) {
        updateActiveTab((t) => ({
          ...t,
          history: [...t.history.slice(-24), t.items],
          items: t.items.filter((i) => i.id !== hit.id),
        }))
        dragRef.current = { mode: 'erase', pushedHistory: true }
      } else {
        dragRef.current = { mode: 'erase', pushedHistory: false }
      }
      return
    }

    setSelectedId(null)
    if (tool === 'pen') {
      const shape = { id: makeId(), type: 'pen', color, lineWidth: strokeWidth, points: [{ x, y }] }
      setDraftShape(shape)
      dragRef.current = { mode: 'draw', shape }
    } else {
      const shape = { id: makeId(), type: tool, color, lineWidth: strokeWidth, x1: x, y1: y, x2: x, y2: y }
      setDraftShape(shape)
      dragRef.current = { mode: 'draw', shape }
    }
  }

  const handlePointerMove = (e) => {
    const drag = dragRef.current
    if (!drag) return
    const { x, y } = getCoords(e)

    if (drag.mode === 'move') {
      const dx = x - drag.lastX
      const dy = y - drag.lastY
      drag.lastX = x
      drag.lastY = y
      updateActiveTab((t) => ({
        ...t,
        history: drag.pushedHistory ? t.history : [...t.history.slice(-24), t.items],
        items: t.items.map((it) => (it.id === drag.id ? moveItem(it, dx, dy) : it)),
      }))
      drag.pushedHistory = true
      return
    }

    if (drag.mode === 'erase') {
      const ctx = canvasRef.current?.getContext('2d')
      const hit = [...items].reverse().find((it) => hitTest(it, x, y, ctx))
      if (hit) {
        updateActiveTab((t) => ({
          ...t,
          history: drag.pushedHistory ? t.history : [...t.history.slice(-24), t.items],
          items: t.items.filter((i) => i.id !== hit.id),
        }))
        drag.pushedHistory = true
      }
      return
    }

    if (drag.mode === 'draw') {
      if (drag.shape.type === 'pen') {
        drag.shape = { ...drag.shape, points: [...drag.shape.points, { x, y }] }
      } else {
        drag.shape = { ...drag.shape, x2: x, y2: y }
      }
      setDraftShape(drag.shape)
    }
  }

  const handlePointerUp = () => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return

    if (drag.mode === 'draw' && drag.shape) {
      const finalShape = drag.shape
      setDraftShape(null)
      updateActiveTab((t) => ({
        ...t,
        history: [...t.history.slice(-24), t.items],
        items: [...t.items, finalShape],
      }))
    }
  }

  const handleUndo = () => {
    setSelectedId(null)
    updateActiveTab((t) => {
      if (t.history.length === 0) return t
      const prevItems = t.history[t.history.length - 1]
      return {
        ...t,
        history: t.history.slice(0, -1),
        items: prevItems,
      }
    })
  }

  const handleDeleteSelected = () => {
    if (!selectedId) return
    updateActiveTab((t) => ({
      ...t,
      history: [...t.history.slice(-24), t.items],
      items: t.items.filter((i) => i.id !== selectedId),
    }))
    setSelectedId(null)
  }

  const handleClear = () => {
    setSelectedId(null)
    setTextDraft(null)
    updateActiveTab((t) => ({
      ...t,
      history: [...t.history.slice(-24), t.items],
      items: [],
    }))
  }

  const stampVenn = (circleCount = 3) => {
    const cx = CANVAS_W / 2
    const cy = CANVAS_H / 2
    const r = circleCount === 2 ? 96 : 82
    const centers =
      circleCount === 2
        ? [
            [cx - 64, cy],
            [cx + 64, cy],
          ]
        : [
            [cx - 56, cy + 12 - 48],
            [cx + 56, cy + 12 - 48],
            [cx, cy + 12 + 48 * 0.85],
          ]

    const newCircles = centers.map(([x, y]) => ({
      id: makeId(),
      type: 'circle',
      color: '#3f3f46',
      lineWidth: 2.2,
      x1: x - r,
      y1: y - r,
      x2: x + r,
      y2: y + r,
    }))

    setSelectedId(null)
    updateActiveTab((t) => ({
      ...t,
      history: [...t.history.slice(-24), t.items],
      items: [...t.items, ...newCircles],
    }))
  }

  const addTab = () => {
    if (tabs.length >= MAX_TABS) return
    const nextNum = tabs.reduce((m, t) => Math.max(m, t.id), 0) + 1
    const newTab = { id: nextNum, label: `Rascunho ${tabs.length + 1}`, items: [], history: [] }
    setTabs((prev) => [...prev, newTab])
    setActiveTabId(nextNum)
    setSelectedId(null)
    setTextDraft(null)
  }

  const removeTab = (id, e) => {
    e.stopPropagation()
    if (tabs.length <= 1) return
    const filtered = tabs
      .filter((t) => t.id !== id)
      .map((t, idx) => ({ ...t, label: `Rascunho ${idx + 1}` }))
    setTabs(filtered)
    if (activeTabId === id) {
      setActiveTabId(filtered[0].id)
      setSelectedId(null)
      setTextDraft(null)
    }
  }

  return (
    <div className="sketch">
      <div className="sketch__tabs" role="tablist" aria-label="Abas de rascunho">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tab"
            aria-selected={tab.id === activeTab.id}
            tabIndex={0}
            className={`sketch__tab ${tab.id === activeTab.id ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTabId(tab.id)
              setSelectedId(null)
              setTextDraft(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setActiveTabId(tab.id)
                setSelectedId(null)
                setTextDraft(null)
              }
            }}
          >
            <span>{tab.label}</span>
            {tabs.length > 1 && (
              <button
                type="button"
                className="sketch__tab-close"
                aria-label={`Fechar ${tab.label}`}
                onClick={(e) => removeTab(tab.id, e)}
              >
                <X size={12} />
              </button>
            )}
          </div>
        ))}
        {tabs.length < MAX_TABS && (
          <button
            type="button"
            className="sketch__tab-add"
            title="Adicionar novo rascunho (até 3)"
            onClick={addTab}
          >
            <Plus size={14} />
            <span>Novo</span>
          </button>
        )}
      </div>

      <div className="sketch__toolbar">
        <div className="sketch__group" role="group" aria-label="Ferramentas de desenho">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`sketch__btn ${tool === id ? 'is-active' : ''}`}
              title={label}
              onClick={() => {
                if (textDraft) commitText()
                if (id !== 'select') setSelectedId(null)
                setTool(id)
              }}
            >
              <Icon size={15} />
              <span className="sketch__btn-label">{label}</span>
            </button>
          ))}
        </div>

        <div className="sketch__group" role="group" aria-label="Cores da caneta">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`sketch__color ${color === c.hex ? 'is-active' : ''}`}
              title={`Cor ${c.label}`}
              aria-label={`Cor ${c.label}`}
              style={{ backgroundColor: c.hex }}
              onClick={() => setColor(c.hex)}
            />
          ))}
        </div>

        <div className="sketch__group" role="group" aria-label="Grossura do traço">
          {STROKE_WIDTHS.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`sketch__width-btn ${strokeWidth === w.value ? 'is-active' : ''}`}
              title={`Grossura ${w.label}`}
              aria-label={`Grossura ${w.label}`}
              onClick={() => setStrokeWidth(w.value)}
            >
              <span
                className="sketch__width-dot"
                style={{ width: `${w.dot}px`, height: `${w.dot}px` }}
              />
            </button>
          ))}
        </div>

        <div className="sketch__group">
          <button
            type="button"
            className="sketch__btn sketch__btn--venn"
            title="Inserir diagrama de Venn vazio (2 círculos)"
            onClick={() => stampVenn(2)}
          >
            <Shapes size={15} />
            <span>Venn 2</span>
          </button>
          <button
            type="button"
            className="sketch__btn sketch__btn--venn"
            title="Inserir diagrama de Venn vazio (3 círculos)"
            onClick={() => stampVenn(3)}
          >
            <Shapes size={15} />
            <span>Venn 3</span>
          </button>
          {selectedId && (
            <button
              type="button"
              className="sketch__btn sketch__btn--danger"
              title="Apagar item selecionado"
              onClick={handleDeleteSelected}
            >
              <Trash2 size={15} />
              <span className="sketch__btn-label">Apagar</span>
            </button>
          )}
          <button type="button" className="sketch__btn" title="Desfazer" onClick={handleUndo}>
            <Undo2 size={15} />
          </button>
          <button type="button" className="sketch__btn" title="Limpar rascunho" onClick={handleClear}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="sketch__stage">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className={`sketch__canvas is-${tool}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
        {textDraft && (
          <input
            ref={textInputRef}
            type="text"
            className="sketch__text-input"
            style={{
              left: `${Math.min(82, Math.max(2, textDraft.xPct))}%`,
              top: `${Math.min(86, Math.max(2, textDraft.yPct))}%`,
              color,
            }}
            placeholder="Digite e Enter..."
            value={textDraft.value}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => setTextDraft((d) => ({ ...d, value: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commitText()
              }
              if (e.key === 'Escape') setTextDraft(null)
            }}
            onBlur={commitText}
          />
        )}
      </div>
    </div>
  )
}

export default SketchPad
