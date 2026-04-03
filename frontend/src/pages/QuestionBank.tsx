import { useState, useMemo } from 'react'
import { useQuestions, usePremium, useExperiences } from '../hooks/useData'
import type { Question, PremiumQuestion, Experience } from '../types'

const TAG_OPTIONS = ['Agent', 'LLM', 'RAG', '推荐系统', 'Fine-tuning', 'RLHF', '多模态'] as const
const TYPE_OPTIONS = ['八股文', '系统设计', '编程题', '行为面试', '项目深挖'] as const
const BIG_COMPANIES = ['腾讯', '百度', '阿里', '快手', '小红书', '美团', '字节跳动', '华为', '京东', '网易', '滴滴', 'B站']

const TAG_CLASS_MAP: Record<string, string> = {
  Agent: 'tag-agent',
  LLM: 'tag-llm',
  RAG: 'tag-rag',
  '推荐系统': 'tag-rec',
  'Fine-tuning': 'tag-finetune',
  RLHF: 'tag-rlhf',
  '多模态': 'tag-llm',
}

const PAGE_SIZE = 20

function SkeletonRow() {
  return (
    <div className="glass rounded-xl p-5 animate-pulse">
      <div className="h-4 bg-surface-light/40 rounded w-3/4 mb-3" />
      <div className="flex gap-2">
        <div className="h-5 bg-surface-light/30 rounded w-16" />
        <div className="h-5 bg-surface-light/30 rounded w-12" />
        <div className="h-5 bg-surface-light/30 rounded w-14" />
      </div>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick,
  className = '',
}: {
  label: string
  active: boolean
  onClick: () => void
  className?: string
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 border ${
        active
          ? 'bg-primary/25 text-primary-light border-primary/40'
          : 'bg-surface/40 text-text-muted border-border/50 hover:bg-surface/70 hover:text-text'
      } ${className}`}
    >
      {label}
    </button>
  )
}

// ─── Keyword extraction for fuzzy matching ─────────────────────────────────

const STOP_WORDS = new Set(['什么是', '什么', '如何', '请解释', '请', '解释', '介绍', '说说', '谈谈', '描述', '简述', '怎么', '为什么', '哪些', '的', '了', '和', '与', '在', '是', '有', '你', '吗', '呢', '吧', '啊', '一下', '一般', '能', '会', '可以'])

function extractKeywords(text: string): string[] {
  // Remove stop words and split into meaningful terms
  let cleaned = text
  for (const sw of STOP_WORDS) {
    cleaned = cleaned.replace(new RegExp(sw, 'g'), ' ')
  }
  return cleaned.split(/[\s,，.。?？!！、;；:：(（)）\[\]【】{}]+/)
    .map(s => s.trim())
    .filter(s => s.length >= 2)
}

function findMatchingPremium(question: string, premiumList: PremiumQuestion[]): PremiumQuestion | null {
  const keywords = extractKeywords(question)
  if (keywords.length === 0) return null

  let bestMatch: PremiumQuestion | null = null
  let bestScore = 0

  for (const p of premiumList) {
    let score = 0
    const searchText = `${p.question} ${p.keyPoints.join(' ')} ${p.relatedTopics.join(' ')}`.toLowerCase()
    for (const kw of keywords) {
      if (searchText.includes(kw.toLowerCase())) {
        score += 1
      }
    }
    if (score > bestScore && score >= 2) {
      bestScore = score
      bestMatch = p
    }
  }

  return bestMatch
}

function findRelatedExperiences(q: Question, experiences: Experience[]): Experience[] {
  // Match by source field in experiences or by company
  const results: Experience[] = []
  const sourceNorm = q.source?.toLowerCase().trim() || ''

  for (const exp of experiences) {
    // Match source against experience title
    if (sourceNorm && exp.title.toLowerCase().includes(sourceNorm)) {
      results.push(exp)
      continue
    }
    // Match company
    if (q.company && exp.company && exp.company === q.company) {
      results.push(exp)
    }
  }

  // Limit to 3 most relevant
  return results.slice(0, 3)
}

function QuestionCard({
  q,
  premiumList,
  experiences,
}: {
  q: Question
  premiumList: PremiumQuestion[]
  experiences: Experience[]
}) {
  const [expanded, setExpanded] = useState(false)

  const matchedPremium = useMemo(
    () => expanded ? findMatchingPremium(q.question, premiumList) : null,
    [expanded, q.question, premiumList]
  )

  const relatedExps = useMemo(
    () => expanded ? findRelatedExperiences(q, experiences) : [],
    [expanded, q, experiences]
  )

  return (
    <div className="glass rounded-xl overflow-hidden hover:border-primary/30 transition-all duration-200 animate-in">
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full text-left p-5"
      >
        <p className="text-sm text-text leading-relaxed mb-3">{q.question}</p>
        <div className="flex flex-wrap items-center gap-2">
          {/* Company tag */}
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              q.isBigCompany
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-surface/60 text-text-muted border border-border/40'
            }`}
          >
            {q.company}
          </span>

          {/* Type tag */}
          <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light border border-primary/20">
            {q.type}
          </span>

          {/* Tech tags */}
          {q.tags.map(tag => (
            <span
              key={tag}
              className={`px-2.5 py-1 rounded-md text-xs font-medium ${TAG_CLASS_MAP[tag] ?? 'bg-surface/60 text-text-muted'}`}
            >
              {tag}
            </span>
          ))}

          {/* Expand indicator */}
          <svg
            className={`w-4 h-4 ml-auto text-text-muted transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Expanded sections */}
      {expanded && (
        <div className="border-t border-border/50 p-5 space-y-5 animate-in">
          {/* Section A: Related premium answer */}
          {matchedPremium && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">
                相关精选题解
              </h4>
              <div className="bg-surface/30 rounded-lg p-4 border border-border/30">
                <p className="text-xs font-medium text-text/90 mb-1.5">{matchedPremium.question}</p>
                <p className="text-sm text-text/80 leading-relaxed">
                  {matchedPremium.detailedAnswer.slice(0, 200)}
                  {matchedPremium.detailedAnswer.length > 200 ? '...' : ''}
                </p>
                {matchedPremium.detailedAnswer.length > 200 && (
                  <p className="mt-2 text-xs text-primary-light">
                    查看完整答案 (切换到精选题解页面)
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Section B: Source background */}
          {relatedExps.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">
                出题背景
              </h4>
              <div className="space-y-3">
                {relatedExps.map(exp => (
                  <div key={exp.id} className="bg-surface/30 rounded-lg p-4 border border-border/30">
                    <p className="text-xs font-medium text-text/90 mb-2">{exp.title}</p>
                    {exp.questions.length > 0 && (
                      <ul className="space-y-1">
                        {exp.questions.slice(0, 8).map((eq, i) => (
                          <li key={i} className="text-xs text-text-muted flex items-start gap-1.5">
                            <span className="text-primary-light font-mono shrink-0">{String(i + 1).padStart(2, '0')}</span>
                            <span className={eq.question === q.question ? 'text-primary-light font-medium' : ''}>
                              {eq.question}
                            </span>
                          </li>
                        ))}
                        {exp.questions.length > 8 && (
                          <li className="text-xs text-text-muted">...及 {exp.questions.length - 8} 道更多题目</li>
                        )}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section C: Search answer */}
          <div>
            <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">
              搜索答案
            </h4>
            <div className="flex items-center gap-3">
              <a
                href={`https://juejin.cn/search?query=${encodeURIComponent(q.question.slice(0, 50))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 text-blue-400 border border-blue-500/25 hover:bg-blue-500/25 transition-colors"
                onClick={e => e.stopPropagation()}
              >
                在掘金搜索
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
              <a
                href={`https://www.zhihu.com/search?q=${encodeURIComponent(q.question.slice(0, 50))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 text-blue-400 border border-blue-500/25 hover:bg-blue-500/25 transition-colors"
                onClick={e => e.stopPropagation()}
              >
                在知乎搜索
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function QuestionBank() {
  const { data, loading, error, retry } = useQuestions()
  const { data: premiumList, loading: premiumLoading } = usePremium()
  const { data: experiences, loading: expLoading } = useExperiences()
  const allLoading = loading || premiumLoading || expLoading

  const [search, setSearch] = useState('')
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set())
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set())
  const [selectedCompany, setSelectedCompany] = useState<string>('')
  const [sortBy, setSortBy] = useState<'default' | 'company' | 'type'>('default')
  const [page, setPage] = useState(1)

  // Derive unique companies, big companies first
  const companyOptions = useMemo(() => {
    const all = [...new Set(data.map(q => q.company))].filter(Boolean)
    const big = all.filter(c => BIG_COMPANIES.some(bc => c.includes(bc))).sort()
    const rest = all.filter(c => !BIG_COMPANIES.some(bc => c.includes(bc))).sort()
    return [...big, ...rest]
  }, [data])

  // Filter & sort
  const filtered = useMemo(() => {
    let result = data

    if (search.trim()) {
      const kw = search.trim().toLowerCase()
      result = result.filter(q => q.question.toLowerCase().includes(kw))
    }
    if (selectedTags.size > 0) {
      result = result.filter(q => q.tags.some(t => selectedTags.has(t)))
    }
    if (selectedTypes.size > 0) {
      result = result.filter(q => selectedTypes.has(q.type))
    }
    if (selectedCompany) {
      result = result.filter(q => q.company === selectedCompany)
    }

    if (sortBy === 'company') {
      const bigSet = new Set(BIG_COMPANIES)
      result = [...result].sort((a, b) => {
        const aBig = bigSet.has(a.company) ? 0 : 1
        const bBig = bigSet.has(b.company) ? 0 : 1
        if (aBig !== bBig) return aBig - bBig
        return a.company.localeCompare(b.company)
      })
    } else if (sortBy === 'type') {
      result = [...result].sort((a, b) => a.type.localeCompare(b.type))
    }

    return result
  }, [data, search, selectedTags, selectedTypes, selectedCompany, sortBy])

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const toggleSet = (set: Set<string>, value: string, setter: React.Dispatch<React.SetStateAction<Set<string>>>) => {
    const next = new Set(set)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    setter(next)
    setPage(1)
  }

  if (allLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="h-10 bg-surface-light/30 rounded-xl animate-pulse w-full" />
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonRow key={i} />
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
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">题库</h2>
        <p className="text-text-muted text-sm mt-1">{data.length} 道真实面经题，来自各大公司真实面试</p>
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
          placeholder="搜索题目..."
          value={search}
          onChange={e => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="w-full pl-11 pr-4 py-3 rounded-xl bg-surface/50 border border-border/50 text-text placeholder-text-muted text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
        />
      </div>

      {/* Filters */}
      <div className="glass rounded-xl p-5 space-y-4">
        {/* Tags */}
        <div>
          <p className="text-xs text-text-muted mb-2 font-medium uppercase tracking-wide">技术方向</p>
          <div className="flex flex-wrap gap-2">
            {TAG_OPTIONS.map(tag => (
              <FilterChip
                key={tag}
                label={tag}
                active={selectedTags.has(tag)}
                onClick={() => toggleSet(selectedTags, tag, setSelectedTags)}
              />
            ))}
          </div>
        </div>

        {/* Types */}
        <div>
          <p className="text-xs text-text-muted mb-2 font-medium uppercase tracking-wide">题型</p>
          <div className="flex flex-wrap gap-2">
            {TYPE_OPTIONS.map(type => (
              <FilterChip
                key={type}
                label={type}
                active={selectedTypes.has(type)}
                onClick={() => toggleSet(selectedTypes, type, setSelectedTypes)}
              />
            ))}
          </div>
        </div>

        {/* Company */}
        <div>
          <p className="text-xs text-text-muted mb-2 font-medium uppercase tracking-wide">公司</p>
          <select
            value={selectedCompany}
            onChange={e => {
              setSelectedCompany(e.target.value)
              setPage(1)
            }}
            className="bg-surface/60 border border-border/50 rounded-lg px-3 py-2 text-sm text-text focus:outline-none focus:border-primary/50 min-w-[180px]"
          >
            <option value="">全部公司</option>
            {companyOptions.length > 0 && (
              <>
                <optgroup label="大厂">
                  {companyOptions
                    .filter(c => BIG_COMPANIES.some(bc => c.includes(bc)))
                    .map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="其他">
                  {companyOptions
                    .filter(c => !BIG_COMPANIES.some(bc => c.includes(bc)))
                    .map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                </optgroup>
              </>
            )}
          </select>
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2 ml-auto">
          <label className="text-xs text-text-muted whitespace-nowrap">排序</label>
          <div className="flex rounded-lg overflow-hidden border border-border/50">
            {([
              { key: 'default' as const, label: '默认' },
              { key: 'company' as const, label: '按公司' },
              { key: 'type' as const, label: '按题型' },
            ]).map(opt => (
              <button
                key={opt.key}
                onClick={() => { setSortBy(opt.key); setPage(1) }}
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

      {/* Stats bar */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-text-muted">
          共 <span className="text-primary-light font-semibold">{filtered.length}</span> 道题目
          {filtered.length !== data.length && (
            <span className="ml-1">
              (筛选自 {data.length} 题)
            </span>
          )}
        </p>
        {(selectedTags.size > 0 || selectedTypes.size > 0 || selectedCompany || search || sortBy !== 'default') && (
          <button
            onClick={() => {
              setSearch('')
              setSelectedTags(new Set())
              setSelectedTypes(new Set())
              setSelectedCompany('')
              setSortBy('default')
              setPage(1)
            }}
            className="text-xs text-primary-light hover:text-primary transition-colors"
          >
            清除筛选
          </button>
        )}
      </div>

      {/* Question list */}
      <div className="space-y-3">
        {paged.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center">
            <p className="text-text-muted text-sm">没有找到匹配的题目</p>
          </div>
        ) : (
          paged.map(q => <QuestionCard key={q.id} q={q} premiumList={premiumList} experiences={experiences} />)
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="px-3 py-2 rounded-lg text-sm bg-surface/50 border border-border/50 text-text-muted hover:text-text disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            上一页
          </button>

          {(() => {
            const pages: (number | string)[] = []
            const range = 2
            for (let i = 1; i <= totalPages; i++) {
              if (i === 1 || i === totalPages || (i >= safePage - range && i <= safePage + range)) {
                pages.push(i)
              } else if (pages[pages.length - 1] !== '...') {
                pages.push('...')
              }
            }
            return pages.map((p, idx) =>
              typeof p === 'string' ? (
                <span key={`dot-${idx}`} className="px-2 text-text-muted text-sm">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${
                    p === safePage
                      ? 'bg-primary/25 text-primary-light border border-primary/40'
                      : 'bg-surface/40 text-text-muted border border-border/40 hover:text-text hover:bg-surface/60'
                  }`}
                >
                  {p}
                </button>
              ),
            )
          })()}

          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="px-3 py-2 rounded-lg text-sm bg-surface/50 border border-border/50 text-text-muted hover:text-text disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            下一页
          </button>
        </div>
      )}
    </div>
  )
}
