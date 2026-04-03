export interface Question {
  id: string
  question: string
  type: string
  company: string
  tags: string[]
  source: string
  isBigCompany: boolean
}

export interface ExperienceQuestion {
  question: string
  question_type: string
  frequency: number
  difficulty: string | null
}

export interface PremiumQuestion {
  id: string
  question: string
  category: string
  difficulty: string
  frequencyScore: number
  sourceCompanies: string[]
  detailedAnswer: string
  keyPoints: string[]
  codeExample: string
  followUpQuestions: string[]
  tips: string
  relatedTopics: string[]
}

export interface Experience {
  id: string
  url: string
  title: string
  company: string
  position: string
  author: string
  interviewDate: string
  result: string
  difficulty: string
  difficultyScore: number | null
  rounds: number
  content: string
  questions: ExperienceQuestion[]
  summary: string
  tags: string[]
  views: number
  likes: number
  scrapedAt: string
}

export interface LeetCodeProblem {
  id: number
  title: string
  titleZh: string
  difficulty: string
  topics: string[]
  hints: string[]
}

export interface Stats {
  lastUpdated: string
  experiences: {
    total: number
    totalQuestions: number
    avgDifficultyScore: number
    byCompany: Record<string, number>
    byDifficulty: Record<string, number>
    byResult: Record<string, number>
    byPosition: Record<string, number>
    topTags: Record<string, number>
    byQuestionType: Record<string, number>
  }
  premium: {
    total: number
    categories: string[]
    byCategory: Record<string, number>
    byDifficulty: Record<string, number>
  }
}

export type TabId = 'dashboard' | 'questions' | 'premium' | 'experience' | 'companymap' | 'leetcode' | 'guide' | 'knowledge'

export interface ACMProblem {
  id: number
  title: string
  titleZh: string
  slug: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  topics: string[]
  description: string
  inputFormat: string
  outputFormat: string
  examples: { input: string; output: string; explanation?: string }[]
  testCases: { input: string; output: string }[]
  template: string
  judge: {
    timeLimit: number
    orderMatters: boolean
    floatTolerance?: number
    multipleAnswers?: boolean
  }
  hints: string[]
  solutionCode: string
}

export interface CanonicalQuestion {
  question_id: string
  normalized_question: string
  interviewer_intent: string
  category: string
  subtype: string
  difficulty: string
  confidence: number
  source_mode: string
  answer_source: string
  reference_answer: string
  key_points: string[]
  follow_ups: string[]
  common_mistakes: string[]
  source_experiences: string[]
  question_variants: string[]
  companies: string[]
  positions: string[]
}
