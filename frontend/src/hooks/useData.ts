import { useState, useEffect } from 'react'
import type { Question, PremiumQuestion, Experience, LeetCodeProblem, Stats } from '../types'

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(path)
  return res.json()
}

export function useQuestions() {
  const [data, setData] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchJSON<Question[]>('/data/questions.json').then(d => { setData(d); setLoading(false) })
  }, [])
  return { data, loading }
}

export function usePremium() {
  const [data, setData] = useState<PremiumQuestion[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchJSON<PremiumQuestion[]>('/data/premium.json').then(d => { setData(d); setLoading(false) })
  }, [])
  return { data, loading }
}

export function useExperiences() {
  const [data, setData] = useState<Experience[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchJSON<Experience[]>('/data/experiences.json').then(d => { setData(d); setLoading(false) })
  }, [])
  return { data, loading }
}

export function useLeetCode() {
  const [data, setData] = useState<LeetCodeProblem[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchJSON<LeetCodeProblem[]>('/data/leetcode.json').then(d => { setData(d); setLoading(false) })
  }, [])
  return { data, loading }
}

export function useStats() {
  const [data, setData] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchJSON<Stats>('/data/stats.json').then(d => { setData(d); setLoading(false) })
  }, [])
  return { data, loading }
}
