import { useState, useMemo } from 'react'
import { usePremium } from '../hooks/useData'
import type { PremiumQuestion } from '../types'
import MathText from '../components/MathText'

const DIFFICULTY_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  easy: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: '简单' },
  简单: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: '简单' },
  medium: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '中等' },
  中等: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '中等' },
  hard: { bg: 'bg-red-500/20', text: 'text-red-400', label: '困难' },
  困难: { bg: 'bg-red-500/20', text: 'text-red-400', label: '困难' },
}

function getDiffStyle(d: string) {
  return DIFFICULTY_STYLE[d.toLowerCase()] ?? DIFFICULTY_STYLE[d] ?? { bg: 'bg-surface/40', text: 'text-text-muted', label: d }
}

function FrequencyBar({ score }: { score: number }) {
  const pct = Math.min(100, Math.max(0, score * 10))
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-muted whitespace-nowrap">热度</span>
      <div className="flex-1 h-1.5 bg-surface/60 rounded-full overflow-hidden max-w-[120px]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-pink-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-primary-light font-medium">{score}</span>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="glass rounded-xl p-5 animate-pulse">
      <div className="h-5 bg-surface-light/40 rounded w-2/3 mb-3" />
      <div className="flex gap-2 mb-2">
        <div className="h-5 bg-surface-light/30 rounded w-14" />
        <div className="h-5 bg-surface-light/30 rounded w-20" />
      </div>
      <div className="h-3 bg-surface-light/20 rounded w-24" />
    </div>
  )
}

function PremiumCard({ q }: { q: PremiumQuestion }) {
  const [open, setOpen] = useState(false)
  const diff = getDiffStyle(q.difficulty)

  return (
    <div className="glass rounded-xl overflow-hidden transition-all duration-300 hover:border-primary/30 animate-in">
      {/* Header - always visible */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left p-5 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm text-text leading-relaxed font-medium flex-1">{q.question}</p>
          <svg
            className={`w-4 h-4 text-text-muted shrink-0 transition-transform duration-300 mt-0.5 ${open ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Difficulty */}
          <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${diff.bg} ${diff.text}`}>
            {diff.label}
          </span>

          {/* Subcategory */}
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light border border-primary/20">
            {q.category}
          </span>

          {/* Companies */}
          {q.sourceCompanies.slice(0, 3).map(c => (
            <span
              key={c}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/20"
            >
              {c}
            </span>
          ))}
          {q.sourceCompanies.length > 3 && (
            <span className="text-xs text-text-muted">+{q.sourceCompanies.length - 3}</span>
          )}
        </div>

        <FrequencyBar score={q.frequencyScore} />
      </button>

      {/* Expandable body */}
      {open && (
        <div className="border-t border-border/50 p-5 space-y-5 animate-in">
          {/* Answer */}
          {q.detailedAnswer && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">详细答案</h4>
              <div className="text-sm text-text/90 leading-relaxed whitespace-pre-wrap bg-surface/30 rounded-lg p-4 border border-border/30">
                <MathText text={q.detailedAnswer} />
              </div>
            </div>
          )}

          {/* Key Points */}
          {q.keyPoints.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">关键要点</h4>
              <ul className="space-y-1.5">
                {q.keyPoints.map((point, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-text/85">
                    <span className="text-primary-light mt-0.5 shrink-0">*</span>
                    <MathText text={point} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Code Example */}
          {q.codeExample && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">代码示例</h4>
              <pre className="bg-[#0d0926] rounded-lg p-4 overflow-x-auto border border-border/30">
                <code className="text-xs text-emerald-300 font-mono leading-relaxed">{q.codeExample}</code>
              </pre>
            </div>
          )}

          {/* Tips */}
          {q.tips && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">面试技巧</h4>
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 text-sm text-amber-200/90 leading-relaxed">
                <MathText text={q.tips} />
              </div>
            </div>
          )}

          {/* Follow-ups */}
          {q.followUpQuestions.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">常见追问</h4>
              <ul className="space-y-1.5">
                {q.followUpQuestions.map((fu, i) => (
                  <li key={i} className="text-sm text-text-muted flex items-start gap-2">
                    <span className="text-primary-light shrink-0">Q{i + 1}.</span>
                    {fu}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Related Topics */}
          {q.relatedTopics.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-text-muted">相关主题:</span>
              {q.relatedTopics.map(topic => (
                <span key={topic} className="px-2 py-0.5 rounded text-xs bg-surface/50 text-text-muted border border-border/30">
                  {topic}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function PremiumBank() {
  const { data, loading, error, retry } = usePremium()
  const [activeCategory, setActiveCategory] = useState<string>('')
  const [search, setSearch] = useState('')

  const categories = useMemo(() => {
    const cats = [...new Set(data.map(q => q.category))].filter(Boolean)
    return cats
  }, [data])

  const filtered = useMemo(() => {
    let result = data
    if (activeCategory) {
      result = result.filter(q => q.category === activeCategory)
    }
    if (search.trim()) {
      const kw = search.trim().toLowerCase()
      result = result.filter(q =>
        q.question.toLowerCase().includes(kw) ||
        (q.detailedAnswer && q.detailedAnswer.toLowerCase().includes(kw)) ||
        q.keyPoints.some(p => p.toLowerCase().includes(kw))
      )
    }
    return result
  }, [data, activeCategory, search])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-8 bg-surface-light/30 rounded-xl animate-pulse w-48" />
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-8 bg-surface-light/20 rounded-lg animate-pulse w-20" />
          ))}
        </div>
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-20">
        <div className="glass rounded-2xl p-8 text-center max-w-md">
          <p className="text-red-400 text-lg font-semibold mb-2">加载失败</p>
          <p className="text-text-muted text-sm mb-4">{error}</p>
          <button onClick={retry} className="px-4 py-2 rounded-lg bg-primary/20 text-primary-light hover:bg-primary/30 transition-colors text-sm font-medium">
            重新加载
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">精选 76 题</h2>
        <p className="text-text-muted text-sm mt-1">精心策划的高质量题目，附详细答案与面试技巧</p>
      </div>

      {/* Search */}
      <div className="relative">
        <svg
          className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          placeholder="搜索题目、答案、关键点..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-11 pr-4 py-3 rounded-xl bg-surface/50 border border-border/50 text-text placeholder-text-muted text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
        />
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCategory('')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all border ${
            activeCategory === ''
              ? 'bg-primary/25 text-primary-light border-primary/40'
              : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
          }`}
        >
          全部 ({data.length})
        </button>
        {categories.map(cat => {
          const count = data.filter(q => q.category === cat).length
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all border ${
                activeCategory === cat
                  ? 'bg-primary/25 text-primary-light border-primary/40'
                  : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
              }`}
            >
              {cat} ({count})
            </button>
          )
        })}
      </div>

      {/* Stats */}
      <p className="text-sm text-text-muted">
        显示 <span className="text-primary-light font-semibold">{filtered.length}</span> 道题目
      </p>

      {/* Questions */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center">
            <p className="text-text-muted text-sm">该分类暂无题目</p>
          </div>
        ) : (
          filtered.map(q => <PremiumCard key={q.id} q={q} />)
        )}
      </div>
    </div>
  )
}
