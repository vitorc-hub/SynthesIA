import { useEffect, useRef, useState } from 'react'
import {
  Circle,
  Eraser,
  Pencil,
  Shapes,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from 'lucide-react'
import './SketchPad.css'

const COLORS = [
  { id: 'black', label: 'Preta', hex: '#18181b' },
  { id: 'red', label: 'Vermelha', hex: '#dc2626' },
  { id: 'blue', label: 'Azul', hex: '#2563eb' },
]

const TOOLS = [
  { id: 'pen', label: 'Caneta', Icon: Pencil },
  { id: 'eraser', label: 'Borracha', Icon: Eraser },
  { id: 'circle', label: 'Círculo', Icon: Circle },
  { id: 'rect', label: 'Retângulo', Icon: Square },
  { id: 'triangle', label: 'Triângulo', Icon: Triangle },
  { id: 'text', label: 'Texto', Icon: Type },
]

const CANVAS_W = 640
const CANVAS_H = 360

function SketchPad() {
  const canvasRef = useRef(null)
  const historyRef = useRef([])
  const drawingRef = useRef(false)
  const startRef = useRef({ x: 0, y: 0 })
  const snapshotRef = useRef(null)

  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState('#18181b')
  const [textDraft, setTextDraft] = useState(null)
  const textInputRef = useRef(null)

  useEffect(() => {
    if (textDraft && textInputRef.current) {
      textInputRef.current.focus()
    }
  }, [textDraft])

  const pushHistory = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    historyRef.current.push(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H))
    if (historyRef.current.length > 25) historyRef.current.shift()
  }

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

  const drawShape = (ctx, shapeTool, x1, y1, x2, y2) => {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    ctx.beginPath()

    if (shapeTool === 'rect') {
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)
    } else if (shapeTool === 'circle') {
      const cx = (x1 + x2) / 2
      const cy = (y1 + y2) / 2
      const rx = Math.abs(x2 - x1) / 2
      const ry = Math.abs(y2 - y1) / 2
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2)
      ctx.stroke()
    } else if (shapeTool === 'triangle') {
      const midX = (x1 + x2) / 2
      ctx.moveTo(midX, y1)
      ctx.lineTo(x2, y2)
      ctx.lineTo(x1, y2)
      ctx.closePath()
      ctx.stroke()
    }
    ctx.restore()
  }

  const commitText = () => {
    if (!textDraft) return
    const value = textDraft.value.trim()
    if (value) {
      pushHistory()
      const ctx = canvasRef.current.getContext('2d')
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = color
      ctx.font = '700 18px Nunito, system-ui, sans-serif'
      ctx.textBaseline = 'top'
      ctx.fillText(value, textDraft.x, textDraft.y)
      ctx.restore()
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
      setTextDraft({ x, y, xPct, yPct, value: '' })
      return
    }

    canvas.setPointerCapture(e.pointerId)
    drawingRef.current = true
    startRef.current = { x, y }
    pushHistory()

    if (tool === 'pen' || tool === 'eraser') {
      ctx.save()
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
      ctx.strokeStyle = color
      ctx.lineWidth = tool === 'eraser' ? 20 : 2.6
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 0.01, y + 0.01)
      ctx.stroke()
      ctx.restore()
    } else {
      snapshotRef.current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)
    }
  }

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const { x, y } = getCoords(e)

    if (tool === 'pen' || tool === 'eraser') {
      ctx.save()
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
      ctx.strokeStyle = color
      ctx.lineWidth = tool === 'eraser' ? 20 : 2.6
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.restore()
    } else if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0)
      drawShape(ctx, tool, startRef.current.x, startRef.current.y, x, y)
    }
  }

  const handlePointerUp = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    snapshotRef.current = null
  }

  const handleUndo = () => {
    const prev = historyRef.current.pop()
    if (!prev || !canvasRef.current) return
    canvasRef.current.getContext('2d').putImageData(prev, 0, 0)
  }

  const handleClear = () => {
    if (!canvasRef.current) return
    pushHistory()
    canvasRef.current.getContext('2d').clearRect(0, 0, CANVAS_W, CANVAS_H)
    setTextDraft(null)
  }

  const stampVenn = (circleCount = 3) => {
    if (!canvasRef.current) return
    pushHistory()
    const ctx = canvasRef.current.getContext('2d')
    const cx = CANVAS_W / 2
    const cy = CANVAS_H / 2

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = '#3f3f46'
    ctx.lineWidth = 2.2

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

    for (const [x, y] of centers) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  return (
    <div className="sketch">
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
            onChange={(e) => setTextDraft((d) => ({ ...d, value: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitText()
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
