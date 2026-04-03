import { useState, useEffect, useCallback } from 'react'
import type { ACMProblem } from '../../types'
import { usePyodide } from '../../hooks/usePyodide'
import { judgeSubmission } from '../../lib/judge'
import CodeEditor, { loadDraft, saveDraft, clearDraft } from './CodeEditor'
import TestResultPanel from './TestResultPanel'
import type { TestState } from './TestResultPanel'

interface ProblemSolverProps {
  problemId: number
  slug: string
  onBack: () => void
}

const difficultyColor: Record<string, string> = {
  Easy: 'bg-success/20 text-success',
  Medium: 'bg-warning/20 text-warning',
  Hard: 'bg-danger/20 text-danger',
}

function simpleMarkdown(md: string): string {
  let html = md
    // code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="bg-surface/80 rounded-lg p-3 my-2 text-xs font-mono border border-border/30 overflow-auto"><code>$2</code></pre>')
    // headings
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold text-text mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-semibold text-text mt-4 mb-2">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold text-text mt-4 mb-2">$1</h1>')
    // bold
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-text">$1</strong>')
    // inline code
    .replace(/`([^`]+)`/g, '<code class="bg-surface-light/60 px-1.5 py-0.5 rounded text-xs font-mono text-primary-light">$1</code>')
    // line breaks (double newline = paragraph)
    .replace(/\n\n/g, '</p><p class="mb-2 leading-relaxed">')
    // single newlines
    .replace(/\n/g, '<br/>')

  return `<p class="mb-2 leading-relaxed">${html}</p>`
}

function setAcStatus(problemId: number, passed: boolean): void {
  try {
    const key = 'lc-ac-status'
    const raw = localStorage.getItem(key)
    const map: Record<string, boolean> = raw ? JSON.parse(raw) : {}
    map[String(problemId)] = passed
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    // ignore
  }
}

export default function ProblemSolver({ problemId, slug, onBack }: ProblemSolverProps) {
  const [problem, setProblem] = useState<ACMProblem | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [testState, setTestState] = useState<TestState>({ kind: 'idle' })
  const [hintsOpen, setHintsOpen] = useState(false)
  const { ready, loading: pyLoading, run } = usePyodide()

  // Load problem data
  useEffect(() => {
    fetch(`/data/problems/${problemId}-${slug}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data: ACMProblem) => {
        setProblem(data)
        const draft = loadDraft(problemId)
        setCode(draft ?? data.template)
      })
      .catch(err => {
        setLoadError(`加载题目失败: ${err instanceof Error ? err.message : String(err)}`)
      })
  }, [problemId, slug])

  const handleReset = useCallback(() => {
    if (!problem) return
    if (confirm('确定要重置代码吗？这将清除你的草稿。')) {
      setCode(problem.template)
      clearDraft(problemId)
      saveDraft(problemId, problem.template)
      setTestState({ kind: 'idle' })
    }
  }, [problem, problemId])

  const handleRunExamples = useCallback(async () => {
    if (!problem || !ready) return
    setTestState({ kind: 'running' })
    const examples = problem.examples.map(e => ({ input: e.input, output: e.output }))
    const result = await judgeSubmission(examples, code, problem.judge, run)
    setTestState({ kind: 'done', result })
  }, [problem, ready, code, run])

  const handleSubmit = useCallback(async () => {
    if (!problem || !ready) return
    setTestState({ kind: 'running' })
    const result = await judgeSubmission(problem.testCases, code, problem.judge, run)
    setTestState({ kind: 'done', result })
    if (result.status === 'AC') {
      setAcStatus(problemId, true)
    }
  }, [problem, ready, code, run, problemId])

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-in">
        <div className="glass rounded-2xl p-8 text-center max-w-md">
          <p className="text-danger text-lg font-semibold mb-2">加载失败</p>
          <p className="text-text-muted text-sm mb-4">{loadError}</p>
          <button onClick={onBack} className="px-4 py-2 rounded-lg bg-primary/20 text-primary-light hover:bg-primary/30 transition-colors text-sm font-medium">
            返回列表
          </button>
        </div>
      </div>
    )
  }

  if (!problem) {
    return (
      <div className="flex items-center justify-center py-20 animate-in">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-text-muted text-sm">加载题目...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] animate-in">
      {/* Top bar */}
      <div className="flex items-center justify-between px-2 py-3 border-b border-border/30">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-text-muted hover:text-text transition-colors text-sm flex items-center gap-1"
          >
            <span>&larr;</span> 返回
          </button>
          <h1 className="text-base font-semibold text-text">
            {problem.id}. {problem.titleZh || problem.title}
          </h1>
          <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${difficultyColor[problem.difficulty] || ''}`}>
            {problem.difficulty}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {/* Pyodide status */}
          <div className="flex items-center gap-1.5 text-xs">
            {pyLoading ? (
              <>
                <div className="w-2 h-2 bg-warning rounded-full animate-pulse" />
                <span className="text-text-muted">Python 加载中...</span>
              </>
            ) : ready ? (
              <>
                <div className="w-2 h-2 bg-success rounded-full" />
                <span className="text-text-muted">Python 就绪</span>
              </>
            ) : (
              <>
                <div className="w-2 h-2 bg-danger rounded-full" />
                <span className="text-text-muted">Python 不可用</span>
              </>
            )}
          </div>
          <button
            onClick={handleReset}
            className="text-xs text-text-muted hover:text-text transition-colors px-3 py-1.5 rounded-lg hover:bg-surface/50"
          >
            重置代码
          </button>
        </div>
      </div>

      {/* Main content - split panels */}
      <div className="flex flex-1 min-h-0 gap-1">
        {/* Left panel - problem description */}
        <div className="w-1/2 overflow-auto p-4 space-y-4 border-r border-border/20">
          {/* Description */}
          <div
            className="text-sm text-text/90"
            dangerouslySetInnerHTML={{ __html: simpleMarkdown(problem.description) }}
          />

          {/* Input/Output format */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-text mb-1">输入格式</h3>
              <p className="text-sm text-text-muted leading-relaxed">{problem.inputFormat}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-text mb-1">输出格式</h3>
              <p className="text-sm text-text-muted leading-relaxed">{problem.outputFormat}</p>
            </div>
          </div>

          {/* Examples */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text">样例</h3>
            {problem.examples.map((ex, i) => (
              <div key={i} className="glass rounded-xl p-3 space-y-2">
                <p className="text-xs font-medium text-text-muted">样例 {i + 1}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-text-muted mb-1">输入</p>
                    <pre className="text-xs bg-surface/80 rounded-lg p-2.5 text-text whitespace-pre-wrap font-mono border border-border/30">
                      {ex.input}
                    </pre>
                  </div>
                  <div>
                    <p className="text-xs text-text-muted mb-1">输出</p>
                    <pre className="text-xs bg-surface/80 rounded-lg p-2.5 text-text whitespace-pre-wrap font-mono border border-border/30">
                      {ex.output}
                    </pre>
                  </div>
                </div>
                {ex.explanation && (
                  <p className="text-xs text-text-muted border-l-2 border-primary/30 pl-3 leading-relaxed">
                    {ex.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Topics */}
          <div className="flex flex-wrap gap-1.5">
            {problem.topics.map(topic => (
              <span key={topic} className="text-xs px-2 py-0.5 rounded-md bg-surface-light/50 text-text-muted">
                {topic}
              </span>
            ))}
          </div>

          {/* Hints */}
          {problem.hints.length > 0 && (
            <div>
              <button
                onClick={() => setHintsOpen(!hintsOpen)}
                className="text-xs text-primary-light hover:text-primary transition-colors flex items-center gap-1 font-medium"
              >
                <span>{hintsOpen ? '\u25BE' : '\u25B8'}</span>
                {hintsOpen ? '收起提示' : `查看提示 (${problem.hints.length})`}
              </button>
              {hintsOpen && (
                <div className="mt-2 space-y-1.5 animate-in">
                  {problem.hints.map((hint, i) => (
                    <p key={i} className="text-xs text-text-muted pl-3 border-l-2 border-primary/30 leading-relaxed">
                      {hint}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right panel - editor & results */}
        <div className="w-1/2 flex flex-col min-h-0 p-4 gap-3">
          {/* Code editor */}
          <CodeEditor
            value={code}
            onChange={setCode}
            defaultValue={problem.template}
            problemId={problemId}
          />

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleRunExamples}
              disabled={!ready || testState.kind === 'running'}
              className="px-4 py-2 rounded-lg bg-surface-light/60 text-text text-sm font-medium hover:bg-surface-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testState.kind === 'running' ? '运行中...' : '运行样例'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={!ready || testState.kind === 'running'}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testState.kind === 'running' ? '运行中...' : '提交'}
            </button>
          </div>

          {/* Test results */}
          <div className="overflow-auto">
            <TestResultPanel state={testState} />
          </div>
        </div>
      </div>
    </div>
  )
}
