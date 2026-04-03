import { useState, useEffect, useRef, useCallback } from 'react'

interface RunResult {
  stdout: string
  stderr: string
  error: string | null
  elapsed: number
  timedOut: boolean
}

export function usePyodide() {
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const workerRef = useRef<Worker | null>(null)
  const idCounter = useRef(0)
  const pendingRef = useRef<Map<number, { resolve: (r: RunResult) => void; timer: ReturnType<typeof setTimeout> }>>(new Map())

  const createWorker = useCallback(() => {
    const w = new Worker('/pyodide-worker.js')
    w.onmessage = (e: MessageEvent) => {
      if (e.data.type === 'ready') {
        setReady(true)
        setLoading(false)
      } else if (e.data.type === 'result') {
        const pending = pendingRef.current.get(e.data.id)
        if (pending) {
          clearTimeout(pending.timer)
          pendingRef.current.delete(e.data.id)
          pending.resolve({
            stdout: e.data.stdout,
            stderr: e.data.stderr,
            error: e.data.error,
            elapsed: e.data.elapsed,
            timedOut: false,
          })
        }
      }
    }
    workerRef.current = w
  }, [])

  useEffect(() => {
    createWorker()
    return () => { workerRef.current?.terminate() }
  }, [createWorker])

  const run = useCallback((code: string, stdin: string, timeLimit = 5000): Promise<RunResult> => {
    return new Promise((resolve) => {
      if (!workerRef.current || !ready) {
        resolve({ stdout: '', stderr: 'Pyodide 尚未加载完成', error: 'not ready', elapsed: 0, timedOut: false })
        return
      }
      const id = ++idCounter.current
      const timer = setTimeout(() => {
        pendingRef.current.delete(id)
        // TLE: terminate and recreate worker
        workerRef.current?.terminate()
        setReady(false)
        setLoading(true)
        createWorker()
        resolve({ stdout: '', stderr: '超出时间限制', error: 'TLE', elapsed: timeLimit, timedOut: true })
      }, timeLimit)
      pendingRef.current.set(id, { resolve, timer })
      workerRef.current.postMessage({ type: 'run', code, stdin, id })
    })
  }, [ready, createWorker])

  return { ready, loading, run }
}
