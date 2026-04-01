import { useState, useMemo } from 'react'
import { useExperiences } from '../hooks/useData'
import type { Experience } from '../types'

type SortKey = 'views' | 'likes' | 'date'

const RESULT_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  通过: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: '通过' },
  offer: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Offer' },
  Offer: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Offer' },
  未通过: { bg: 'bg-red-500/20', text: 'text-red-400', label: '未通过' },
  拒绝: { bg: 'bg-red-500/20', text: 'text-red-400', label: '未通过' },
  pending: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '等待中' },
  等待中: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '等待中' },
}

function getResultStyle(r: string) {
  return RESULT_STYLE[r] ?? { bg: 'bg-surface/40', text: 'text-text-muted', label: r }
}

const DIFFICULTY_MAP: Record<string, string> = {
  easy: '简单',
  简单: '简单',
  medium: '中等',
  中等: '中等',
  hard: '困难',
  困难: '困难',
}

function SkeletonCard() {
  return (
    <div className="glass rounded-xl p-5 animate-pulse">
      <div className="h-5 bg-surface-light/40 rounded w-3/4 mb-3" />
      <div className="h-4 bg-surface-light/30 rounded w-1/2 mb-2" />
      <div className="flex gap-2">
        <div className="h-5 bg-surface-light/20 rounded w-14" />
        <div className="h-5 bg-surface-light/20 rounded w-14" />
      </div>
    </div>
  )
}

function ExperienceCard({ exp }: { exp: Experience }) {
  const [open, setOpen] = useState(false)
  const result = getResultStyle(exp.result)

  return (
    <div className="glass rounded-xl overflow-hidden hover:border-primary/30 transition-all duration-200 animate-in break-inside-avoid mb-4">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left p-5 space-y-3"
      >
        {/* Title */}
        <h3 className="text-sm font-semibold text-text leading-snug">{exp.title}</h3>

        {/* Company & Position */}
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="font-medium text-text/80">{exp.company}</span>
          <span className="text-border">|</span>
          <span>{exp.position}</span>
        </div>

        {/* Tags row */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Result */}
          <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${result.bg} ${result.text}`}>
            {result.label}
          </span>

          {/* Rounds */}
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light">
            {exp.rounds} 轮
          </span>

          {/* Difficulty */}
          {exp.difficulty && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-surface/50 text-text-muted">
              {DIFFICULTY_MAP[exp.difficulty] ?? exp.difficulty}
            </span>
          )}
        </div>

        {/* Engagement */}
        <div className="flex items-center gap-4 text-xs text-text-muted">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {exp.views}
          </span>
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            {exp.likes}
          </span>
          {exp.date && (
            <span>{exp.date}</span>
          )}
        </div>
      </button>

      {/* Expanded content */}
      {open && (
        <div className="border-t border-border/50 p-5 space-y-4 animate-in">
          {/* Summary */}
          {exp.summary && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">摘要</h4>
              <p className="text-sm text-text/85 leading-relaxed">{exp.summary}</p>
            </div>
          )}

          {/* Questions */}
          {exp.questions.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">
                面试问题 ({exp.questions.length})
              </h4>
              <ul className="space-y-2">
                {exp.questions.map((q, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-text/80">
                    <span className="text-primary-light font-mono text-xs mt-0.5 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function ExperienceWall() {
  const { data, loading } = useExperiences()

  const [selectedCompany, setSelectedCompany] = useState<string>('')
  const [selectedResult, setSelectedResult] = useState<string>('')
  const [sortBy, setSortBy] = useState<SortKey>('views')

  // Derive options
  const companies = useMemo(() => [...new Set(data.map(e => e.company))].filter(Boolean).sort(), [data])
  const results = useMemo(() => [...new Set(data.map(e => e.result))].filter(Boolean), [data])

  // Filter & sort
  const processed = useMemo(() => {
    let list = data

    if (selectedCompany) {
      list = list.filter(e => e.company === selectedCompany)
    }
    if (selectedResult) {
      list = list.filter(e => e.result === selectedResult)
    }

    const sorted = [...list]
    if (sortBy === 'views') sorted.sort((a, b) => b.views - a.views)
    else if (sortBy === 'likes') sorted.sort((a, b) => b.likes - a.likes)
    else if (sortBy === 'date') sorted.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

    return sorted
  }, [data, selectedCompany, selectedResult, sortBy])

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="h-8 bg-surface-light/30 rounded-xl animate-pulse w-40" />
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">面经墙</h2>
        <p className="text-text-muted text-sm mt-1">198 篇真实面试经历，助你知己知彼</p>
      </div>

      {/* Filters & Sort */}
      <div className="glass rounded-xl p-5 flex flex-wrap items-center gap-4">
        {/* Company filter */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted whitespace-nowrap">公司</label>
          <select
            value={selectedCompany}
            onChange={e => setSelectedCompany(e.target.value)}
            className="bg-surface/60 border border-border/50 rounded-lg px-3 py-2 text-sm text-text focus:outline-none focus:border-primary/50 min-w-[140px]"
          >
            <option value="">全部</option>
            {companies.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Result filter */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted whitespace-nowrap">结果</label>
          <select
            value={selectedResult}
            onChange={e => setSelectedResult(e.target.value)}
            className="bg-surface/60 border border-border/50 rounded-lg px-3 py-2 text-sm text-text focus:outline-none focus:border-primary/50 min-w-[120px]"
          >
            <option value="">全部</option>
            {results.map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2 ml-auto">
          <label className="text-xs text-text-muted whitespace-nowrap">排序</label>
          <div className="flex rounded-lg overflow-hidden border border-border/50">
            {([
              { key: 'views' as SortKey, label: '浏览' },
              { key: 'likes' as SortKey, label: '点赞' },
              { key: 'date' as SortKey, label: '日期' },
            ]).map(opt => (
              <button
                key={opt.key}
                onClick={() => setSortBy(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium transition-all ${
                  sortBy === opt.key
                    ? 'bg-primary/25 text-primary-light'
                    : 'bg-surface/40 text-text-muted hover:text-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-text-muted">
          共 <span className="text-primary-light font-semibold">{processed.length}</span> 篇面经
          {processed.length !== data.length && (
            <span className="ml-1">(筛选自 {data.length} 篇)</span>
          )}
        </p>
        {(selectedCompany || selectedResult) && (
          <button
            onClick={() => {
              setSelectedCompany('')
              setSelectedResult('')
            }}
            className="text-xs text-primary-light hover:text-primary transition-colors"
          >
            清除筛选
          </button>
        )}
      </div>

      {/* Card grid - masonry via CSS columns */}
      {processed.length === 0 ? (
        <div className="glass rounded-xl p-12 text-center">
          <p className="text-text-muted text-sm">没有找到匹配的面经</p>
        </div>
      ) : (
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
          {processed.map(exp => (
            <ExperienceCard key={exp.id} exp={exp} />
          ))}
        </div>
      )}
    </div>
  )
}
