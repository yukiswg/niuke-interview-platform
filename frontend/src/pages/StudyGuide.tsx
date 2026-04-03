import { useState, useMemo } from 'react'
import { usePremium } from '../hooks/useData'
import type { PremiumQuestion } from '../types'
import MathText from '../components/MathText'

interface Module {
  name: string
  count: number
  hot?: boolean
  keywords: string[]
}

interface Guide {
  id: string
  name: string
  icon: string
  description: string
  totalQuestions: number
  totalWords: string
  color: string
  modules: Module[]
}

const guides: Guide[] = [
  {
    id: 'llm',
    name: 'LLM 与 Agent',
    icon: '🤖',
    description: '大语言模型、智能体系统、RAG、微调与对齐技术',
    totalQuestions: 47,
    totalWords: '47 道精选题目',
    color: 'from-indigo-500/20 to-purple-500/20',
    modules: [
      { name: 'Agent 系统', count: 8, hot: true, keywords: ['ReAct', 'Function Calling', 'Multi-Agent', '工具调用', '规划与执行', 'Memory 机制', '自主决策', 'Agent 框架'] },
      { name: 'RAG 系统', count: 8, hot: true, keywords: ['向量检索', 'Chunking 策略', 'Embedding 模型', 'Reranker', '混合检索', '知识图谱增强', 'Query 改写', '幻觉控制'] },
      { name: '微调技术', count: 4, keywords: ['LoRA/QLoRA', '全参微调', '数据构造', '灾难性遗忘'] },
      { name: 'RLHF 与对齐', count: 5, hot: true, keywords: ['PPO', 'DPO', 'RLHF 流程', '奖励模型', '人类偏好对齐'] },
      { name: 'Transformer 架构', count: 6, hot: true, keywords: ['Self-Attention', 'Multi-Head', 'Positional Encoding', 'KV Cache', 'Flash Attention', 'RoPE'] },
      { name: 'LLM 训练与优化', count: 4, keywords: ['预训练', '分布式训练', 'DeepSpeed/FSDP', '混合精度'] },
      { name: 'Prompt Engineering', count: 3, keywords: ['CoT', 'Few-shot', 'System Prompt 设计'] },
      { name: '推理与部署', count: 3, keywords: ['vLLM', '量化 (GPTQ/AWQ)', 'Speculative Decoding'] },
      { name: 'VLM 多模态', count: 3, keywords: ['Vision Encoder', '图文对齐', 'LLaVA 架构'] },
      { name: '前沿趋势', count: 3, keywords: ['MoE', 'Mamba/SSM', 'Long Context 技术'] },
    ],
  },
  {
    id: 'cs',
    name: '计算机基础',
    icon: '💻',
    description: '数据结构、操作系统、网络、数据库与系统设计',
    totalQuestions: 40,
    totalWords: '40 道精选题目',
    color: 'from-cyan-500/20 to-blue-500/20',
    modules: [
      { name: '数据结构与算法', count: 6, hot: true, keywords: ['排序算法', '二叉树', '图算法', '动态规划', '哈希表', '复杂度分析'] },
      { name: '操作系统', count: 5, hot: true, keywords: ['进程与线程', '内存管理', '死锁', '虚拟内存', '调度算法'] },
      { name: '计算机网络', count: 5, hot: true, keywords: ['TCP/UDP', 'HTTP/HTTPS', 'DNS', '三次握手', '拥塞控制'] },
      { name: 'MySQL', count: 7, hot: true, keywords: ['索引原理', 'B+ 树', '事务隔离级别', 'MVCC', 'SQL 优化', '分库分表', 'Binlog'] },
      { name: 'Redis', count: 6, keywords: ['数据结构', '持久化', '缓存穿透/击穿', '集群', '淘汰策略', '分布式锁'] },
      { name: '系统设计', count: 4, keywords: ['高可用', '负载均衡', '分布式一致性', '消息队列'] },
      { name: 'Java/Go 基础', count: 5, keywords: ['GC 机制', '并发模型', 'Goroutine', 'JVM 调优', '内存模型'] },
      { name: 'Linux', count: 2, keywords: ['常用命令', '性能排查'] },
    ],
  },
  {
    id: 'ml',
    name: '推荐与 ML',
    icon: '📈',
    description: '推荐系统、召回排序、深度学习与工程实践',
    totalQuestions: 33,
    totalWords: '33 道精选题目',
    color: 'from-amber-500/20 to-orange-500/20',
    modules: [
      { name: '推荐系统架构', count: 3, hot: true, keywords: ['召回-粗排-精排-重排', '实时/离线链路', '特征服务'] },
      { name: '召回策略', count: 4, hot: true, keywords: ['双塔模型', 'Item CF/User CF', '图召回', '多路召回融合'] },
      { name: '排序模型', count: 3, hot: true, keywords: ['DeepFM', 'DCN', 'DIN/DIEN', 'Multi-Task (MMOE/PLE)'] },
      { name: 'Embedding 技术', count: 3, keywords: ['Word2Vec', 'Item2Vec', 'Graph Embedding', '对比学习'] },
      { name: '特征工程', count: 3, keywords: ['特征交叉', '实时特征', '特征重要性', '特征选择'] },
      { name: '深度学习基础', count: 5, hot: true, keywords: ['反向传播', '优化器 (Adam/SGD)', 'BatchNorm', 'Dropout', '过拟合与正则化'] },
      { name: '训练与优化', count: 4, keywords: ['学习率调度', '梯度裁剪', '分布式训练', '样本采样策略'] },
      { name: '评估与实验', count: 3, keywords: ['A/B Test', '离线指标 (AUC/NDCG)', '在线指标', '实验设计'] },
      { name: '冷启动与多模态', count: 2, keywords: ['冷启动策略', '多模态融合'] },
      { name: '工程实践', count: 3, keywords: ['模型上线流程', '特征一致性', '线上监控'] },
    ],
  },
]

function GuideCard({
  guide,
  isActive,
  onClick,
}: {
  guide: Guide
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`glass rounded-2xl p-5 text-left transition-all duration-200 w-full group ${
        isActive
          ? 'border-primary/40 shadow-lg shadow-primary/10 ring-1 ring-primary/20'
          : 'hover:border-primary/20 hover:shadow-md hover:shadow-primary/5'
      }`}
    >
      <div className={`w-full h-1.5 rounded-full bg-gradient-to-r ${guide.color} mb-4`} />

      <div className="flex items-start gap-3">
        <span className="text-3xl">{guide.icon}</span>
        <div className="flex-1 min-w-0">
          <h3 className={`text-base font-bold transition-colors ${isActive ? 'text-primary-light' : 'text-text group-hover:text-primary-light'}`}>
            {guide.name}
          </h3>
          <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{guide.description}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 mt-4">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary" />
          <span className="text-xs text-text-muted">
            <span className="text-text font-medium">{guide.totalQuestions}</span> 题
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent" />
          <span className="text-xs text-text-muted">
            <span className="text-text font-medium">{guide.totalWords}</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-success" />
          <span className="text-xs text-text-muted">
            <span className="text-text font-medium">{guide.modules.length}</span> 模块
          </span>
        </div>
      </div>
    </button>
  )
}

const difficultyColor: Record<string, string> = {
  easy: 'bg-success/20 text-success',
  medium: 'bg-warning/20 text-warning',
  hard: 'bg-danger/20 text-danger',
  简单: 'bg-success/20 text-success',
  中等: 'bg-warning/20 text-warning',
  困难: 'bg-danger/20 text-danger',
}

function matchPremiumForModule(module: Module, premiumList: PremiumQuestion[]): PremiumQuestion[] {
  // 把模块名也加入关键词（去除"系统"、"技术"等通用词）
  const moduleNameParts = module.name.replace(/[系统技术基础架构工程实践]/g, '').trim()
  const allKeywords = [...module.keywords, module.name]
  if (moduleNameParts.length >= 2) allKeywords.push(moduleNameParts)

  const kwLower = allKeywords.map(k => k.toLowerCase())

  const seen = new Set<string>()
  return premiumList.filter(pq => {
    if (seen.has(pq.id)) return false

    // 构建所有可搜索文本
    const targets = [
      ...pq.relatedTopics.map(t => t.toLowerCase()),
      pq.category.toLowerCase(),
      pq.question.toLowerCase(),
      pq.detailedAnswer.toLowerCase(),
      ...pq.keyPoints.map(p => p.toLowerCase()),
      (pq.tips || '').toLowerCase(),
    ]

    const matched = kwLower.some(kw => targets.some(t => t.includes(kw) || kw.includes(t)))
    if (matched) seen.add(pq.id)
    return matched
  })
}

function PremiumMatchCard({ pq, isExpanded, onToggle }: { pq: PremiumQuestion; isExpanded: boolean; onToggle: () => void }) {
  const diffClass = difficultyColor[pq.difficulty.toLowerCase()] || 'bg-surface text-text-muted'
  const preview = pq.detailedAnswer.length > 150
    ? pq.detailedAnswer.slice(0, 150) + '...'
    : pq.detailedAnswer

  return (
    <div className="glass rounded-lg border border-border/30 overflow-hidden">
      <div
        className="p-3 cursor-pointer hover:bg-surface/30 transition-colors"
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); onToggle() }}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <p className="text-xs text-text leading-relaxed flex-1">{pq.question}</p>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${diffClass}`}>
            {pq.difficulty}
          </span>
        </div>
        <p className="text-xs text-text-muted leading-relaxed mb-2"><MathText text={preview} /></p>
        <span className="text-xs text-primary-light hover:text-primary transition-colors font-medium">
          {isExpanded ? '收起题解 ▾' : '查看完整题解 →'}
        </span>
      </div>
      {isExpanded && (
        <div className="p-3 pt-0 border-t border-border/30 animate-in">
          <div className="p-3 rounded-lg bg-surface/50 mt-2">
            <div className="text-xs text-text leading-relaxed whitespace-pre-wrap"><MathText text={pq.detailedAnswer} /></div>
          </div>
          {pq.keyPoints.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-primary-light mb-1.5">关键要点:</p>
              <ul className="space-y-1">
                {pq.keyPoints.map((point, i) => (
                  <li key={i} className="text-xs text-text/85 flex items-start gap-1.5">
                    <span className="text-primary-light mt-0.5 shrink-0">•</span>
                    <MathText text={point} />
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

function ModuleItem({ module, index, premiumMatches }: { module: Module; index: number; premiumMatches: PremiumQuestion[] }) {
  const [expanded, setExpanded] = useState(false)
  const [expandedAnswer, setExpandedAnswer] = useState<string | null>(null)

  return (
    <div
      className={`glass rounded-xl transition-all duration-200 ${
        module.hot ? 'border-amber-500/20' : ''
      } ${expanded ? 'shadow-lg shadow-primary/5' : 'hover:shadow-md hover:shadow-primary/5'}`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-5 py-4 flex items-center gap-4"
      >
        <span className="text-xs text-text-muted font-mono w-6 shrink-0">
          {String(index + 1).padStart(2, '0')}
        </span>

        <div className="flex-1 min-w-0 flex items-center gap-2">
          <span className="text-sm font-medium text-text">{module.name}</span>
          {module.hot && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium shrink-0">
              必背
            </span>
          )}
          {premiumMatches.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/15 text-primary-light font-medium shrink-0">
              {premiumMatches.length} 题解
            </span>
          )}
        </div>

        <span className="text-xs text-text-muted shrink-0">{module.count} 题</span>

        <span className={`text-text-muted text-xs transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}>
          ▸
        </span>
      </button>

      {expanded && (
        <div className="px-5 pb-4 pl-15 animate-in">
          <div className="ml-10 flex flex-wrap gap-2 mb-4">
            {module.keywords.map(kw => (
              <span
                key={kw}
                className="text-xs px-2.5 py-1 rounded-lg bg-surface-light/50 text-text-muted border border-border/30"
              >
                {kw}
              </span>
            ))}
          </div>

          <div className="ml-10 space-y-2">
            {premiumMatches.length > 0 ? (
              <>
                <p className="text-xs text-text-muted font-medium mb-2">相关精选题解:</p>
                {premiumMatches.slice(0, 5).map(pq => (
                  <PremiumMatchCard
                    key={pq.id}
                    pq={pq}
                    isExpanded={expandedAnswer === pq.id}
                    onToggle={() => setExpandedAnswer(prev => prev === pq.id ? null : pq.id)}
                  />
                ))}
                {premiumMatches.length > 5 && (
                  <p className="text-xs text-text-muted mt-2">还有 {premiumMatches.length - 5} 道相关题解</p>
                )}
              </>
            ) : (
              <p className="text-xs text-text-muted/60 italic">暂无精选题解，可在题库中搜索相关题目</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function StudyGuide() {
  const [activeGuide, setActiveGuide] = useState<string>('llm')
  const { data: premiumList } = usePremium()

  const currentGuide = guides.find(g => g.id === activeGuide)!

  const premiumMatchesByModule = useMemo(() => {
    const map = new Map<string, PremiumQuestion[]>()
    currentGuide.modules.forEach(mod => {
      map.set(mod.name, matchPremiumForModule(mod, premiumList))
    })
    return map
  }, [currentGuide, premiumList])

  const totalAll = guides.reduce((s, g) => s + g.totalQuestions, 0)
  const hotModules = currentGuide.modules.filter(m => m.hot)

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold gradient-text">面试宝典</h2>
        <p className="text-text-muted text-sm mt-1">
          3 份精选宝典，覆盖 {totalAll} 道核心面试题
        </p>
      </div>

      {/* Guide selector cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {guides.map(guide => (
          <GuideCard
            key={guide.id}
            guide={guide}
            isActive={activeGuide === guide.id}
            onClick={() => setActiveGuide(guide.id)}
          />
        ))}
      </div>

      {/* Active guide detail */}
      <div className="glass rounded-2xl p-6">
        {/* Guide header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{currentGuide.icon}</span>
            <div>
              <h3 className="text-lg font-bold text-text">{currentGuide.name}</h3>
              <p className="text-xs text-text-muted">{currentGuide.description}</p>
            </div>
          </div>

          {hotModules.length > 0 && (
            <div className="glass rounded-xl px-4 py-2 flex items-center gap-2">
              <span className="text-sm">&#128293;</span>
              <span className="text-xs text-amber-400 font-medium">
                {hotModules.length} 个必背模块
              </span>
            </div>
          )}
        </div>

        {/* Progress-like overview bar */}
        <div className="flex gap-1 mb-6 h-2 rounded-full overflow-hidden bg-surface/50">
          {currentGuide.modules.map((mod, i) => (
            <div
              key={i}
              className={`h-full rounded-full transition-all ${
                mod.hot ? 'bg-amber-500/60' : 'bg-primary/40'
              }`}
              style={{ flex: mod.count }}
              title={`${mod.name}: ${mod.count} 题`}
            />
          ))}
        </div>

        {/* Module list */}
        <div className="space-y-2">
          {currentGuide.modules.map((mod, i) => (
            <ModuleItem key={mod.name} module={mod} index={i} premiumMatches={premiumMatchesByModule.get(mod.name) || []} />
          ))}
        </div>

        {/* Footer stats */}
        <div className="mt-6 pt-4 border-t border-border/50 flex items-center justify-between">
          <p className="text-xs text-text-muted">
            共 <span className="text-text font-medium">{currentGuide.modules.length}</span> 个模块，
            <span className="text-text font-medium">{currentGuide.totalQuestions}</span> 道面试题
          </p>
          <p className="text-xs text-text-muted">
            预计 <span className="text-text font-medium">{currentGuide.totalWords}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
