import { useMemo } from 'react'
import { useStats, useQuestions } from '../hooks/useData'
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

// --- Recommendation card ---
function RecommendCard({ q, delay }: { q: Question; delay: number }) {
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

  return (
    <div
      className="glass rounded-2xl p-5 glow animate-in hover:border-primary/30 transition-all duration-200 flex flex-col"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center gap-2 mb-3">
        {q.isBigCompany && (
          <span className="text-xs px-2 py-0.5 rounded-md bg-primary/20 text-primary-light font-medium">
            {q.company}
          </span>
        )}
        {!q.isBigCompany && (
          <span className="text-xs px-2 py-0.5 rounded-md bg-surface-light/40 text-text-muted">
            {q.company}
          </span>
        )}
        <span className="text-xs text-text-muted">{q.type}</span>
      </div>
      <p className="text-sm text-text leading-relaxed flex-1 line-clamp-3">{q.question}</p>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {q.tags.slice(0, 3).map(tag => (
          <span key={tag} className={`text-xs px-2 py-0.5 rounded-md ${tagClass(tag)}`}>{tag}</span>
        ))}
      </div>
    </div>
  )
}

// --- Main Dashboard ---
export default function Dashboard() {
  const { data: stats, loading: statsLoading } = useStats()
  const { data: questions, loading: questionsLoading } = useQuestions()

  const today = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  // Prepare tag distribution sorted desc
  const tagEntries = useMemo(() => {
    if (!stats) return []
    const order = ['Agent', 'LLM', '推荐系统', 'RAG', 'Fine-tuning', 'RLHF']
    return order
      .filter(k => k in stats.tagDistribution)
      .map(k => [k, stats.tagDistribution[k]] as [string, number])
  }, [stats])

  const tagMax = useMemo(() => tagEntries.reduce((m, [, v]) => Math.max(m, v), 1), [tagEntries])

  // Company top 10
  const companyTop10 = useMemo(() => {
    if (!stats) return []
    return Object.entries(stats.companyDistribution)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
  }, [stats])

  // Type distribution
  const typeEntries = useMemo(() => {
    if (!stats) return []
    return Object.entries(stats.typeDistribution).sort((a, b) => b[1] - a[1])
  }, [stats])

  // Today's recommendations: 3 random big-company questions
  const recommendations = useMemo(() => {
    if (!questions.length) return []
    const bigQ = questions.filter(q => q.isBigCompany)
    const pool = bigQ.length >= 3 ? bigQ : questions
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, 3)
  }, [questions])

  const loading = statsLoading || questionsLoading

  return (
    <div className="max-w-7xl mx-auto space-y-10">
      {/* 1. Welcome header */}
      <section className="animate-in">
        <h1 className="text-4xl font-extrabold gradient-text leading-tight">
          面试冲刺驾驶舱
        </h1>
        <p className="mt-3 text-text-muted text-lg">
          基于 <span className="text-primary-light font-semibold">1493</span> 道真实面经，助你拿下心仪 Offer
        </p>
        <p className="mt-1 text-sm text-text-muted/70">{today}</p>
      </section>

      {/* 2. Core stats */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : stats && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard icon="📝" value={stats.totalQuestions} label="面经题库" delay={0} />
          <StatCard icon="💎" value={stats.totalPremium} label="精选必刷" delay={80} />
          <StatCard icon="🏢" value={stats.totalExperiences} label="覆盖企业面经" delay={160} />
          <StatCard icon="⌨️" value={stats.totalLeetCode} label="LeetCode 精选" delay={240} />
        </section>
      )}

      {/* 3. Tag distribution + Company top 10 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tag distribution */}
        <section className="glass rounded-2xl p-6 glow animate-in" style={{ animationDelay: '100ms' }}>
          <h2 className="text-lg font-bold text-text mb-1">技能雷达</h2>
          <p className="text-xs text-text-muted mb-5">核心技术方向题量分布</p>
          {loading ? <SkeletonBar /> : (
            <HBarChart data={tagEntries} colorFn={getTagColor} maxValue={tagMax} />
          )}
        </section>

        {/* Company top 10 */}
        <section className="glass rounded-2xl p-6 glow animate-in" style={{ animationDelay: '200ms' }}>
          <h2 className="text-lg font-bold text-text mb-1">高频出题公司 Top 10</h2>
          <p className="text-xs text-text-muted mb-5">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary mr-1 align-middle" />
            大厂高亮标记
          </p>
          {loading ? <SkeletonBar /> : <CompanyBar data={companyTop10} />}
        </section>
      </div>

      {/* 4. Type distribution */}
      <section className="animate-in" style={{ animationDelay: '300ms' }}>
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

      {/* 5. Today's recommendations */}
      <section className="animate-in" style={{ animationDelay: '400ms' }}>
        <h2 className="text-lg font-bold text-text mb-1">今日推荐</h2>
        <p className="text-xs text-text-muted mb-5">大厂高频题随机推荐，每次刷新都不同</p>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recommendations.map((q, i) => (
              <RecommendCard key={q.id} q={q} delay={i * 100} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
