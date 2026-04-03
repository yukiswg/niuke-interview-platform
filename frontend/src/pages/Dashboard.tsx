import { useMemo } from 'react'
import { useStats, useQuestions, useExperiences } from '../hooks/useData'
import type { Question } from '../types'

// --- Tag color mapping ---
const TAG_COLORS: Record<string, { bar: string; bg: string; text: string }> = {
  Agent: { bar: 'bg-[#6366f1]', bg: 'rgba(99,102,241,0.2)', text: '#818cf8' },
  LLM: { bar: 'bg-[#a855f7]', bg: 'rgba(168,85,247,0.2)', text: '#c084fc' },
  推荐系统: { bar: 'bg-[#f59e0b]', bg: 'rgba(245,158,11,0.2)', text: '#fbbf24' },
  RAG: { bar: 'bg-[#22c55e]', bg: 'rgba(34,197,94,0.2)', text: '#4ade80' },
  'Fine-tuning': { bar: 'bg-[#ec4899]', bg: 'rgba(236,72,153,0.2)', text: '#f472b6' },
  RLHF: { bar: 'bg-[#0ea5e9]', bg: 'rgba(14,165,233,0.2)', text: '#38bdf8' },
}

const TYPE_COLORS: Record<string, string> = {
  八股文: '#6366f1',
  系统设计: '#a855f7',
  编程题: '#22c55e',
  行为面试: '#f59e0b',
  项目深挖: '#ec4899',
}

function getTagColor(tag: string) {
  return TAG_COLORS[tag] || { bar: 'bg-primary', bg: 'rgba(99,102,241,0.2)', text: '#818cf8' }
}

// --- Skeleton components ---
function SkeletonCard() {
  return (
    <div className="glass rounded-2xl p-6 glow animate-pulse">
      <div className="h-4 w-16 bg-surface-light/50 rounded mb-4" />
      <div className="h-8 w-24 bg-surface-light/50 rounded mb-2" />
      <div className="h-3 w-20 bg-surface-light/30 rounded" />
    </div>
  )
}

function SkeletonBar() {
  return (
    <div className="space-y-4">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="h-3 w-20 bg-surface-light/40 rounded mb-2" />
          <div className="h-6 bg-surface-light/20 rounded-lg" style={{ width: `${80 - i * 10}%` }} />
        </div>
      ))}
    </div>
  )
}

// --- Stat card ---
function StatCard({ icon, value, label, delay }: { icon: string; value: number; label: string; delay: number }) {
  return (
    <div
      className="glass rounded-2xl p-6 glow animate-in hover:scale-[1.02] transition-transform duration-200"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="text-3xl">{icon}</span>
      <div className="mt-3 text-4xl font-extrabold tracking-tight text-text">
        {value.toLocaleString()}
      </div>
      <p className="mt-1 text-sm text-text-muted">{label}</p>
    </div>
  )
}

// --- Horizontal bar chart ---
function HBarChart({
  data,
  colorFn,
  maxValue,
}: {
  data: [string, number][]
  colorFn: (key: string) => { bar: string; bg: string; text: string }
  maxValue: number
}) {
  return (
    <div className="space-y-4">
      {data.map(([label, count]) => {
        const pct = Math.round((count / maxValue) * 100)
        const color = colorFn(label)
        return (
          <div key={label}>
            <div className="flex justify-between text-sm mb-1.5">
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-medium"
                style={{ background: color.bg, color: color.text }}
              >
                {label}
              </span>
              <span className="text-text-muted">
                {count} <span className="text-xs opacity-60">({pct}%)</span>
              </span>
            </div>
            <div className="h-5 bg-surface/60 rounded-lg overflow-hidden">
              <div
                className={`h-full rounded-lg ${color.bar} transition-all duration-700 ease-out`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

// --- Company bar chart ---
function CompanyBar({ data }: { data: [string, number][] }) {
  const max = data[0]?.[1] || 1
  const bigCompanies = new Set(['腾讯', '百度', '阿里', '字节跳动', '华为', '美团', '京东', '小红书', '快手', '网易'])

  return (
    <div className="space-y-3">
      {data.map(([name, count], i) => {
        const pct = Math.round((count / max) * 100)
        const isBig = bigCompanies.has(name)
        return (
          <div key={name} className="flex items-center gap-3">
            <span className="w-5 text-xs text-text-muted text-right shrink-0">{i + 1}</span>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-center mb-1">
                <span className={`text-sm font-medium truncate ${isBig ? 'text-primary-light' : 'text-text'}`}>
                  {isBig && <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary mr-1.5 align-middle" />}
                  {name}
                </span>
                <span className="text-xs text-text-muted ml-2 shrink-0">{count} 题</span>
              </div>
              <div className="h-3 bg-surface/60 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700 ease-out"
                  style={{
                    width: `${pct}%`,
                    background: isBig
                      ? 'linear-gradient(90deg, #6366f1, #a855f7)'
                      : 'rgba(99,102,241,0.4)',
                  }}
                />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// --- Type distribution with circular progress rings ---
function TypeRings({ data }: { data: [string, number][] }) {
  const total = data.reduce((s, [, v]) => s + v, 0)

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {data.map(([label, count]) => {
        const pct = Math.round((count / total) * 100)
        const color = TYPE_COLORS[label] || '#6366f1'
        const circumference = 2 * Math.PI * 36
        const offset = circumference - (pct / 100) * circumference

        return (
          <div key={label} className="glass rounded-xl p-4 flex flex-col items-center gap-2">
            <div className="relative w-20 h-20">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(99,102,241,0.1)" strokeWidth="6" />
                <circle
                  cx="40" cy="40" r="36" fill="none"
                  stroke={color} strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold" style={{ color }}>{pct}%</span>
              </div>
            </div>
            <span className="text-xs text-text-muted">{label}</span>
            <span className="text-sm font-semibold text-text">{count}</span>
          </div>
        )
      })}
    </div>
  )
}

// --- Today's recommendation card (enhanced) ---
function TodayCard({ q, index, onClick }: { q: Question; index: number; onClick?: () => void }) {
  const tagClass = (tag: string) => {
    const map: Record<string, string> = {
      Agent: 'tag-agent',
      LLM: 'tag-llm',
      RAG: 'tag-rag',
      推荐系统: 'tag-rec',
      'Fine-tuning': 'tag-finetune',
      RLHF: 'tag-rlhf',
    }
    return map[tag] || 'tag-agent'
  }

  const typeColor = TYPE_COLORS[q.type] || '#6366f1'

  return (
    <div
      className="glass rounded-2xl p-6 glow animate-in hover:border-primary/30 hover:scale-[1.01] transition-all duration-200 flex flex-col relative overflow-hidden group cursor-pointer"
      style={{ animationDelay: `${index * 120}ms` }}
      onClick={onClick}
    >
      {/* Subtle gradient accent at top */}
      <div
        className="absolute top-0 left-0 right-0 h-1 opacity-60 group-hover:opacity-100 transition-opacity"
        style={{ background: `linear-gradient(90deg, ${typeColor}, transparent)` }}
      />

      {/* Header: company + type */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {q.isBigCompany ? (
            <span className="text-xs px-2.5 py-1 rounded-lg bg-primary/20 text-primary-light font-semibold border border-primary/20">
              {q.company}
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-lg bg-surface-light/40 text-text-muted">
              {q.company}
            </span>
          )}
        </div>
        <span
          className="text-xs px-2 py-0.5 rounded-md font-medium"
          style={{ background: `${typeColor}20`, color: typeColor }}
        >
          {q.type}
        </span>
      </div>

      {/* Question text */}
      <p className="text-sm text-text leading-relaxed flex-1 mb-4 line-clamp-4">
        {q.question}
      </p>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5 mt-auto">
        {q.tags.slice(0, 4).map(tag => (
          <span key={tag} className={`text-xs px-2 py-0.5 rounded-md ${tagClass(tag)}`}>{tag}</span>
        ))}
      </div>
    </div>
  )
}

// --- Company quick entry card ---
function CompanyQuickCard({
  name,
  expCount,
  qCount,
  isBig,
  delay,
  onClick,
}: {
  name: string
  expCount: number
  qCount: number
  isBig: boolean
  delay: number
  onClick?: () => void
}) {
  // Company emoji mapping for visual interest
  const companyEmoji: Record<string, string> = {
    腾讯: '🟢',
    百度: '🔵',
    阿里: '🟠',
    字节跳动: '🎵',
    华为: '🔴',
    美团: '🟡',
    京东: '🔴',
    小红书: '📕',
    快手: '🎬',
    网易: '🎮',
  }
  const emoji = companyEmoji[name] || '🏢'

  return (
    <div
      className="glass rounded-xl p-4 glow animate-in hover:scale-[1.03] hover:border-primary/30 transition-all duration-200 cursor-pointer group"
      style={{ animationDelay: `${delay}ms` }}
      onClick={onClick}
    >
      <div className="flex items-center gap-3 mb-2">
        <span className="text-2xl">{emoji}</span>
        <span className={`text-sm font-semibold truncate ${isBig ? 'text-primary-light' : 'text-text'}`}>
          {name}
        </span>
      </div>
      <p className="text-xs text-text-muted">
        {expCount} 条面经 · {qCount} 道题
      </p>
    </div>
  )
}

// --- Main Dashboard ---
export default function Dashboard({ onNavigateToCompany, onNavigateToQuestions }: { onNavigateToCompany?: (company: string) => void; onNavigateToQuestions?: () => void }) {
  const { data: stats, loading: statsLoading, error: statsError, retry: retryStats } = useStats()
  const { data: questions, loading: questionsLoading, error: questionsError, retry: retryQuestions } = useQuestions()
  const { data: experiences, loading: expLoading, error: expError, retry: retryExp } = useExperiences()

  // Real experience count by company
  const expByCompany = useMemo(() => {
    const map: Record<string, number> = {}
    experiences.forEach(exp => {
      map[exp.company] = (map[exp.company] || 0) + 1
    })
    return map
  }, [experiences])

  const today = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  const bigCompanies = new Set(['腾讯', '百度', '阿里', '字节跳动', '华为', '美团', '京东', '小红书', '快手', '网易'])

  // Prepare tag distribution sorted desc
  const tagEntries = useMemo(() => {
    if (!stats?.experiences?.topTags) return []
    return Object.entries(stats.experiences.topTags)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
  }, [stats])

  const tagMax = useMemo(() => tagEntries.reduce((m, [, v]) => Math.max(m, v), 1), [tagEntries])

  // Company top 10
  const companyTop10 = useMemo(() => {
    if (!stats?.experiences?.byCompany) return []
    return Object.entries(stats.experiences.byCompany)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
  }, [stats])

  // Company top 8 for quick entry (with real experience count)
  const companyTop8 = useMemo(() => {
    if (!stats?.experiences?.byCompany) return []
    const sorted = Object.entries(stats.experiences.byCompany)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
    return sorted.map(([name, qCount]) => ({
      name,
      qCount,
      expCount: expByCompany[name] || 0,
      isBig: bigCompanies.has(name),
    }))
  }, [stats, expByCompany])

  // Type distribution (question types)
  const typeEntries = useMemo(() => {
    if (!stats?.experiences?.byQuestionType) return []
    return Object.entries(stats.experiences.byQuestionType).sort((a, b) => b[1] - a[1])
  }, [stats])

  // Today's recommendations: 3 random big-company questions (seeded by date for stability within a day)
  const recommendations = useMemo(() => {
    if (!questions.length) return []
    const bigQ = questions.filter(q => q.isBigCompany)
    const pool = bigQ.length >= 3 ? bigQ : questions
    // Use date as seed for pseudo-random but stable within a day
    const dateStr = new Date().toISOString().slice(0, 10)
    const seed = dateStr.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
    const shuffled = [...pool].sort((a, b) => {
      const ha = (a.id.charCodeAt(0) * 31 + seed) % 1000
      const hb = (b.id.charCodeAt(0) * 31 + seed) % 1000
      return ha - hb
    })
    return shuffled.slice(0, 3)
  }, [questions])

  const loading = statsLoading || questionsLoading || expLoading
  const error = statsError || questionsError || expError
  const retry = () => { retryStats(); retryQuestions(); retryExp() }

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
    <div className="max-w-7xl mx-auto space-y-10">

      {/* Section 1: Welcome header */}
      <section className="animate-in">
        <h1 className="text-4xl font-extrabold gradient-text leading-tight">
          面试冲刺战报
        </h1>
        <p className="mt-3 text-text-muted text-lg">
          基于 <span className="text-primary-light font-semibold">{stats?.experiences?.totalQuestions ?? '...'}</span> 道真实面经题目
        </p>
        <p className="mt-1 text-sm text-text-muted/70">{today}</p>
      </section>

      {/* Section 2: Core stats (streamlined) */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : stats && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard icon="📝" value={stats.experiences.totalQuestions} label="面经题目数" delay={0} />
          <StatCard icon="💎" value={stats.premium.total} label="精选必刷" delay={80} />
          <StatCard icon="🏢" value={stats.experiences.total} label="面经数量" delay={160} />
          <StatCard icon="📊" value={Object.keys(stats.experiences.byCompany).length} label="覆盖公司数" delay={240} />
        </section>
      )}

      {/* Section 3: Today's must-practice (promoted to top priority) */}
      <section className="animate-in" style={{ animationDelay: '100ms' }}>
        <div className="flex items-center gap-3 mb-1">
          <h2 className="text-lg font-bold text-text">今日必练</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary-light font-medium animate-pulse">
            每日更新
          </span>
        </div>
        <p className="text-xs text-text-muted mb-5">大厂高频题精选推荐 -- 今天你该练这些</p>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recommendations.map((q, i) => (
              <TodayCard key={q.id} q={q} index={i} onClick={onNavigateToQuestions} />
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Hot company quick entry */}
      <section className="animate-in" style={{ animationDelay: '200ms' }}>
        <h2 className="text-lg font-bold text-text mb-1">热门公司快速入口</h2>
        <p className="text-xs text-text-muted mb-5">按面经数量排序 Top 8</p>
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {companyTop8.map((c, i) => (
              <CompanyQuickCard
                key={c.name}
                name={c.name}
                expCount={c.expCount}
                qCount={c.qCount}
                isBig={c.isBig}
                delay={i * 60}
                onClick={() => onNavigateToCompany?.(c.name)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 5: Skill radar + Company top 10 (dual column) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Skill radar */}
        <section className="glass rounded-2xl p-6 glow animate-in" style={{ animationDelay: '300ms' }}>
          <h2 className="text-lg font-bold text-text mb-1">技能雷达</h2>
          <p className="text-xs text-text-muted mb-5">核心技术方向题量分布</p>
          {loading ? <SkeletonBar /> : (
            <HBarChart data={tagEntries} colorFn={getTagColor} maxValue={tagMax} />
          )}
        </section>

        {/* Right: Company top 10 */}
        <section className="glass rounded-2xl p-6 glow animate-in" style={{ animationDelay: '400ms' }}>
          <h2 className="text-lg font-bold text-text mb-1">高频出题公司 Top 10</h2>
          <p className="text-xs text-text-muted mb-5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary mr-1 align-middle" />
            大厂高亮标记
          </p>
          {loading ? <SkeletonBar /> : <CompanyBar data={companyTop10} />}
        </section>
      </div>

      {/* Section 6: Type distribution */}
      <section className="animate-in" style={{ animationDelay: '500ms' }}>
        <h2 className="text-lg font-bold text-text mb-1">题型分布</h2>
        <p className="text-xs text-text-muted mb-5">各面试题型占比一览</p>
        {loading ? (
          <div className="grid grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : (
          <TypeRings data={typeEntries} />
        )}
      </section>
    </div>
  )
}
