import { useState, useMemo } from 'react'
import { useCanonicalQuestions } from '../hooks/useData'
import type { CanonicalQuestion } from '../types'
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

const CATEGORY_ORDER = ['全部', 'LLM', 'Agent', 'RAG', '推荐系统', '算法', '数据库']

type SortMode = 'confidence' | 'popularity'

function ConfidenceBar({ confidence }: { confidence: number }) {
  const pct = Math.min(100, Math.max(0, confidence * 100))
  const color = pct >= 80 ? 'from-emerald-400 to-emerald-500' : pct >= 50 ? 'from-amber-400 to-amber-500' : 'from-red-400 to-red-500'
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-muted whitespace-nowrap">置信度</span>
      <div className="flex-1 h-1.5 bg-surface/60 rounded-full overflow-hidden max-w-[120px]">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-primary-light font-medium">{Math.round(pct)}%</span>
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

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: string }) {
  return (
    <div className="glass rounded-xl p-4 flex items-center gap-3 flex-1 min-w-[140px]">
      <span className="text-2xl">{icon}</span>
      <div>
        <p className="text-lg font-bold text-text">{value}</p>
        <p className="text-xs text-text-muted">{label}</p>
      </div>
    </div>
  )
}

function KnowledgeCard({ q }: { q: CanonicalQuestion }) {
  const [open, setOpen] = useState(false)
  const diff = getDiffStyle(q.difficulty)
  const hasAnswer = q.reference_answer && q.reference_answer.trim().length > 0

  return (
    <div className="glass rounded-xl overflow-hidden transition-all duration-300 hover:border-primary/30 animate-in">
      {/* Header - always visible */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left p-5 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm text-text leading-relaxed font-medium flex-1">{q.normalized_question}</p>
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
          {/* Category */}
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light border border-primary/20">
            {q.category}
          </span>

          {/* Subtype */}
          {q.subtype && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-surface text-text-muted border border-border/30">
              {q.subtype}
            </span>
          )}

          {/* Difficulty */}
          <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${diff.bg} ${diff.text}`}>
            {diff.label}
          </span>

          {/* Companies */}
          {q.companies.slice(0, 3).map(c => (
            <span
              key={c}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/20"
            >
              {c}
            </span>
          ))}
          {q.companies.length > 3 && (
            <span className="text-xs text-text-muted">+{q.companies.length - 3}</span>
          )}

          {/* AI badge */}
          {q.source_mode !== 'extracted' && (
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-500/15 text-blue-300 border border-blue-500/20">
              AI
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-4">
          <ConfidenceBar confidence={q.confidence} />
          <span className="text-xs text-text-muted whitespace-nowrap">
            来自 {q.source_experiences.length} 篇面经
          </span>
        </div>
      </button>

      {/* Expandable body */}
      {open && (
        <div className="border-t border-border/50 p-5 space-y-5 animate-in">
          {/* Interviewer intent */}
          {q.interviewer_intent && (
            <p className="text-sm text-text-muted italic">{q.interviewer_intent}</p>
          )}

          {/* Reference answer */}
          {hasAnswer ? (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">参考答案</h4>
              <div className="text-sm text-text/90 leading-relaxed whitespace-pre-wrap bg-surface/30 rounded-lg p-4 border border-border/30">
                <MathText text={q.reference_answer} />
              </div>
            </div>
          ) : (
            <div className="bg-surface/30 rounded-lg p-4 border border-border/30 text-center">
              <p className="text-sm text-text-muted">暂无参考答案，可在精选题库中搜索相关内容</p>
            </div>
          )}

          {/* Key points */}
          {q.key_points.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">关键要点</h4>
              <ol className="space-y-1.5 list-decimal list-inside">
                {q.key_points.map((point, i) => (
                  <li key={i} className="text-sm text-text/85">
                    <MathText text={point} />
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Common mistakes */}
          {q.common_mistakes.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">常见误区</h4>
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 space-y-1.5">
                {q.common_mistakes.map((mistake, i) => (
                  <p key={i} className="text-sm text-amber-200/90 flex items-start gap-2">
                    <span className="text-red-400 shrink-0">⚠</span>
                    <MathText text={mistake} />
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Follow-ups */}
          {q.follow_ups.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">追问</h4>
              <ul className="space-y-1.5">
                {q.follow_ups.map((fu, i) => (
                  <li key={i} className="text-sm text-text-muted flex items-start gap-2">
                    <span className="text-primary-light shrink-0">Q{i + 1}.</span>
                    {fu}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Question variants */}
          {q.question_variants.length > 0 && (
            <div className="flex flex-wrap items-start gap-2">
              <span className="text-xs text-text-muted shrink-0 mt-0.5">其他问法：</span>
              <div className="space-y-1">
                {q.question_variants.map((variant, i) => (
                  <p key={i} className="text-xs text-text-muted">{variant}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function KnowledgeBank() {
  const { data, loading, error, retry } = useCanonicalQuestions()
  const [activeCategory, setActiveCategory] = useState<string>('全部')
  const [activeDifficulty, setActiveDifficulty] = useState<string>('全部')
  const [search, setSearch] = useState('')
  const [sortMode, setSortMode] = useState<SortMode>('confidence')

  // Compute stats
  const stats = useMemo(() => {
    const total = data.length
    const withAnswer = data.filter(q => q.reference_answer && q.reference_answer.trim().length > 0).length
    const companySet = new Set(data.flatMap(q => q.companies))
    const companiesCount = companySet.size
    const mvpCategories = ['LLM', 'Agent', 'RAG']
    const mvpCount = data.filter(q => mvpCategories.includes(q.category)).length
    return { total, withAnswer, companiesCount, mvpCount }
  }, [data])

  // Extract categories from data, maintaining preferred order
  const categories = useMemo(() => {
    const dataCats = new Set(data.map(q => q.category))
    const ordered = CATEGORY_ORDER.filter(c => c === '全部' || dataCats.has(c))
    const rest = [...dataCats].filter(c => !CATEGORY_ORDER.includes(c)).sort()
    if (rest.length > 0) {
      return [...ordered, ...rest]
    }
    return ordered
  }, [data])

  const difficulties = ['全部', '简单', '中等', '困难']

  // Filter and sort
  const filtered = useMemo(() => {
    let result = data

    if (activeCategory !== '全部') {
      result = result.filter(q => q.category === activeCategory)
    }

    if (activeDifficulty !== '全部') {
      result = result.filter(q => {
        const d = getDiffStyle(q.difficulty)
        return d.label === activeDifficulty
      })
    }

    if (search.trim()) {
      const kw = search.trim().toLowerCase()
      result = result.filter(q =>
        q.normalized_question.toLowerCase().includes(kw) ||
        q.reference_answer.toLowerCase().includes(kw) ||
        q.key_points.some(p => p.toLowerCase().includes(kw)) ||
        q.category.toLowerCase().includes(kw) ||
        q.companies.some(c => c.toLowerCase().includes(kw))
      )
    }

    // Sort
    if (sortMode === 'confidence') {
      result = [...result].sort((a, b) => b.confidence - a.confidence)
    } else {
      result = [...result].sort((a, b) => b.source_experiences.length - a.source_experiences.length)
    }

    return result
  }, [data, activeCategory, activeDifficulty, search, sortMode])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-8 bg-surface-light/30 rounded-xl animate-pulse w-48" />
        <div className="flex gap-3 flex-wrap">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass rounded-xl p-4 flex-1 min-w-[140px] animate-pulse">
              <div className="h-6 bg-surface-light/40 rounded w-12 mb-2" />
              <div className="h-3 bg-surface-light/30 rounded w-16" />
            </div>
          ))}
        </div>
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
        <h2 className="text-2xl font-bold gradient-text">知识库</h2>
        <p className="text-text-muted text-sm mt-1">
          从 198 篇真实面经中提炼的结构化知识
        </p>
      </div>

      {/* Stats */}
      <div className="flex gap-3 flex-wrap">
        <StatCard label="总题数" value={stats.total} icon="📚" />
        <StatCard label="有答案" value={stats.withAnswer} icon="✅" />
        <StatCard label="覆盖公司" value={stats.companiesCount} icon="🏢" />
        <StatCard label="MVP 覆盖" value={stats.mvpCount} icon="🎯" />
      </div>

      {/* Filter area */}
      <div className="glass rounded-xl p-5 space-y-4">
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
            placeholder="搜索题目、答案、公司..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-surface/50 border border-border/50 text-text placeholder-text-muted text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
          />
        </div>

        {/* Category tabs */}
        <div>
          <p className="text-xs text-text-muted mb-2">分类</p>
          <div className="flex flex-wrap gap-2">
            {categories.map(cat => {
              const count = cat === '全部' ? data.length : data.filter(q => q.category === cat).length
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
        </div>

        {/* Difficulty tabs */}
        <div>
          <p className="text-xs text-text-muted mb-2">难度</p>
          <div className="flex flex-wrap gap-2">
            {difficulties.map(d => (
              <button
                key={d}
                onClick={() => setActiveDifficulty(d)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all border ${
                  activeDifficulty === d
                    ? 'bg-primary/25 text-primary-light border-primary/40'
                    : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Sort */}
        <div className="flex items-center gap-3">
          <p className="text-xs text-text-muted">排序</p>
          <button
            onClick={() => setSortMode('confidence')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              sortMode === 'confidence'
                ? 'bg-primary/25 text-primary-light border-primary/40'
                : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
            }`}
          >
            按置信度
          </button>
          <button
            onClick={() => setSortMode('popularity')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              sortMode === 'popularity'
                ? 'bg-primary/25 text-primary-light border-primary/40'
                : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
            }`}
          >
            按热度
          </button>
        </div>
      </div>

      {/* Results count */}
      <p className="text-sm text-text-muted">
        显示 <span className="text-primary-light font-semibold">{filtered.length}</span> 道题目
      </p>

      {/* Questions */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center">
            <p className="text-text-muted text-sm">没有找到匹配的题目</p>
          </div>
        ) : (
          filtered.map(q => <KnowledgeCard key={q.question_id} q={q} />)
        )}
      </div>
    </div>
  )
}
