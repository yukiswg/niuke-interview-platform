import { useState, useMemo } from 'react'
import { useExperiences } from '../hooks/useData'
import type { Experience } from '../types'

// ─── Company extraction from title ──────────────────────────────────────────

const KNOWN_COMPANIES = ['字节跳动', '字节', '阿里巴巴', '阿里', '腾讯云', '腾讯', '百度', '美团', '快手', '小红书', '京东', '华为', '网易游戏', '网易', '拼多多', '滴滴', '钉钉', '蚂蚁', '携程', '哔哩哔哩', 'bilibili', 'B站', '微软', '商汤', '旷视', 'OPPO', 'vivo', '荣耀', '大疆', '蔚来', '理想', '小鹏', '饿了么', '高德', '菜鸟', '闲鱼', '盒马', '飞猪', '优酷', '1688', '淘宝', '天猫', '支付宝', '微信', 'WeChat', '阿里云', '火山引擎', '抖音', 'TikTok', '猿辅导', '好未来', '作业帮', '得物', 'SHEIN', '米哈游', '莉莉丝', '完美世界', '三七互娱', '中兴', '联想', 'TP-LINK', '海康威视', '大华', '科大讯飞', '寒武纪', '地平线', '依图', '云从', '第四范式', '智谱', 'MiniMax', 'Moonshot', '零一万物', '百川', '深势科技', '面壁', '智源', '首钢']

function extractCompany(title: string): string {
  for (const c of KNOWN_COMPANIES) {
    if (title.includes(c)) return c
  }
  return ''
}

// ─── Content cleaning ───────────────────────────────────────────────────────

const TAIL_KEYWORDS = ['评论', '收藏', '分享', '点赞', '推荐', '暂无评论', '抢首评', '相关推荐', '真题解析']
const NOISE_LINE_RE = /^(点赞|评论|收藏|分享)\s*\d*$/

function cleanContent(content: string, title: string): string {
  const lines = content.split('\n')

  // 1. Trim header noise: remove lines until we find one matching the title or exhaust 8 lines
  let startIdx = 0
  const titleLower = title.toLowerCase().trim()
  if (titleLower) {
    let found = false
    for (let i = 0; i < Math.min(8, lines.length); i++) {
      const lineLower = lines[i].toLowerCase().trim()
      if (lineLower && (lineLower.includes(titleLower) || titleLower.includes(lineLower))) {
        startIdx = i
        found = true
        break
      }
    }
    if (!found) startIdx = Math.min(8, lines.length)
  }
  if (startIdx >= lines.length) startIdx = 0

  // 2. Trim tail noise: remove trailing lines containing tail keywords
  let endIdx = lines.length - 1
  while (endIdx > startIdx) {
    const line = lines[endIdx].trim()
    if (!line || TAIL_KEYWORDS.some(kw => line.includes(kw))) {
      endIdx--
    } else {
      break
    }
  }

  let result = lines.slice(startIdx, endIdx + 1)

  // 3. Remove noise lines in the middle
  result = result.filter(line => !NOISE_LINE_RE.test(line.trim()))

  // 4. Collapse excessive blank lines (3+ consecutive -> 2)
  const collapsed: string[] = []
  let blankCount = 0
  for (const line of result) {
    if (line.trim() === '') {
      blankCount++
      if (blankCount <= 2) collapsed.push(line)
    } else {
      blankCount = 0
      collapsed.push(line)
    }
  }

  return collapsed.join('\n')
}

// ─── Pagination ─────────────────────────────────────────────────────────────

const EXP_PAGE_SIZE = 15

type SortKey = 'views' | 'likes' | 'interviewDate' | 'questions'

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

const QUESTION_TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  '行为面试': { bg: 'bg-blue-500/20', text: 'text-blue-400' },
  '八股文': { bg: 'bg-purple-500/20', text: 'text-purple-400' },
  '编程题': { bg: 'bg-green-500/20', text: 'text-green-400' },
  '算法题': { bg: 'bg-green-500/20', text: 'text-green-400' },
  '系统设计': { bg: 'bg-orange-500/20', text: 'text-orange-400' },
  '项目经验': { bg: 'bg-cyan-500/20', text: 'text-cyan-400' },
  '技术基础': { bg: 'bg-indigo-500/20', text: 'text-indigo-400' },
  '场景题': { bg: 'bg-pink-500/20', text: 'text-pink-400' },
  '手撕代码': { bg: 'bg-emerald-500/20', text: 'text-emerald-400' },
  '智力题': { bg: 'bg-yellow-500/20', text: 'text-yellow-400' },
  'HR面': { bg: 'bg-rose-500/20', text: 'text-rose-400' },
}

function getQuestionTypeStyle(type: string) {
  return QUESTION_TYPE_COLORS[type] ?? { bg: 'bg-surface/50', text: 'text-text-muted' }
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

const CONTENT_PREVIEW_LENGTH = 300

function ExperienceCard({ exp }: { exp: Experience }) {
  const [open, setOpen] = useState(false)
  const [contentExpanded, setContentExpanded] = useState(false)
  const result = exp.result ? getResultStyle(exp.result) : null

  const cleaned = useMemo(
    () => exp.content ? cleanContent(exp.content, exp.title) : '',
    [exp.content, exp.title]
  )
  const contentTruncated = cleaned.length > CONTENT_PREVIEW_LENGTH
  const displayContent = contentExpanded || !contentTruncated
    ? cleaned
    : cleaned.slice(0, CONTENT_PREVIEW_LENGTH) + '...'

  const showEngagement = exp.views > 0 || exp.likes > 0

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
          {result && (
            <span className={`px-2.5 py-1 rounded-md text-xs font-medium ${result.bg} ${result.text}`}>
              {result.label}
            </span>
          )}

          {/* Rounds */}
          {exp.rounds > 0 && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/15 text-primary-light">
              {exp.rounds} 轮
            </span>
          )}

          {/* Difficulty */}
          {exp.difficulty && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-surface/50 text-text-muted">
              {DIFFICULTY_MAP[exp.difficulty] ?? exp.difficulty}
            </span>
          )}

          {/* Question count */}
          {exp.questions.length > 0 && (
            <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-violet-500/15 text-violet-400">
              {exp.questions.length} 题
            </span>
          )}
        </div>

        {/* Engagement - only show if views or likes > 0 */}
        {(showEngagement || exp.interviewDate) && (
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
            {exp.interviewDate && (
              <span>{exp.interviewDate}</span>
            )}
          </div>
        )}
      </button>

      {/* Expanded content */}
      {open && (
        <div className="border-t border-border/50 p-5 space-y-5 animate-in">
          {/* Summary */}
          {exp.summary && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">摘要</h4>
              <p className="text-sm text-text/85 leading-relaxed">{exp.summary}</p>
            </div>
          )}

          {/* Section A: Questions */}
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
                        <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${getQuestionTypeStyle(q.question_type).bg} ${getQuestionTypeStyle(q.question_type).text}`}>
                          {q.question_type}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Section B: Full Content */}
          {cleaned && (
            <div>
              <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">完整面经内容</h4>
              <div className="text-sm text-text/80 leading-relaxed whitespace-pre-wrap bg-surface/30 rounded-lg p-4 border border-border/30">
                {displayContent}
              </div>
              {contentTruncated && (
                <button
                  onClick={() => setContentExpanded(e => !e)}
                  className="mt-2 text-xs text-primary-light hover:text-primary transition-colors font-medium"
                >
                  {contentExpanded ? '收起全文' : '展开全文'}
                </button>
              )}
            </div>
          )}

          {/* Section C: Meta Info */}
          <div>
            <h4 className="text-xs font-semibold text-primary-light uppercase tracking-wide mb-2">详细信息</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {exp.author && (
                <div className="flex items-center gap-2 text-text/80">
                  <span className="text-text-muted shrink-0">作者:</span>
                  <span>{exp.author}</span>
                </div>
              )}
              {exp.interviewDate && (
                <div className="flex items-center gap-2 text-text/80">
                  <span className="text-text-muted shrink-0">面试日期:</span>
                  <span>{exp.interviewDate}</span>
                </div>
              )}
              {exp.url && (
                <div className="flex items-center gap-2 text-text/80">
                  <span className="text-text-muted shrink-0">原文:</span>
                  <a
                    href={exp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-light hover:text-primary underline underline-offset-2 transition-colors"
                    onClick={e => e.stopPropagation()}
                  >
                    查看原帖
                  </a>
                </div>
              )}
              {exp.scrapedAt && (
                <div className="flex items-center gap-2 text-text/80">
                  <span className="text-text-muted shrink-0">收录时间:</span>
                  <span>{exp.scrapedAt}</span>
                </div>
              )}
            </div>

            {/* Tags */}
            {exp.tags && exp.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {exp.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-md text-xs bg-primary/10 text-primary-light border border-primary/20"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function ExperienceWall() {
  const { data: rawData, loading, error, retry } = useExperiences()

  // Task 5: Backfill empty company from title
  const data = useMemo(() =>
    rawData.map(e => e.company ? e : { ...e, company: extractCompany(e.title) }),
    [rawData]
  )

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCompany, setSelectedCompany] = useState<string>('')
  const [selectedResult, setSelectedResult] = useState<string>('')
  const [selectedPosition, setSelectedPosition] = useState<string>('')
  const [selectedTag, setSelectedTag] = useState<string>('')
  const [sortBy, setSortBy] = useState<SortKey>('views')
  const [page, setPage] = useState(1)

  // Derive filter options
  const companies = useMemo(() => [...new Set(data.map(e => e.company))].filter(Boolean).sort(), [data])
  const results = useMemo(() => [...new Set(data.map(e => e.result))].filter(Boolean), [data])
  const positions = useMemo(() => [...new Set(data.map(e => e.position))].filter(Boolean).sort(), [data])
  const popularTags = useMemo(() => {
    const tagCount: Record<string, number> = {}
    data.forEach(e => {
      if (e.tags) {
        e.tags.forEach(t => {
          tagCount[t] = (tagCount[t] || 0) + 1
        })
      }
    })
    return Object.entries(tagCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([tag]) => tag)
  }, [data])

  // Filter & sort
  const processed = useMemo(() => {
    let list = data

    // Full-text search
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      list = list.filter(e =>
        e.title.toLowerCase().includes(q) ||
        e.company.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.questions.some(qn => qn.question.toLowerCase().includes(q))
      )
    }

    if (selectedCompany) {
      list = list.filter(e => e.company === selectedCompany)
    }
    if (selectedResult) {
      list = list.filter(e => e.result === selectedResult)
    }
    if (selectedPosition) {
      list = list.filter(e => e.position === selectedPosition)
    }
    if (selectedTag) {
      list = list.filter(e => e.tags && e.tags.includes(selectedTag))
    }

    const sorted = [...list]
    if (sortBy === 'views') sorted.sort((a, b) => b.views - a.views)
    else if (sortBy === 'likes') sorted.sort((a, b) => b.likes - a.likes)
    else if (sortBy === 'interviewDate') sorted.sort((a, b) => (b.interviewDate || '').localeCompare(a.interviewDate || ''))
    else if (sortBy === 'questions') sorted.sort((a, b) => b.questions.length - a.questions.length)

    return sorted
  }, [data, searchQuery, selectedCompany, selectedResult, selectedPosition, selectedTag, sortBy])

  const hasFilters = !!(searchQuery || selectedCompany || selectedResult || selectedPosition || selectedTag)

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
        <h2 className="text-2xl font-bold gradient-text">面经墙</h2>
        <p className="text-text-muted text-sm mt-1">{data.length} 篇真实面试经历，助你知己知彼</p>
      </div>

      {/* Search Box */}
      <div className="glass rounded-xl p-4">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setPage(1) }}
            placeholder="搜索面经标题、公司名、问题内容..."
            className="w-full bg-surface/60 border border-border/50 rounded-lg pl-10 pr-4 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary/50 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Sort */}
      <div className="glass rounded-xl p-5 flex flex-wrap items-center gap-4">
        {/* Company filter */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted whitespace-nowrap">公司</label>
          <select
            value={selectedCompany}
            onChange={e => { setSelectedCompany(e.target.value); setPage(1) }}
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
            onChange={e => { setSelectedResult(e.target.value); setPage(1) }}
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

        {/* Position filter */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted whitespace-nowrap">职位</label>
          <select
            value={selectedPosition}
            onChange={e => { setSelectedPosition(e.target.value); setPage(1) }}
            className="bg-surface/60 border border-border/50 rounded-lg px-3 py-2 text-sm text-text focus:outline-none focus:border-primary/50 min-w-[140px]"
          >
            <option value="">全部</option>
            {positions.map(p => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* Tag filter */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-text-muted whitespace-nowrap">标签</label>
          <select
            value={selectedTag}
            onChange={e => { setSelectedTag(e.target.value); setPage(1) }}
            className="bg-surface/60 border border-border/50 rounded-lg px-3 py-2 text-sm text-text focus:outline-none focus:border-primary/50 min-w-[120px]"
          >
            <option value="">全部</option>
            {popularTags.map(t => (
              <option key={t} value={t}>
                {t}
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
              { key: 'interviewDate' as SortKey, label: '日期' },
              { key: 'questions' as SortKey, label: '题数' },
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

      {/* Stats */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-text-muted">
          共 <span className="text-primary-light font-semibold">{processed.length}</span> 篇面经
          {processed.length !== data.length && (
            <span className="ml-1">(筛选自 {data.length} 篇)</span>
          )}
        </p>
        {hasFilters && (
          <button
            onClick={() => {
              setSearchQuery('')
              setSelectedCompany('')
              setSelectedResult('')
              setSelectedPosition('')
              setSelectedTag('')
              setPage(1)
            }}
            className="text-xs text-primary-light hover:text-primary transition-colors"
          >
            清除筛选
          </button>
        )}
      </div>

      {/* Card grid - masonry via CSS columns with pagination */}
      {(() => {
        const totalPages = Math.max(1, Math.ceil(processed.length / EXP_PAGE_SIZE))
        const safePage = Math.min(page, totalPages)
        const paged = processed.slice((safePage - 1) * EXP_PAGE_SIZE, safePage * EXP_PAGE_SIZE)

        return paged.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center">
            <p className="text-text-muted text-sm">没有找到匹配的面经</p>
          </div>
        ) : (
          <>
            <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
              {paged.map(exp => (
                <ExperienceCard key={exp.id} exp={exp} />
              ))}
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
          </>
        )
      })()}
    </div>
  )
}
