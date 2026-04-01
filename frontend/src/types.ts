export interface Question {
  id: string
  question: string
  type: string
  company: string
  tags: string[]
  source: string
  isBigCompany: boolean
}

export interface PremiumQuestion {
  id: string
  question: string
  category: string
  subcategory: string
  difficulty: string
  frequencyScore: number
  companies: string[]
  answer: string
  keyPoints: string[]
  followUps: string[]
  codeExample: string
  tips: string
  relatedTopics: string[]
}

export interface Experience {
  id: string
  title: string
  company: string
  position: string
  result: string
  difficulty: string
  rounds: number
  questions: string[]
  summary: string
  views: number
  likes: number
  date: string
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
  totalQuestions: number
  totalPremium: number
  totalExperiences: number
  totalLeetCode: number
  tagDistribution: Record<string, number>
  companyDistribution: Record<string, number>
  typeDistribution: Record<string, number>
  categories: string[]
}

export type TabId = 'dashboard' | 'questions' | 'premium' | 'experience' | 'leetcode' | 'guide'
