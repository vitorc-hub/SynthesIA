import katex from 'katex'

// Renderiza trechos entre $...$ usando KaTeX para exibir símbolos lógicos e matemáticos
// exatamente como na notação formal (∀, ∃, →, ↔, ∧, ¬, etc.).
export default function MathText({ text }) {
  if (typeof text !== 'string' || !text) return null

  const parts = text.split(/(\$[^$]+\$)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const expr = part.slice(1, -1)
          const html = katex.renderToString(expr, {
            throwOnError: false,
            displayMode: false,
          })
          return (
            <span
              key={i}
              className="math-inline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )
        }
        return <span key={i}>{part}</span>
      })}
    </>
  )
}
