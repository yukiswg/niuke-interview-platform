import { useState, useMemo } from 'react'
import { useLeetCode } from '../hooks/useData'
import type { LeetCodeProblem } from '../types'

type ViewMode = 'card' | 'list'
type Difficulty = 'All' | 'Easy' | 'Medium' | 'Hard'

const difficultyColor: Record<string, string> = {
  Easy: 'bg-success/20 text-success',
  Medium: 'bg-warning/20 text-warning',
  Hard: 'bg-danger/20 text-danger',
}

const difficultyDot: Record<string, string> = {
  Easy: 'bg-success',
  Medium: 'bg-warning',
  Hard: 'bg-danger',
}

function SkeletonCard() {
  return (
    <div className="glass rounded-2xl p-5 animate-pulse">
      <div className="h-4 bg-surface-light/40 rounded w-1/4 mb-3" />
      <div className="h-5 bg-surface-light/40 rounded w-3/4 mb-2" />
      <div className="h-4 bg-surface-light/40 rounded w-1/2 mb-4" />
      <div className="flex gap-2">
        <div className="h-6 bg-surface-light/40 rounded-full w-16" />
        <div className="h-6 bg-surface-light/40 rounded-full w-16" />
      </div>
    </div>
  )
}

function HintToggle({ hints }: { hints: string[] }) {
  const [open, setOpen] = useState(false)

  if (hints.length === 0) return null

  return (
    <div className="mt-3">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
        className="text-xs text-primary-light hover:text-primary transition-colors flex items-center gap-1"
      >
        <span className="text-sm">{open ? '▾' : '▸'}</span>
        {open ? '收起提示' : `查看提示 (${hints.length})`}
      </button>
      {open && (
        <div className="mt-2 space-y-1.5 animate-in">
          {hints.map((hint, i) => (
            <p key={i} className="text-xs text-text-muted pl-3 border-l-2 border-primary/30 leading-relaxed">
              {hint}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function ProblemCard({ problem, index }: { problem: LeetCodeProblem; index: number }) {
  return (
    <div className="glass rounded-2xl p-5 hover:border-primary/30 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5 animate-in group">
      <div className="flex items-start justify-between mb-2">
        <span className="text-xs text-text-muted font-mono">#{index + 1}</span>
        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${difficultyColor[problem.difficulty] || 'bg-surface text-text-muted'}`}>
          {problem.difficulty}
        </span>
      </div>

      <h3 className="text-sm font-semibold text-text leading-snug mb-1 group-hover:text-primary-light transition-colors">
        {problem.title}
      </h3>
      <p className="text-xs text-text-muted mb-3">{problem.titleZh}</p>

      <div className="flex flex-wrap gap-1.5 mb-1">
        {problem.topics.map(topic => (
          <span key={topic} className="text-xs px-2 py-0.5 rounded-md bg-surface-light/50 text-text-muted">
            {topic}
          </span>
        ))}
      </div>

      <HintToggle hints={problem.hints} />
    </div>
  )
}

function ProblemRow({ problem, index }: { problem: LeetCodeProblem; index: number }) {
  const [showHints, setShowHints] = useState(false)

  return (
    <div className="border-b border-border/50 last:border-b-0 hover:bg-surface/30 transition-colors">
      <div className="flex items-center gap-4 px-5 py-3.5">
        <span className="text-xs text-text-muted font-mono w-8 shrink-0">#{index + 1}</span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-text truncate">{problem.title}</span>
            <span className="text-xs text-text-muted truncate hidden sm:inline">
              {problem.titleZh}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 shrink-0 max-w-[200px] justify-end">
          {problem.topics.slice(0, 3).map(topic => (
            <span key={topic} className="text-xs px-2 py-0.5 rounded-md bg-surface-light/50 text-text-muted whitespace-nowrap">
              {topic}
            </span>
          ))}
          {problem.topics.length > 3 && (
            <span className="text-xs text-text-muted">+{problem.topics.length - 3}</span>
          )}
        </div>

        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full shrink-0 ${difficultyColor[problem.difficulty] || 'bg-surface text-text-muted'}`}>
          {problem.difficulty}
        </span>

        {problem.hints.length > 0 && (
          <button
            onClick={() => setShowHints(!showHints)}
            className="text-xs text-primary-light hover:text-primary transition-colors shrink-0"
            title="查看提示"
          >
            {showHints ? '▾ 提示' : '▸ 提示'}
          </button>
        )}
      </div>

      {showHints && problem.hints.length > 0 && (
        <div className="px-5 pb-3 pl-14 space-y-1 animate-in">
          {problem.hints.map((hint, i) => (
            <p key={i} className="text-xs text-text-muted pl-3 border-l-2 border-primary/30 leading-relaxed">
              {hint}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export default function LeetCodeHub() {
  const { data, loading } = useLeetCode()
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('All')
  const [selectedTopic, setSelectedTopic] = useState<string>('All')
  const [viewMode, setViewMode] = useState<ViewMode>('card')

  const allTopics = useMemo(() => {
    const set = new Set<string>()
    data.forEach(p => p.topics.forEach(t => set.add(t)))
    return ['All', ...Array.from(set).sort()]
  }, [data])

  const stats = useMemo(() => {
    const counts = { Easy: 0, Medium: 0, Hard: 0 }
    data.forEach(p => {
      if (p.difficulty in counts) counts[p.difficulty as keyof typeof counts]++
    })
    return counts
  }, [data])

  const filtered = useMemo(() => {
    return data.filter(p => {
      if (difficulty !== 'All' && p.difficulty !== difficulty) return false
      if (selectedTopic !== 'All' && !p.topics.includes(selectedTopic)) return false
      if (search) {
        const q = search.toLowerCase()
        if (!p.title.toLowerCase().includes(q) && !p.titleZh.includes(q)) return false
      }
      return true
    })
  }, [data, difficulty, selectedTopic, search])

  if (loading) {
    return (
      <div className="space-y-6 animate-in">
        <div className="h-8 bg-surface-light/40 rounded w-48 animate-pulse" />
        <div className="flex gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-20 bg-surface-light/40 rounded-2xl flex-1 animate-pulse" />
          ))}
        </div>
        <div className="h-10 bg-surface-light/40 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">LeetCode Hot 100</h2>
        <p className="text-text-muted text-sm mt-1">
          精选高频算法题，助你攻克技术面试
        </p>
      </div>

      {/* Stats badges */}
      <div className="flex gap-4">
        {(Object.entries(stats) as [string, number][]).map(([level, count]) => (
          <div key={level} className="glass rounded-2xl px-5 py-3.5 flex items-center gap-3 flex-1">
            <span className={`w-3 h-3 rounded-full ${difficultyDot[level]}`} />
            <div>
              <p className="text-lg font-bold text-text">{count}</p>
              <p className="text-xs text-text-muted">{level}</p>
            </div>
          </div>
        ))}
        <div className="glass rounded-2xl px-5 py-3.5 flex items-center gap-3 flex-1">
          <span className="w-3 h-3 rounded-full bg-primary" />
          <div>
            <p className="text-lg font-bold text-text">{data.length}</p>
            <p className="text-xs text-text-muted">Total</p>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="glass rounded-2xl p-4 space-y-3">
        {/* Search */}
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm">
            &#128269;
          </span>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索题目名称..."
            className="w-full bg-surface/50 border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
          />
        </div>

        {/* Difficulty & View toggle row */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted mr-1">难度:</span>
            {(['All', 'Easy', 'Medium', 'Hard'] as Difficulty[]).map(d => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                  difficulty === d
                    ? d === 'All'
                      ? 'bg-primary/20 text-primary-light'
                      : difficultyColor[d]
                    : 'text-text-muted hover:text-text hover:bg-surface/50'
                }`}
              >
                {d === 'All' ? '全部' : d}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-surface/50 rounded-lg p-1">
            <button
              onClick={() => setViewMode('card')}
              className={`text-xs px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'card' ? 'bg-primary/20 text-primary-light' : 'text-text-muted hover:text-text'
              }`}
            >
              &#9638; 卡片
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`text-xs px-3 py-1.5 rounded-md transition-all ${
                viewMode === 'list' ? 'bg-primary/20 text-primary-light' : 'text-text-muted hover:text-text'
              }`}
            >
              &#9776; 列表
            </button>
          </div>
        </div>

        {/* Topic filter */}
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-text-muted mr-1 py-1">Topic:</span>
          {allTopics.map(topic => (
            <button
              key={topic}
              onClick={() => setSelectedTopic(topic)}
              className={`text-xs px-2.5 py-1 rounded-lg transition-all ${
                selectedTopic === topic
                  ? 'bg-primary/20 text-primary-light'
                  : 'text-text-muted hover:text-text hover:bg-surface/50'
              }`}
            >
              {topic === 'All' ? '全部' : topic}
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-text-muted">
          共 <span className="text-primary-light font-medium">{filtered.length}</span> 道题目
          {(search || difficulty !== 'All' || selectedTopic !== 'All') && (
            <span className="ml-1">(已筛选)</span>
          )}
        </p>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <p className="text-text-muted text-sm">没有找到匹配的题目</p>
          <button
            onClick={() => { setSearch(''); setDifficulty('All'); setSelectedTopic('All') }}
            className="text-primary-light text-sm mt-2 hover:underline"
          >
            清除筛选条件
          </button>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p, i) => (
            <ProblemCard key={p.id} problem={p} index={i} />
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl overflow-hidden">
          {/* List header */}
          <div className="flex items-center gap-4 px-5 py-2.5 border-b border-border/50 text-xs text-text-muted font-medium">
            <span className="w-8 shrink-0">#</span>
            <span className="flex-1">题目</span>
            <span className="max-w-[200px] text-right">Topics</span>
            <span className="shrink-0">难度</span>
            <span className="shrink-0 w-12" />
          </div>
          {filtered.map((p, i) => (
            <ProblemRow key={p.id} problem={p} index={i} />
          ))}
        </div>
      )}
    </div>
  )
}
