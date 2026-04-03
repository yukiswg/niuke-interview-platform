import katex from 'katex'
import 'katex/dist/katex.min.css'

interface MathTextProps {
  text: string
  className?: string
}

function renderKatex(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode,
    })
  } catch {
    return latex
  }
}

function processText(text: string): string {
  const segments: string[] = []

  // Step 1: Split on $$...$$ (block math)
  const blockParts = text.split(/(\$\$[\s\S]*?\$\$)/)

  for (const blockPart of blockParts) {
    if (blockPart.startsWith('$$') && blockPart.endsWith('$$')) {
      const latex = blockPart.slice(2, -2).trim()
      segments.push(renderKatex(latex, true))
      continue
    }

    // Step 2: Split on $...$ (inline math)
    const inlineParts = blockPart.split(/(\$(?!\$)(?:[^$\\]|\\.)+\$)/)

    for (const inlinePart of inlineParts) {
      if (inlinePart.startsWith('$') && inlinePart.endsWith('$') && inlinePart.length > 2) {
        const latex = inlinePart.slice(1, -1).trim()
        segments.push(renderKatex(latex, false))
        continue
      }

      // No auto-detection — plain text stays plain
      segments.push(inlinePart)
    }
  }

  return segments.join('')
}

export default function MathText({ text, className }: MathTextProps) {
  if (!text) return null

  let html: string
  try {
    html = processText(text)
  } catch {
    return <span className={className}>{text}</span>
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
