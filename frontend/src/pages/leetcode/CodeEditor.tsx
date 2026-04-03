import { useEffect, useRef, useCallback } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'

interface CodeEditorProps {
  value: string
  onChange: (value: string) => void
  defaultValue: string
  problemId: number
}

const STORAGE_PREFIX = 'lc-code-'

function getStorageKey(problemId: number): string {
  return `${STORAGE_PREFIX}${problemId}`
}

export function loadDraft(problemId: number): string | null {
  try {
    return localStorage.getItem(getStorageKey(problemId))
  } catch {
    return null
  }
}

export function saveDraft(problemId: number, code: string): void {
  try {
    localStorage.setItem(getStorageKey(problemId), code)
  } catch {
    // ignore storage errors
  }
}

export function clearDraft(problemId: number): void {
  try {
    localStorage.removeItem(getStorageKey(problemId))
  } catch {
    // ignore
  }
}

export default function CodeEditor({ value, onChange, defaultValue, problemId }: CodeEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleMount: OnMount = useCallback((editor) => {
    editorRef.current = editor
    editor.focus()
  }, [])

  const handleChange = useCallback((val: string | undefined) => {
    const code = val ?? defaultValue
    onChange(code)
    // debounce save to localStorage
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveDraft(problemId, code)
    }, 500)
  }, [onChange, defaultValue, problemId])

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [])

  return (
    <div className="flex-1 min-h-0 rounded-xl overflow-hidden border border-border/50">
      <Editor
        height="100%"
        language="python"
        theme="vs-dark"
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        onMount={handleMount}
        options={{
          fontSize: 14,
          fontFamily: "'Fira Code', 'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          lineNumbers: 'on',
          tabSize: 4,
          insertSpaces: true,
          automaticLayout: true,
          wordWrap: 'on',
          padding: { top: 12, bottom: 12 },
          renderLineHighlight: 'gutter',
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          bracketPairColorization: { enabled: true },
        }}
        loading={
          <div className="flex items-center justify-center h-full bg-[#1e1e1e]">
            <div className="text-text-muted text-sm animate-pulse">加载编辑器...</div>
          </div>
        }
      />
    </div>
  )
}
