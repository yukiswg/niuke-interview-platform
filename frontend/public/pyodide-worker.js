importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js')

let pyodide = null

async function init() {
  pyodide = await loadPyodide()
  self.postMessage({ type: 'ready' })
}

self.onmessage = async (e) => {
  if (e.data.type === 'run') {
    const { code, stdin, id } = e.data
    try {
      // 用 exec() 执行用户代码，不要缩进包装
      pyodide.runPython(`
import sys, io
sys.stdin = io.StringIO(${JSON.stringify(stdin)})
_capture_stdout = io.StringIO()
_capture_stderr = io.StringIO()
_old_stdout = sys.stdout
_old_stderr = sys.stderr
sys.stdout = _capture_stdout
sys.stderr = _capture_stderr
`)
      const start = performance.now()
      // exec 用户代码
      await pyodide.runPythonAsync(`
try:
    exec(${JSON.stringify(code)})
except Exception as _e:
    import traceback
    traceback.print_exc(file=sys.stderr)
finally:
    sys.stdout = _old_stdout
    sys.stderr = _old_stderr
`)
      const elapsed = Math.round(performance.now() - start)
      const stdout = pyodide.runPython('_capture_stdout.getvalue()')
      const stderr = pyodide.runPython('_capture_stderr.getvalue()')
      self.postMessage({ type: 'result', id, stdout, stderr, elapsed, error: null })
    } catch (err) {
      self.postMessage({ type: 'result', id, stdout: '', stderr: err.message, elapsed: 0, error: err.message })
    }
  }
}

init()
