export interface JudgeConfig {
  timeLimit: number
  orderMatters: boolean
  floatTolerance?: number
  multipleAnswers?: boolean
}

export interface TestCase {
  input: string
  output: string
}

export interface JudgeResult {
  status: 'AC' | 'WA' | 'RE' | 'TLE'
  passedCount: number
  totalCount: number
  failedCase?: { index: number; input: string; expected: string; actual: string }
  error?: string
  totalElapsed: number
}

type RunFn = (code: string, stdin: string, timeLimit: number) => Promise<{
  stdout: string; stderr: string; error: string | null; elapsed: number; timedOut: boolean
}>

function normalizeOutput(s: string): string {
  return s.trim().replace(/\r\n/g, '\n')
}

export function compareOutput(actual: string, expected: string, config: JudgeConfig): boolean {
  const a = normalizeOutput(actual)
  const e = normalizeOutput(expected)

  if (a === e) return true

  if (config.floatTolerance !== undefined) {
    const aNum = parseFloat(a)
    const eNum = parseFloat(e)
    if (!isNaN(aNum) && !isNaN(eNum) && Math.abs(aNum - eNum) < config.floatTolerance) return true
  }

  if (!config.orderMatters) {
    const aLines = a.split('\n').map(l => l.trim()).filter(Boolean).sort()
    const eLines = e.split('\n').map(l => l.trim()).filter(Boolean).sort()
    if (aLines.length === eLines.length && aLines.every((line, i) => {
      const aParts = line.split(/\s+/).sort()
      const eParts = eLines[i].split(/\s+/).sort()
      return aParts.join(' ') === eParts.join(' ')
    })) return true
  }

  return false
}

export async function judgeSubmission(
  testCases: TestCase[],
  userCode: string,
  config: JudgeConfig,
  runFn: RunFn
): Promise<JudgeResult> {
  let totalElapsed = 0

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i]
    const result = await runFn(userCode, tc.input, config.timeLimit)
    totalElapsed += result.elapsed

    if (result.timedOut) {
      return { status: 'TLE', passedCount: i, totalCount: testCases.length, totalElapsed, error: '超出时间限制' }
    }

    if (result.error || result.stderr) {
      return {
        status: 'RE',
        passedCount: i,
        totalCount: testCases.length,
        totalElapsed,
        error: result.stderr || result.error || '运行时错误',
        failedCase: { index: i, input: tc.input, expected: tc.output, actual: result.stderr || '' }
      }
    }

    if (!compareOutput(result.stdout, tc.output, config)) {
      return {
        status: 'WA',
        passedCount: i,
        totalCount: testCases.length,
        totalElapsed,
        failedCase: { index: i, input: tc.input, expected: tc.output, actual: result.stdout.trim() }
      }
    }
  }

  return { status: 'AC', passedCount: testCases.length, totalCount: testCases.length, totalElapsed }
}
