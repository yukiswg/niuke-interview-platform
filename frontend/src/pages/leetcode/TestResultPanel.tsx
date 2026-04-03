import type { JudgeResult } from '../../lib/judge'

type TestState =
  | { kind: 'idle' }
  | { kind: 'running' }
  | { kind: 'done'; result: JudgeResult }

interface TestResultPanelProps {
  state: TestState
}

const statusConfig: Record<string, { label: string; bg: string; text: string; icon: string }> = {
  AC: { label: '通过', bg: 'bg-success/15 border-success/30', text: 'text-success', icon: '\u2713' },
  WA: { label: '答案错误', bg: 'bg-danger/15 border-danger/30', text: 'text-danger', icon: '\u2717' },
  RE: { label: '运行时错误', bg: 'bg-warning/15 border-warning/30', text: 'text-warning', icon: '!' },
  TLE: { label: '超出时间限制', bg: 'bg-danger/15 border-danger/30', text: 'text-danger', icon: '\u23F1' },
}

function CodeBlock({ label, content }: { label: string; content: string }) {
  return (
    <div>
      <p className="text-xs text-text-muted mb-1">{label}</p>
      <pre className="text-xs bg-surface/80 rounded-lg p-3 text-text whitespace-pre-wrap break-words font-mono border border-border/30 max-h-40 overflow-auto">
        {content || '(空)'}
      </pre>
    </div>
  )
}

export default function TestResultPanel({ state }: TestResultPanelProps) {
  if (state.kind === 'idle') {
    return (
      <div className="glass rounded-xl p-4 text-center">
        <p className="text-text-muted text-sm">点击"运行样例"或"提交"查看结果</p>
      </div>
    )
  }

  if (state.kind === 'running') {
    return (
      <div className="glass rounded-xl p-4 flex items-center justify-center gap-3">
        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-text-muted text-sm">正在运行...</p>
      </div>
    )
  }

  const { result } = state
  const cfg = statusConfig[result.status]

  return (
    <div className={`rounded-xl p-4 border ${cfg.bg} space-y-3 animate-in`}>
      {/* Status header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`text-lg font-bold ${cfg.text}`}>{cfg.icon}</span>
          <span className={`text-sm font-semibold ${cfg.text}`}>{cfg.label}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-text-muted">
          <span>
            {result.passedCount}/{result.totalCount} 通过
          </span>
          <span>
            {result.totalElapsed}ms
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-surface/60 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            result.status === 'AC' ? 'bg-success' : result.status === 'WA' ? 'bg-danger' : result.status === 'TLE' ? 'bg-danger' : 'bg-warning'
          }`}
          style={{ width: `${(result.passedCount / result.totalCount) * 100}%` }}
        />
      </div>

      {/* Error details */}
      {result.status === 'RE' && result.error && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-warning">错误信息:</p>
          <pre className="text-xs bg-surface/80 rounded-lg p-3 text-danger/90 whitespace-pre-wrap break-words font-mono border border-border/30 max-h-48 overflow-auto">
            {result.error}
          </pre>
        </div>
      )}

      {/* Failed case details */}
      {result.failedCase && result.status !== 'RE' && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-text-muted">
            第 {result.failedCase.index + 1} 个测试用例失败:
          </p>
          <div className="grid gap-2">
            <CodeBlock label="输入" content={result.failedCase.input} />
            <CodeBlock label="期望输出" content={result.failedCase.expected} />
            <CodeBlock label="实际输出" content={result.failedCase.actual} />
          </div>
        </div>
      )}

      {/* AC message */}
      {result.status === 'AC' && (
        <p className="text-sm text-success">
          通过所有 {result.totalCount} 个测试用例，总耗时 {result.totalElapsed}ms
        </p>
      )}
    </div>
  )
}

export type { TestState }
