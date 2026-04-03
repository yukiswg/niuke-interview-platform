# 面经知识资产化 -- 方案评审与 Codex 执行手册

> 评审日期: 2026-04-02
> 项目: niuke-interview-platform
> 现有数据: 198 篇面经 / 1807 条原始问题 / 76 条 premium 精选题

---

## 一、方案评审意见

### 1. 优势确认

**六层分层设计是合理的。** 每层输入输出明确,可独立验证,也可单独重跑。具体值得肯定的设计:

- **canonical_question 作为核心数据模型**: 这是正确的抽象。面经数据天然碎片化,必须有一个"标准化问题"层把零散提问收敛为结构化知识单元。`source_mode` 字段区分了数据来源的可靠度,这比直接混合展示要负责得多。
- **四分类体系 (valid/partial/narrative/noise)**: 实用且必要。面经中大量问题是 "聊了聊项目""问了些八股" 这类 narrative 型文本,不做分类直接喂给 LLM 会浪费 token 且产出低质量结果。
- **保留 source_experiences 溯源链**: 用户可以从标准问题追溯到原始面经,这对可信度至关重要。
- **follow_ups 和 common_mistakes**: 这两个字段是差异化价值点,市面上大多数面试题库只有问答,没有追问链和常见错误分析。
- **先做 LLM/Agent/RAG 垂类**: 聚焦正确。当前 198 篇面经集中在 AI 方向,强行扩品类会稀释质量。

**已有代码基础扎实。** ExperienceWall.tsx 中已经实现了 content cleaning (去头去尾噪声)、公司名提取等逻辑,premium.json 的数据结构也比较完整,说明团队对数据质量有认知。

### 2. 风险点

#### 2.1 数据质量风险: LLM 补全引入幻觉

**风险等级: 高**

当前 1807 条原始问题中,大量是 partial 或 narrative 类型 (如 "自我介绍2、解释项目中预扣减...")。用 LLM 把这类文本"补全"为标准问答时:

- 答案可能包含事实性错误 (比如把 LoRA 的 rank 说错、把 RAG 的检索阶段和生成阶段搞混)
- 面试官意图推断可能偏离实际 (一个简单的 "CoT 听过吗" 可能被过度解读为考查论文细节)
- 代码示例可能有 bug

**缓解建议**:
- `source_mode` 为 `generated_answer` 的内容必须标记 `confidence` 且前端明显标识
- 对 premium.json 中已有高质量答案的 76 个问题,直接复用,不要让 LLM 重新生成
- 设置 confidence 阈值: < 0.7 的生成内容不进入前端展示,仅存档

#### 2.2 去重聚合的语义相似度阈值

**风险等级: 中**

"RAG 是什么" vs "介绍一下 RAG" vs "RAG 的原理和流程" -- 这三个问题是否应该聚合为一个 canonical_question? 阈值定高了会漏合并 (用户看到重复内容),定低了会错误合并 (丢失问题的细粒度差异)。

**缓解建议**:
- 不要追求完美阈值,采用 **两级策略**: 先用高阈值 (>0.92) 自动合并明确重复,再用中阈值 (0.80-0.92) 生成候选对,人工/LLM 辅助判断
- MVP 阶段只做高阈值自动合并,中阈值的先标记为 `question_variants` 但不合并

#### 2.3 置信度标注的可靠性

**风险等级: 中**

`confidence: 0.86` 这个数值如果由 LLM 自己输出,其可靠性存疑 -- LLM 的 calibration 普遍不佳,自信地输出错误答案时 confidence 也可能给 0.9。

**缓解建议**:
- confidence 不要依赖 LLM 自评,而是用 **规则组合打分**:
  - 问题来源 (valid 类 +0.3, partial 类 +0.15, narrative 类 +0.05)
  - 是否有 premium 匹配 (+0.3)
  - 是否有多个面经佐证 (每增一个 source +0.1, 上限 0.3)
  - LLM 生成答案的结构完整性 (有 keyPoints + codeExample +0.1)
- 最终 confidence = min(上述各项之和, 1.0)

#### 2.4 前端改动范围评估

**风险等级: 低-中**

当前前端结构:
- 7 个 tab 页: Dashboard / QuestionBank / PremiumBank / ExperienceWall / CompanyMap / LeetCodeHub / StudyGuide
- TabId 类型定义在 `types.ts`
- 路由是简单的 tab 切换,没有 react-router

新增 KnowledgeBank 页面需要:
- 修改 `types.ts` 增加 TabId
- 修改 `App.tsx` 增加 tab 和页面
- 新建 `KnowledgeBank.tsx` 页面组件
- 修改 `ExperienceWall.tsx` 和 `QuestionBank.tsx` 添加交叉引用

改动集中且边界清晰,风险可控。主要注意点: 现有 `QuestionBank.tsx` 已经有筛选逻辑 (TAG_OPTIONS / TYPE_OPTIONS / BIG_COMPANIES),新页面应复用相同的筛选 chip 组件而非重写。

### 3. 建议调整

#### 3.1 数据模型补充字段

```diff
{
  "question_id": "cq_00123",
  "normalized_question": "标准问题",
  "interviewer_intent": "面试官意图",
  "category": "RAG",
  "subtype": "系统设计",
  "difficulty": "中等",
  "confidence": 0.86,
  "source_mode": "extracted|rewritten|inferred|generated_answer",
+ "answer_source": "premium|llm_generated|merged",
+ "review_status": "auto|human_verified|flagged",
+ "premium_id": "algo_001",
  "reference_answer": "...",
  "key_points": [],
  "follow_ups": [],
  "common_mistakes": [],
  "source_experiences": [],
  "question_variants": [],
  "companies": [],
- "positions": []
+ "positions": [],
+ "interview_rounds": [],
+ "tags": [],
+ "created_at": "2026-04-02",
+ "updated_at": "2026-04-02"
}
```

补充说明:
- `answer_source`: 区分答案来自 premium 复用、LLM 生成还是多源合并。与 `source_mode` 不同,`source_mode` 描述问题的来源,`answer_source` 描述答案的来源。
- `review_status`: 为后续人工审核预留。MVP 阶段全部为 `auto`。
- `premium_id`: 如果该问题匹配到了 premium.json 中的某道题,记录其 id,方便前端直接拉取 premium 的高质量答案。
- `tags`: 当前 questions.json 里的问题有 tags 字段 (如 `["RAG", "LLM"]`),canonical_question 也应保留。
- `interview_rounds`: 面经中有轮次信息 (一面/二面/HR面),对用户判断问题深度有价值。
- `created_at / updated_at`: 便于增量更新。

#### 3.2 流程合并建议

原方案 6 层可以合并为 **4 步**:

| 原方案 | 建议 | 理由 |
|--------|------|------|
| L1 抓取入库 | 保持 (已完成) | -- |
| L2 切分去噪 + L3 分类 | **合并为"清洗分类"** | 切分和分类可以在同一个脚本中完成,输入一条面经文本,输出分类后的问题列表。现有 ExperienceWall.tsx 中的 `cleanContent` 逻辑可以直接移植到 Python 脚本。 |
| L4 补全增强 | 保持 | 这是唯一需要调 LLM 的环节 |
| L5 去重聚合 + L6 前端产品化 | **拆为"去重聚合"和"前端改造"** | 这两步确实不同,但知识图谱化在 MVP 阶段应跳过 |

#### 3.3 质量控制具体建议

1. **黄金测试集**: 从 76 条 premium 问题中挑选 20 条,作为 pipeline 的端到端验证集。每次跑完 pipeline 后,检查这 20 条是否正确匹配、答案是否被正确复用而非被 LLM 覆盖。
2. **人工抽检机制**: 每批产出的 canonical_questions 中随机抽 10% 人工检查,重点看 `source_mode=generated_answer` 的条目。
3. **前端标识**: 任何 `confidence < 0.8` 或 `source_mode` 包含 `inferred/generated_answer` 的内容,前端必须显示 "AI 生成,仅供参考" 标识。
4. **回退机制**: 如果某个问题的 LLM 补全结果质量不佳,应能回退到只展示原始面经问题文本,而非强行展示低质量答案。

---

## 二、Codex 执行手册

> 以下任务说明可直接交给 Codex 执行。每个任务都是自包含的,注明了输入/输出/技术要求。

### 阶段一: 数据处理 Pipeline

#### 任务 1: 问题清洗与分类脚本

**目标**: 从 experiences.json 中提取所有问题,清洗后按质量分为四类。

**文件位置**:
- 输入: `frontend/public/data/experiences.json`
- 输出: `backend/data/classified_questions.json`
- 脚本: `backend/scripts/classify_questions.py`

**分类规则 (纯规则,不调 LLM)**:

```python
# valid: 完整的技术问题,可以直接作为面试题
# 判定: 包含问号或以"请/如何/什么/为什么/介绍/解释/实现"开头,且长度 > 8 字符
# 示例: "CoT听过吗？啥原理？" -> valid

# partial: 半完整问题,需要上下文才能理解
# 判定: 长度 > 8 但不包含明确的疑问词,或者包含省略号/指代不明
# 示例: "问笔试题目，没做出来的都问了一遍。" -> partial

# narrative: 叙述性描述,本身不是问题但包含面试信息
# 判定: 长度 > 20 且包含叙述性关键词(介绍/讲了/聊了/说了)
# 示例: "挑一个你实习中的让你技术提升最大的点讲一下吧" -> narrative (行为面试题, 实际上也有价值)

# noise: 无意义内容
# 判定: 长度 <= 5, 或者是纯数字/标点, 或者包含抓取噪声词(查看更多/评论/点赞)
# 示例: "自我介绍" -> noise (太泛,无技术价值)
```

**输出格式**:

```json
{
  "metadata": {
    "source_file": "experiences.json",
    "total_raw_questions": 1807,
    "classified_at": "2026-04-02T00:00:00Z",
    "counts": { "valid": 0, "partial": 0, "narrative": 0, "noise": 0 }
  },
  "questions": [
    {
      "raw_id": "q_00001",
      "raw_text": "CoT听过吗？啥原理？",
      "classification": "valid",
      "source_experience_id": 1,
      "source_title": "钉钉AI应用一面",
      "company": "钉钉",
      "position": "AI工程师",
      "question_type": "八股文",
      "tags": ["RAG", "LLM"]
    }
  ]
}
```

**实现要点**:
1. 遍历 experiences.json 中每个 experience 的 `questions` 数组
2. 对每个 question 的 `question` 字段做分类
3. 公司名从 experience 的 `title` 中提取 (可复用 ExperienceWall.tsx 中 KNOWN_COMPANIES 列表)
4. 保留原始 experience 的 id、title、position 信息
5. 去掉 question 文本中的序号前缀 (如 "1." "（1）" 等)
6. 对 narrative 类中实际包含技术问题的 (如行为面试题),标记 `reclassify_candidate: true`

**注意**: `questions.json` 当前为空文件 (0 行),不要使用它作为输入。

---

#### 任务 2: 问题标准化与知识增强脚本

**目标**: 将 valid 和 partial 类问题标准化为 canonical_question,并用 LLM 补全答案。

**文件位置**:
- 输入: `backend/data/classified_questions.json` + `frontend/public/data/premium.json`
- 输出: `backend/data/enriched_questions.json`
- 脚本: `backend/scripts/enrich_questions.py`

**处理流程**:

```
Step 1: Premium 匹配 (不调 LLM)
  - 对每个 valid/partial 问题,用文本相似度匹配 premium.json 中的 76 道题
  - 匹配方式: TF-IDF cosine similarity, 阈值 > 0.65
  - 如果匹配成功: 直接复用 premium 的 detailedAnswer/keyPoints/codeExample
  - 标记 answer_source = "premium", confidence 基础分 +0.6

Step 2: LLM 补全 (仅对未匹配 premium 的问题)
  - 批量调用 LLM API
  - 每批 10 个问题
  - 每批之间间隔 2 秒 (避免 rate limit)
```

**LLM Prompt 模板**:

```
你是一位资深 AI/LLM 面试官和技术专家。请将以下面试问题标准化并提供参考答案。

原始问题: {raw_text}
来源面试: {source_title} ({company}, {position})
问题类型: {question_type}

请输出以下 JSON (不要输出其他内容):
{
  "normalized_question": "标准化后的问题表述 (清晰、完整、无歧义)",
  "interviewer_intent": "面试官考查这个问题的意图 (1-2句)",
  "category": "从以下选择: LLM/大模型, RAG, Agent, 推荐系统, Fine-tuning, RLHF, 多模态, 系统设计, 算法与数据结构, 深度学习, 机器学习, Python基础, C++基础, 数学基础, 工程实践",
  "difficulty": "简单/中等/困难",
  "reference_answer": "详细的参考答案 (300-800字, 结构化)",
  "key_points": ["关键知识点1", "关键知识点2", ...],
  "follow_ups": ["可能的追问1", "可能的追问2"],
  "common_mistakes": ["常见错误1", "常见错误2"]
}

要求:
1. normalized_question 必须是一个独立可理解的问题,不能有指代不明
2. reference_answer 要有深度,包含原理级解释,不能只是表面描述
3. 如果原始问题是 partial 类型,请根据上下文推断完整问题
4. key_points 至少 3 个
5. follow_ups 至少 2 个
```

**批处理策略**:
- 使用 backend 已有的 `backend/ai/client.py` 中的 LLM client
- 实现断点续传: 已处理的问题写入进度文件 `backend/data/.enrich_progress.json`
- 如果脚本中断,重新运行时跳过已处理的问题
- 预估 token 消耗: ~800 valid 问题 x 平均 1500 output tokens = ~120 万 tokens

**输出格式**:

```json
{
  "metadata": {
    "enriched_at": "2026-04-02",
    "total": 0,
    "by_answer_source": { "premium": 0, "llm_generated": 0 },
    "avg_confidence": 0.0
  },
  "questions": [
    {
      "question_id": "cq_00001",
      "raw_id": "q_00001",
      "normalized_question": "...",
      "interviewer_intent": "...",
      "category": "RAG",
      "subtype": "",
      "difficulty": "中等",
      "confidence": 0.86,
      "source_mode": "extracted",
      "answer_source": "premium",
      "review_status": "auto",
      "premium_id": null,
      "reference_answer": "...",
      "key_points": [],
      "follow_ups": [],
      "common_mistakes": [],
      "source_experiences": [{ "id": 1, "title": "钉钉AI应用一面" }],
      "question_variants": [],
      "companies": ["钉钉"],
      "positions": ["AI工程师"],
      "interview_rounds": [],
      "tags": ["RAG", "LLM"],
      "created_at": "2026-04-02",
      "updated_at": "2026-04-02"
    }
  ]
}
```

**Confidence 计算规则** (不依赖 LLM 自评):

```python
def calc_confidence(q):
    score = 0.0
    # 问题来源质量
    if q["classification"] == "valid": score += 0.3
    elif q["classification"] == "partial": score += 0.15
    elif q["classification"] == "narrative": score += 0.05
    # 答案来源
    if q["answer_source"] == "premium": score += 0.3
    elif q["answer_source"] == "llm_generated": score += 0.1
    # 多源佐证
    source_count = len(q["source_experiences"])
    score += min(source_count * 0.1, 0.3)
    # 答案结构完整性
    if q["key_points"] and len(q["key_points"]) >= 3: score += 0.05
    if q["follow_ups"] and len(q["follow_ups"]) >= 2: score += 0.05
    return min(round(score, 2), 1.0)
```

---

#### 任务 3: 去重聚合脚本

**目标**: 将语义相似的问题聚合,生成最终的 canonical_questions 集合。

**文件位置**:
- 输入: `backend/data/enriched_questions.json`
- 输出: `backend/data/canonical_questions.json`
- 脚本: `backend/scripts/deduplicate_questions.py`

**技术方案: TF-IDF + jieba 分词** (不使用 embedding,MVP 阶段够用且无外部依赖)

```python
# 依赖: pip install scikit-learn jieba
import jieba
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# 1. 对所有 normalized_question 做 jieba 分词
# 2. TF-IDF 向量化
# 3. 计算两两 cosine similarity
# 4. 阈值 > 0.85 的视为重复,合并为一组
# 5. 每组中选 confidence 最高的作为主问题,其余作为 question_variants
```

**聚合逻辑**:

```
对每个重复组:
  1. 选 confidence 最高的条目作为 canonical (主记录)
  2. 如果组内有 answer_source="premium" 的条目,优先选它作为主记录
  3. 合并所有条目的:
     - source_experiences: 取并集
     - companies: 取并集
     - positions: 取并集
     - tags: 取并集
     - question_variants: 其他条目的 normalized_question 加入此字段
  4. confidence 重新计算 (因为 source_experiences 增多了)
```

**输出**: 与 enriched_questions.json 相同格式,但数量更少 (预计去重后约 150-250 条 canonical questions)。

**验证检查**:
- 输出数量应 < 输入数量
- 每个 canonical_question 的 question_variants 不应包含自身
- premium 来源的问题不应被非 premium 问题覆盖

---

#### 任务 4: 前端数据生成脚本

**目标**: 将 canonical_questions.json 转换为前端可直接使用的 JSON。

**文件位置**:
- 输入: `backend/data/canonical_questions.json`
- 输出: `frontend/public/data/knowledge_bank.json`
- 脚本: `backend/scripts/generate_frontend_data.py`

**转换逻辑**:

```python
# 1. 过滤: 只保留 confidence >= 0.5 的条目
# 2. 排序: 按 confidence 降序
# 3. 字段裁剪: 去掉 review_status, raw_id 等前端不需要的字段
# 4. 生成统计信息:
#    - 按 category 分组计数
#    - 按 difficulty 分组计数
#    - 按 company 分组计数
#    - 总数
```

**输出格式**:

```json
{
  "metadata": {
    "generated_at": "2026-04-02",
    "total": 0,
    "by_category": {},
    "by_difficulty": {},
    "by_company": {}
  },
  "questions": [
    {
      "question_id": "cq_00001",
      "normalized_question": "...",
      "interviewer_intent": "...",
      "category": "RAG",
      "difficulty": "中等",
      "confidence": 0.86,
      "source_mode": "extracted",
      "answer_source": "premium",
      "reference_answer": "...",
      "key_points": [],
      "follow_ups": [],
      "common_mistakes": [],
      "question_variants": [],
      "companies": ["钉钉"],
      "positions": ["AI工程师"],
      "tags": ["RAG", "LLM"],
      "source_count": 3
    }
  ]
}
```

---

### 阶段二: 前端改造

#### 任务 5: 新增 KnowledgeBank 页面

**文件位置**:
- 新建: `frontend/src/pages/KnowledgeBank.tsx`
- 修改: `frontend/src/types.ts` (添加类型定义和 TabId)
- 修改: `frontend/src/App.tsx` (添加 tab)
- 新建: `frontend/src/hooks/useKnowledgeBank.ts` (数据加载 hook)

**Step 1: 类型定义** -- 修改 `frontend/src/types.ts`

```typescript
// 新增
export interface CanonicalQuestion {
  question_id: string
  normalized_question: string
  interviewer_intent: string
  category: string
  difficulty: string
  confidence: number
  source_mode: string
  answer_source: string
  reference_answer: string
  key_points: string[]
  follow_ups: string[]
  common_mistakes: string[]
  question_variants: string[]
  companies: string[]
  positions: string[]
  tags: string[]
  source_count: number
}

// 修改 TabId, 添加 'knowledge'
export type TabId = 'dashboard' | 'questions' | 'premium' | 'experience'
  | 'companymap' | 'leetcode' | 'guide' | 'knowledge'
```

**Step 2: 数据加载 hook** -- 参考现有 `frontend/src/hooks/useData.ts` 的模式

```typescript
// frontend/src/hooks/useKnowledgeBank.ts
// 仿照 useExperiences / usePremium 的 fetch + cache 模式
// 从 /data/knowledge_bank.json 加载数据
```

**Step 3: 页面组件** -- `frontend/src/pages/KnowledgeBank.tsx`

**UI 需求**:
1. **筛选栏** (复用 QuestionBank.tsx 中的 FilterChip 组件模式):
   - 按 category 筛选: LLM/大模型, RAG, Agent, 系统设计, ...
   - 按 difficulty 筛选: 简单/中等/困难
   - 按 company 筛选: 字节/阿里/腾讯/...
   - 搜索框: 对 normalized_question 做文本搜索
2. **问题卡片列表**:
   - 标题: normalized_question
   - 标签: category + difficulty + companies
   - 展开/折叠: 点击展开显示完整答案
   - "AI 补全" 标识: 当 `answer_source === "llm_generated"` 时显示
   - 置信度指示: confidence >= 0.8 显示绿色, 0.6-0.8 黄色, < 0.6 灰色
3. **答案区域** (展开后):
   - reference_answer (支持 Markdown 渲染)
   - key_points 列表
   - follow_ups 列表 (可点击展开追问链)
   - common_mistakes 列表
   - question_variants (显示为 "相似问法")
   - 来源信息: "来自 N 篇面经" + 公司列表
4. **分页**: 每页 20 条,复用现有分页模式

**样式**: 复用现有的 glass / gradient-text / tag-agent 等 CSS class,保持与其他页面风格一致。

**Step 4: App.tsx 集成**

```typescript
// 在 tabs 数组中添加:
{ id: 'knowledge', label: '知识库', icon: '🧠' }

// 在 tab content 渲染中添加:
{activeTab === 'knowledge' && <KnowledgeBank />}
```

---

#### 任务 6: 面经墙升级

**文件位置**: `frontend/src/pages/ExperienceWall.tsx`

**改动点**:

1. 在面经详情的每个问题旁边添加"查看题解"链接按钮
2. 点击后切换到 KnowledgeBank tab 并搜索该问题
3. 实现: 通过 App.tsx 传入 `onNavigateToKnowledge(question: string)` 回调

**具体修改**:

```typescript
// ExperienceWall.tsx 中显示问题的地方,添加:
<button
  className="text-xs text-primary-light hover:underline ml-2"
  onClick={() => onNavigateToKnowledge?.(q.question)}
>
  查看题解 →
</button>
```

**App.tsx 配合修改**:

```typescript
// 新增状态
const [knowledgeSearchQuery, setKnowledgeSearchQuery] = useState('')

// ExperienceWall 传入回调
<ExperienceWall
  onNavigateToKnowledge={(q) => {
    setKnowledgeSearchQuery(q)
    setActiveTab('knowledge')
  }}
/>

// KnowledgeBank 接收初始搜索词
<KnowledgeBank initialSearch={knowledgeSearchQuery} />
```

---

#### 任务 7: 题库页升级

**文件位置**: `frontend/src/pages/QuestionBank.tsx`

**改动点**:

1. 当某个题库问题匹配到 canonical_question 时,显示 "有标准答案" 徽章
2. 点击展开时,优先显示 canonical_question 的 reference_answer
3. 匹配逻辑: 在 knowledge_bank.json 加载后,用问题文本做前缀匹配或包含匹配

**注意**: QuestionBank 当前的 questions.json 是空文件 (0 行)。需要确认数据来源。如果 questions.json 始终为空,则此任务可推迟,优先确保 KnowledgeBank 页面可用。

---

## 三、MVP 范围建议

### 做什么

| 项目 | 范围 | 预期产出 |
|------|------|----------|
| 数据处理 | 仅处理 LLM/Agent/RAG 相关面经 | 150-200 条 canonical questions |
| LLM 调用 | 仅对 valid 类且未匹配 premium 的问题调 LLM | 约 400-600 次 API 调用 |
| 前端新增 | KnowledgeBank 页面 | 1 个新 tab |
| 前端修改 | ExperienceWall 加"查看题解"链接 | 少量改动 |
| 质量底线 | confidence >= 0.5 才展示, AI 生成标识 | 确保用户知情 |

### 不做什么

| 延后项 | 理由 |
|--------|------|
| 知识图谱可视化 | 需要图数据库和可视化库,MVP 阶段 ROI 低 |
| 学习路径生成 | 依赖知识图谱,且需要用户行为数据 |
| 用户贡献/纠错 | 需要后端服务和用户系统,当前是纯静态站 |
| 全品类覆盖 | 当前数据集中在 AI 方向,扩品类需要更多数据 |
| Embedding 语义搜索 | TF-IDF 在 200 条数据规模下够用,不值得引入向量库 |
| QuestionBank 升级 (任务 7) | questions.json 当前为空,先确认数据来源 |
| partial/narrative 类问题的 LLM 改写 | MVP 先只处理 valid 类,partial 类标记后人工审 |
| 多语言支持 | 当前用户群体为中文 |

### MVP 验收标准

1. 运行 pipeline 脚本后,`knowledge_bank.json` 中有 >= 100 条 canonical questions
2. 其中 >= 20 条的 answer_source 为 "premium" (与精选 76 的匹配)
3. KnowledgeBank 页面可正常加载、筛选、展开答案
4. ExperienceWall 中的问题可以跳转到 KnowledgeBank
5. AI 生成的内容有明确标识

---

## 四、文件结构建议

```
niuke-interview-platform/
├── frontend/
│   ├── public/
│   │   └── data/
│   │       ├── experiences.json          # [已有] 198篇面经原始数据
│   │       ├── premium.json              # [已有] 76条精选题
│   │       ├── questions.json            # [已有] 题库 (当前为空)
│   │       ├── stats.json                # [已有] 统计数据
│   │       ├── leetcode.json             # [已有] LeetCode 数据
│   │       └── knowledge_bank.json       # [新增] 知识库前端数据 (任务4产出)
│   ├── src/
│   │   ├── types.ts                      # [修改] 添加 CanonicalQuestion 类型和 TabId
│   │   ├── App.tsx                       # [修改] 添加 knowledge tab
│   │   ├── hooks/
│   │   │   ├── useData.ts                # [已有] 数据加载 hooks
│   │   │   └── useKnowledgeBank.ts       # [新增] 知识库数据 hook
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx             # [已有] 不改
│   │   │   ├── QuestionBank.tsx          # [已有] MVP不改, 后续升级
│   │   │   ├── PremiumBank.tsx           # [已有] 不改
│   │   │   ├── ExperienceWall.tsx        # [修改] 添加"查看题解"链接
│   │   │   ├── CompanyMap.tsx            # [已有] 不改
│   │   │   ├── LeetCodeHub.tsx           # [已有] 不改
│   │   │   ├── StudyGuide.tsx            # [已有] 不改
│   │   │   └── KnowledgeBank.tsx         # [新增] 知识库页面
│   │   └── components/
│   │       ├── MathText.tsx              # [已有] 不改
│   │       ├── FilterChip.tsx            # [新增] 从 QuestionBank 抽取的可复用筛选组件
│   │       └── ConfidenceBadge.tsx       # [新增] 置信度/AI标识 徽章组件
│   └── ...
├── backend/
│   ├── scripts/                          # [新增目录]
│   │   ├── classify_questions.py         # 任务1: 清洗分类
│   │   ├── enrich_questions.py           # 任务2: 标准化补全
│   │   ├── deduplicate_questions.py      # 任务3: 去重聚合
│   │   ├── generate_frontend_data.py     # 任务4: 前端数据生成
│   │   └── run_pipeline.sh              # 一键运行全部脚本
│   ├── data/                             # [已有目录, 新增文件]
│   │   ├── classified_questions.json     # 任务1 产出
│   │   ├── enriched_questions.json       # 任务2 产出
│   │   ├── canonical_questions.json      # 任务3 产出 (最终数据)
│   │   └── .enrich_progress.json         # 任务2 断点续传进度
│   ├── ai/                               # [已有]
│   │   ├── client.py
│   │   ├── pipeline.py
│   │   └── ...
│   └── ...
└── knowledge-asset-plan.md               # 本文件
```

### 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| Python 脚本 | snake_case, 动词开头 | `classify_questions.py` |
| JSON 数据文件 | snake_case, 名词 | `canonical_questions.json` |
| React 组件 | PascalCase | `KnowledgeBank.tsx` |
| React hooks | camelCase, use 前缀 | `useKnowledgeBank.ts` |
| question_id | `cq_` 前缀 + 5位数字 | `cq_00123` |
| raw_id | `q_` 前缀 + 5位数字 | `q_00001` |

### 执行顺序

```
任务1 (classify) -> 任务2 (enrich) -> 任务3 (deduplicate) -> 任务4 (generate)
                                                                     |
任务5 (KnowledgeBank页面) ← 依赖任务4产出的 knowledge_bank.json      |
任务6 (ExperienceWall升级) ← 依赖任务5完成                           |
任务7 (QuestionBank升级) ← 延后到 MVP 之后                           ↓
```

任务 1-4 是串行的 (每步依赖上一步产出)。任务 5 可以在任务 4 完成后立即开始,也可以用 mock 数据先开发 UI。任务 6 依赖任务 5。任务 7 延后。
