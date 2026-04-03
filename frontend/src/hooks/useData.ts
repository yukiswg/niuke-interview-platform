import { useState, useEffect, useCallback } from 'react'
import type { Question, PremiumQuestion, Experience, LeetCodeProblem, Stats, CanonicalQuestion } from '../types'

function useFetch<T>(path: string, defaultValue: T) {
  const [data, setData] = useState<T>(defaultValue)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(() => {
    setLoading(true)
    setError(null)
    fetch(path)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        return res.json()
      })
      .then((d: T) => {
        setData(d)
        setLoading(false)
      })
      .catch((err: Error) => {
        setError(err.message)
        setLoading(false)
      })
  }, [path])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const retry = useCallback(() => {
    fetchData()
  }, [fetchData])

  return { data, loading, error, retry }
}

export function useQuestions() {
  return useFetch<Question[]>('/data/questions.json', [])
}

export function usePremium() {
  return useFetch<PremiumQuestion[]>('/data/premium.json', [])
}

export function useExperiences() {
  return useFetch<Experience[]>('/data/experiences.json', [])
}

export function useLeetCode() {
  return useFetch<LeetCodeProblem[]>('/data/leetcode.json', [])
}

export function useStats() {
  return useFetch<Stats | null>('/data/stats.json', null)
}

export function useProblemIndex() {
  return useFetch<{ id: number; slug: string; title: string; titleZh: string; difficulty: string; topics: string[] }[]>('/data/problems/index.json', [])
}

export function useCanonicalQuestions() {
  return useFetch<CanonicalQuestion[]>('/data/knowledge/canonical_questions.json', [])
}
