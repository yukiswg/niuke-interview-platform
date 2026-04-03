import { useState, useMemo, useCallback, useEffect } from 'react'
import { useExperiences, useQuestions } from '../hooks/useData'
import type { Experience } from '../types'

// ─── Constants ────────────────────────────────────────────────────────────────

const BIG_COMPANIES = new Set([
  '腾讯', '百度', '阿里', '阿里巴巴', '字节跳动', '华为',
  '美团', '京东', '小红书', '快手', '网易',
])

type TabKey = 'overview' | 'questions' | 'experiences' | 'checklist'

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'overview', label: '面试概览', icon: '📊' },
  { key: 'questions', label: '高频题目', icon: '🔥' },
  { key: 'experiences', label: '面经原文', icon: '📄' },
  { key: 'checklist', label: '备战清单', icon: '✅' },
]

const RESULT_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  通过: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: '通过' },
  offer: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Offer' },
  Offer: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Offer' },
  未通过: { bg: 'bg-red-500/20', text: 'text-red-400', label: '未通过' },
  拒绝: { bg: 'bg-red-500/20', text: 'text-red-400', label: '未通过' },
  pending: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '等待中' },
  等待中: { bg: 'bg-amber-500/20', text: 'text-amber-400', label: '等待中' },
}

const DIFFICULTY_MAP: Record<string, string> = {
  easy: '简单', 简单: '简单',
  medium: '中等', 中等: '中等',
  hard: '困难', 困难: '困难',
}

const PASSED_RESULTS = new Set(['通过', 'offer', 'Offer'])

function getResultStyle(r: string) {
  return RESULT_STYLE[r] ?? { bg: 'bg-surface/40', text: 'text-text-muted', label: r }
}

// ─── localStorage helpers for checklist ──────────────────────────────────────

type MasteryStatus = 'mastered' | 'review' | null

function getChecklistKey(company: string) {
  return `companyMap_checklist_${company}`
}

function loadChecklist(company: string): Record<string, MasteryStatus> {
  try {
    const raw = localStorage.getItem(getChecklistKey(company))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveChecklist(company: string, data: Record<string, MasteryStatus>) {
  localStorage.setItem(getChecklistKey(company), JSON.stringify(data))
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="glass rounded-xl p-4 animate-pulse">
          <div className="h-5 bg-surface-light/40 rounded w-3/4 mb-2" />
          <div className="h-3 bg-surface-light/30 rounded w-1/2" />
        </div>
      ))}
    </div>
  )
}

// ─── Company Selector ────────────────────────────────────────────────────────

interface CompanyInfo {
  name: string
  experienceCount: number
  questionCount: number
  isBig: boolean
}

function CompanySelector({
  companies,
  selected,
  onSelect,
}: {
  companies: CompanyInfo[]
  selected: string
  onSelect: (name: string) => void
}) {
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    if (!search.trim()) return companies
    const q = search.trim().toLowerCase()
    return companies.filter(c => c.name.toLowerCase().includes(q))
  }, [companies, search])

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder="搜索公司名..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-surface/60 border border-border/50 rounded-xl pl-10 pr-4 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary/50 transition-colors"
        />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filtered.map((c, i) => (
          <button
            key={c.name}
            onClick={() => onSelect(c.name === selected ? '' : c.name)}
            className={`glass rounded-xl p-4 text-left transition-all duration-200 animate-in hover:scale-[1.02] ${
              c.name === selected
                ? 'border-primary/50 bg-primary/10 shadow-lg shadow-primary/10'
                : 'hover:border-primary/30'
            } ${c.isBig ? 'glow' : ''}`}
            style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`text-sm font-semibold ${c.isBig ? 'text-primary-light' : 'text-text'}`}>
                {c.name}
              </span>
              {c.isBig && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/20 text-primary-light">
                  大厂
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-text-muted">
              <span>{c.experienceCount} 面经</span>
              <span>{c.questionCount} 题</span>
            </div>
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="glass rounded-xl p-8 text-center">
          <p className="text-text-muted text-sm">没有找到匹配的公司</p>
        </div>
      )}
    </div>
  )
}

// ─── Tab 1: Overview ─────────────────────────────────────────────────────────

function OverviewTab({ experiences }: { experiences: Experience[] }) {
  const stats = useMemo(() => {
    const total = experiences.length
    const passed = experiences.filter(e => PASSED_RESULTS.has(e.result)).length
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0

    const scores = experiences.map(e => e.difficultyScore).filter((s): s is number => s !== null)
    const avgDifficulty = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '--'

    // Round distribution
    const roundDist: Record<number, number> = {}
    experiences.forEach(e => {
      if (e.rounds) roundDist[e.rounds] = (roundDist[e.rounds] || 0) + 1
    })

    // Latest interview
    const dates = experiences.map(e => e.interviewDate).filter(Boolean).sort()
    const latestDate = dates.length > 0 ? dates[dates.length - 1] : '--'

    // Positions
    const posSet = new Set<string>()
    experiences.forEach(e => { if (e.position) posSet.add(e.position) })

    return { total, passRate, avgDifficulty, roundDist, latestDate, positions: [...posSet].sort() }
  }, [experiences])

  const maxRoundCount = Math.max(...Object.values(stats.roundDist), 1)

  return (
    <div className="space-y-6 animate-in">
      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: '📋', value: String(stats.total), label: '面经总数' },
          { icon: '🎯', value: `${stats.passRate}%`, label: '通过率' },
          { icon: '📈', value: String(stats.avgDifficulty), label: '平均难度' },
          { icon: '🕐', value: stats.latestDate, label: '最近面试' },
        ].map((s, i) => (
          <div
            key={s.label}
            className="glass rounded-2xl p-5 glow animate-in"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <span className="text-2xl">{s.icon}</span>
            <div className="mt-2 text-2xl font-extrabold tracking-tight text-text">{s.value}</div>
            <p className="text-xs text-text-muted mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Round distribution */}
      <div className="glass rounded-2xl p-6 animate-in" style={{ animationDelay: '200ms' }}>
        <h3 className="text-sm font-semibold text-text mb-4">面试轮次分布</h3>
        <div className="space-y-3">
          {Object.entries(stats.roundDist)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([round, count]) => (
              <div key={round} className="flex items-center gap-3">
                <span className="text-xs text-text-muted w-16 shrink-0">{round} 轮</span>
                <div className="flex-1 h-6 bg-surface/40 rounded-lg overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary/60 to-primary-light/60 rounded-lg transition-all duration-500"
                    style={{ width: `${(count / maxRoundCount) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-text-muted w-8 text-right">{count}</span>
              </div>
            ))}
        </div>
      </div>

      {/* Positions */}
      <div className="glass rounded-2xl p-6 animate-in" style={{ animationDelay: '300ms' }}>
        <h3 className="text-sm font-semibold text-text mb-3">涉及职位</h3>
        <div className="flex flex-wrap gap-2">
          {stats.positions.map(p => (
            <span key={p} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/15 text-primary-light">
              {p}
            </span>
          ))}
          {stats.positions.length === 0 && (
            <span className="text-xs text-text-muted">暂无职位信息</span>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Tab 2: High-frequency Questions ─────────────────────────────────────────

interface AggregatedQuestion {
  question: string
  type: string
  count: number
}

function QuestionsTab({ experiences }: { experiences: Experience[] }) {
  const grouped = useMemo(() => {
    // Aggregate questions
    const freq = new Map<string, AggregatedQuestion>()
    experiences.forEach(exp => {
      exp.questions.forEach(q => {
        const key = q.question.trim()
        if (!key) return
        const existing = freq.get(key)
        if (existing) {
          existing.count += 1
        } else {
          freq.set(key, { question: key, type: q.question_type || '未分类', count: 1 })
        }
      })
    })

    // Group by type
    const byType = new Map<string, AggregatedQuestion[]>()
    for (const item of freq.values()) {
      const list = byType.get(item.type) || []
      list.push(item)
      byType.set(item.type, list)
    }

    // Sort each group by frequency desc
    for (const list of byType.values()) {
      list.sort((a, b) => b.count - a.count)
    }

    // Sort types by total question count desc
    return [...byType.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [experiences])

  const [expandedType, setExpandedType] = useState<string | null>(null)

  return (
    <div className="space-y-4 animate-in">
      {grouped.length === 0 && (
        <div className="glass rounded-xl p-8 text-center">
          <p className="text-text-muted text-sm">暂无面试题目数据</p>
        </div>
      )}
      {grouped.map(([type, questions], gi) => {
        const isExpanded = expandedType === type || expandedType === null
        const displayQuestions = isExpanded ? questions : questions.slice(0, 5)

        return (
          <div
            key={type}
            className="glass rounded-2xl overflow-hidden animate-in"
            style={{ animationDelay: `${gi * 60}ms` }}
          >
            <button
              onClick={() => setExpandedType(expandedType === type ? null : type)}
              className="w-full flex items-center justify-between p-5 text-left hover:bg-surface/20 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary/20 text-primary-light">
                  {type}
                </span>
                <span className="text-xs text-text-muted">{questions.length} 道题</span>
              </div>
              <svg
                className={`w-4 h-4 text-text-muted transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isExpanded && (
              <div className="border-t border-border/30 px-5 pb-5">
                <ul className="divide-y divide-border/20">
                  {displayQuestions.map((q, i) => (
                    <li key={i} className="flex items-start gap-3 py-3">
                      <span className="shrink-0 mt-0.5 text-xs font-mono text-text-muted w-6 text-right">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="flex-1 text-sm text-text/85 leading-relaxed">{q.question}</span>
                      <span className="shrink-0 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-500/15 text-amber-400">
                        {q.count}次
                      </span>
                    </li>
                  ))}
                </ul>
                {!isExpanded && questions.length > 5 && (
                  <button
                    onClick={() => setExpandedType(type)}
                    className="mt-2 text-xs text-primary-light hover:text-primary transition-colors"
                  >
                    查看全部 {questions.length} 题
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Tab 3: Experience Detail ────────────────────────────────────────────────

function ExperienceDetailCard({ exp }: { exp: Experience }) {
  const [open, setOpen] = useState(false)
  const result = exp.result ? getResultStyle(exp.result) : null
  const showEngagement = exp.views > 0 || exp.likes > 0

  return (
    <div className="glass rounded-xl overflow-hidden hover:border-primary/30 transition-all duration-200 animate-in">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-text leading-snug">{exp.title}</h3>

        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span>{exp.position}</span>
          {exp.interviewDate && (
            <>
              <span className="text-border">|</span>
              <span>{exp.interviewDate}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {result && (
            <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${result.bg} ${result.text}`}>
              {result.label}
            </span>
          )}
          {exp.rounds > 0 && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light">
              {exp.rounds} 轮
            </span>
          )}
          {exp.difficulty && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-surface/50 text-text-muted">
              {DIFFICULTY_MAP[exp.difficulty] ?? exp.difficulty}
            </span>
          )}
        </div>

        {showEngagement && (
          <div className="flex items-center gap-4 text-xs text-text-muted">
            {exp.views > 0 && (
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                {exp.views}
              </span>
            )}
            {exp.likes > 0 && (
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                {exp.likes}
              </span>
            )}
          </div>
        )}

        {/* Expand indicator */}
        <div className="flex items-center gap-1 text-xs text-primary-light">
          <svg
            className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
          <span>{open ? '收起' : '展开详情'}</span>
        </div>
      </button>

      {open && (
        <div className="border-t border-border/50 p-5 space-y-4 animate-in">
          {/* Full content */}
          {exp.content && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">面经原文</h4>
              <div className="text-sm text-text/85 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto pr-2">
                {exp.content}
              </div>
            </div>
          )}

          {/* Questions list */}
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
                    <span className="flex-1">
                      {q.question}
                      {q.question_type && q.question_type !== '未分类' && (
                        <span className="ml-2 text-xs text-text-muted bg-surface/50 px-1.5 py-0.5 rounded">
                          {q.question_type}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Summary */}
          {exp.summary && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">摘要</h4>
              <p className="text-sm text-text/85 leading-relaxed">{exp.summary}</p>
            </div>
          )}

          {/* External link */}
          {exp.url && (
            <a
              href={exp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-light hover:text-primary transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              查看原文
            </a>
          )}
        </div>
      )}
    </div>
  )
}

function ExperiencesTab({ experiences }: { experiences: Experience[] }) {
  const sorted = useMemo(
    () => [...experiences].sort((a, b) => b.views - a.views),
    [experiences]
  )

  return (
    <div className="space-y-4 animate-in">
      <p className="text-xs text-text-muted">
        共 <span className="text-primary-light font-semibold">{sorted.length}</span> 篇面经，点击展开查看完整内容
      </p>
      {sorted.length === 0 && (
        <div className="glass rounded-xl p-8 text-center">
          <p className="text-text-muted text-sm">暂无面经数据</p>
        </div>
      )}
      {sorted.map(exp => (
        <ExperienceDetailCard key={exp.id} exp={exp} />
      ))}
    </div>
  )
}

// ─── Tab 4: Checklist ────────────────────────────────────────────────────────

function ChecklistTab({ experiences, company }: { experiences: Experience[]; company: string }) {
  const [mastery, setMastery] = useState<Record<string, MasteryStatus>>(() => loadChecklist(company))

  // Reload when company changes
  useEffect(() => {
    setMastery(loadChecklist(company))
  }, [company])

  const byTag = useMemo(() => {
    // Collect all questions with their tags
    const tagMap = new Map<string, Set<string>>()

    experiences.forEach(exp => {
      // Use experience-level tags
      const expTags = exp.tags.length > 0 ? exp.tags : ['其他']

      exp.questions.forEach(q => {
        if (!q.question.trim()) return
        // Also use question_type as a grouping hint
        const tags = q.question_type && q.question_type !== '未分类'
          ? [q.question_type, ...expTags]
          : expTags

        tags.forEach(tag => {
          const set = tagMap.get(tag) || new Set()
          set.add(q.question.trim())
          tagMap.set(tag, set)
        })
      })
    })

    return [...tagMap.entries()]
      .map(([tag, qSet]) => ({ tag, questions: [...qSet] }))
      .sort((a, b) => b.questions.length - a.questions.length)
  }, [experiences])

  const toggleMastery = useCallback((question: string) => {
    setMastery(prev => {
      const current = prev[question]
      let next: MasteryStatus
      if (!current) next = 'mastered'
      else if (current === 'mastered') next = 'review'
      else next = null

      const updated = { ...prev }
      if (next === null) {
        delete updated[question]
      } else {
        updated[question] = next
      }
      saveChecklist(company, updated)
      return updated
    })
  }, [company])

  // Progress stats
  const totalItems = useMemo(() => {
    const all = new Set<string>()
    byTag.forEach(g => g.questions.forEach(q => all.add(q)))
    return all.size
  }, [byTag])

  const masteredCount = Object.values(mastery).filter(v => v === 'mastered').length
  const reviewCount = Object.values(mastery).filter(v => v === 'review').length

  return (
    <div className="space-y-6 animate-in">
      {/* Progress bar */}
      <div className="glass rounded-2xl p-5 glow animate-in">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-text">备战进度</h3>
          <span className="text-xs text-text-muted">
            {masteredCount}/{totalItems} 已掌握
          </span>
        </div>
        <div className="h-3 bg-surface/40 rounded-full overflow-hidden">
          <div className="h-full flex">
            <div
              className="bg-emerald-500/70 transition-all duration-500"
              style={{ width: totalItems > 0 ? `${(masteredCount / totalItems) * 100}%` : '0%' }}
            />
            <div
              className="bg-amber-500/70 transition-all duration-500"
              style={{ width: totalItems > 0 ? `${(reviewCount / totalItems) * 100}%` : '0%' }}
            />
          </div>
        </div>
        <div className="flex items-center gap-4 mt-2 text-xs text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
            已掌握 {masteredCount}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
            待复习 {reviewCount}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-surface/60" />
            未标记 {totalItems - masteredCount - reviewCount}
          </span>
        </div>
      </div>

      {/* By tag */}
      {byTag.map((group, gi) => (
        <div
          key={group.tag}
          className="glass rounded-2xl overflow-hidden animate-in"
          style={{ animationDelay: `${gi * 50}ms` }}
        >
          <div className="flex items-center justify-between p-5 border-b border-border/30">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary/20 text-primary-light">
                {group.tag}
              </span>
              <span className="text-xs text-text-muted">{group.questions.length} 知识点</span>
            </div>
          </div>
          <ul className="divide-y divide-border/20">
            {group.questions.map((q, i) => {
              const status = mastery[q] || null
              return (
                <li key={i} className="flex items-center gap-3 px-5 py-3 hover:bg-surface/20 transition-colors">
                  <button
                    onClick={() => toggleMastery(q)}
                    className={`shrink-0 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all duration-200 ${
                      status === 'mastered'
                        ? 'bg-emerald-500/25 border-emerald-500/60 text-emerald-400'
                        : status === 'review'
                          ? 'bg-amber-500/25 border-amber-500/60 text-amber-400'
                          : 'border-border/50 text-transparent hover:border-text-muted/50'
                    }`}
                    title={
                      status === 'mastered' ? '已掌握 (点击切换为待复习)'
                        : status === 'review' ? '待复习 (点击取消标记)'
                          : '未标记 (点击标记为已掌握)'
                    }
                  >
                    {status === 'mastered' && (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    {status === 'review' && (
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="4" />
                      </svg>
                    )}
                  </button>
                  <span className={`flex-1 text-sm leading-relaxed ${
                    status === 'mastered' ? 'text-text-muted line-through' : 'text-text/85'
                  }`}>
                    {q}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {byTag.length === 0 && (
        <div className="glass rounded-xl p-8 text-center">
          <p className="text-text-muted text-sm">暂无知识点数据</p>
        </div>
      )}
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function CompanyMap({ initialCompany, onCompanyChanged }: { initialCompany?: string; onCompanyChanged?: (company: string) => void }) {
  const { data: experiences, loading: expLoading, error: expError, retry: retryExp } = useExperiences()
  const { data: questions, loading: qLoading, error: qError, retry: retryQ } = useQuestions()

  const loading = expLoading || qLoading
  const error = expError || qError
  const retry = () => { retryExp(); retryQ() }

  const [selectedCompany, setSelectedCompanyState] = useState(initialCompany || '')

  // Sync when initialCompany changes from parent
  useEffect(() => {
    if (initialCompany) {
      setSelectedCompanyState(initialCompany)
    }
  }, [initialCompany])

  const setSelectedCompany = useCallback((company: string) => {
    setSelectedCompanyState(company)
    onCompanyChanged?.(company)
  }, [onCompanyChanged])
  const [activeTab, setActiveTab] = useState<TabKey>('overview')

  // Build company list
  const companies = useMemo(() => {
    const map = new Map<string, CompanyInfo>()

    experiences.forEach(e => {
      if (!e.company) return
      const info = map.get(e.company) || {
        name: e.company,
        experienceCount: 0,
        questionCount: 0,
        isBig: BIG_COMPANIES.has(e.company),
      }
      info.experienceCount += 1
      info.questionCount += e.questions.length
      map.set(e.company, info)
    })

    // Also count from questions data
    questions.forEach(q => {
      if (!q.company) return
      const info = map.get(q.company) || {
        name: q.company,
        experienceCount: 0,
        questionCount: 0,
        isBig: BIG_COMPANIES.has(q.company),
      }
      // Only add to question count if not already counted via experiences
      if (!map.has(q.company)) {
        map.set(q.company, info)
      }
    })

    return [...map.values()].sort((a, b) => {
      // Big companies first, then by experience count
      if (a.isBig !== b.isBig) return a.isBig ? -1 : 1
      return b.experienceCount - a.experienceCount
    })
  }, [experiences, questions])

  // Filtered experiences for selected company
  const companyExperiences = useMemo(
    () => selectedCompany ? experiences.filter(e => e.company === selectedCompany) : [],
    [experiences, selectedCompany]
  )

  const handleSelectCompany = useCallback((name: string) => {
    setSelectedCompany(name)
    setActiveTab('overview')
  }, [])

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="h-8 bg-surface-light/30 rounded-xl animate-pulse w-48" />
        <SkeletonGrid />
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
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">公司面试地图</h2>
        <p className="text-text-muted text-sm mt-1">
          覆盖 {companies.length} 家公司，深度拆解每一场面试
        </p>
      </div>

      {/* Company selector */}
      <CompanySelector
        companies={companies}
        selected={selectedCompany}
        onSelect={handleSelectCompany}
      />

      {/* Selected company detail */}
      {selectedCompany && (
        <div className="space-y-4 animate-in">
          {/* Company header */}
          <div className="glass rounded-2xl p-6 glow">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-text">{selectedCompany}</h3>
                {BIG_COMPANIES.has(selectedCompany) && (
                  <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-primary/20 text-primary-light">
                    大厂
                  </span>
                )}
              </div>
              <button
                onClick={() => setSelectedCompany('')}
                className="text-xs text-text-muted hover:text-text transition-colors flex items-center gap-1"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                取消选择
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex rounded-xl overflow-hidden border border-border/50">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === tab.key
                    ? 'bg-primary/25 text-primary-light'
                    : 'bg-surface/30 text-text-muted hover:text-text hover:bg-surface/50'
                }`}
              >
                <span>{tab.icon}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab content */}
          {activeTab === 'overview' && <OverviewTab experiences={companyExperiences} />}
          {activeTab === 'questions' && <QuestionsTab experiences={companyExperiences} />}
          {activeTab === 'experiences' && <ExperiencesTab experiences={companyExperiences} />}
          {activeTab === 'checklist' && <ChecklistTab experiences={companyExperiences} company={selectedCompany} />}
        </div>
      )}
    </div>
  )
}
