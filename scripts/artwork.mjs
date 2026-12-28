import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const URL_ = process.env.ARTWORK_URL ?? 'http://127.0.0.1:5173/'
async function capture() {
  const cache = join(homedir(), 'Library/Caches/ms-playwright')
  const BIN = [
    process.env.CHROME_BIN,
    ...(existsSync(cache)
      ? readdirSync(cache)
          .filter((d) => d.startsWith('chromium_headless_shell-'))
          .map((d) => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))
      : []),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => p && existsSync(p))
  if (!BIN) throw new Error('No Chrome found: set CHROME_BIN')
  const profile = mkdtempSync(join(tmpdir(), 'artwork-')),
    portFile = join(profile, 'DevToolsActivePort')
  const chrome = spawn(
    BIN,
    [
      '--headless',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--hide-scrollbars',
      '--mute-audio',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  try {
    for (let t = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); t++) {
      if (t > 100) throw new Error('Chrome did not start')
      await sleep(100)
    }
    const port = readFileSync(portFile, 'utf8').split('\n')[0]
    const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((res, rej) => {
      ws.onopen = res
      ws.onerror = rej
    })
    let id = 0
    const pending = new Map()
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data),
        call = pending.get(msg.id)
      if (!call) return
      pending.delete(msg.id)
      msg.error ? call.rej(new Error(msg.error.message)) : call.res(msg.result)
    }
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const n = ++id
        pending.set(n, { res, rej })
        ws.send(JSON.stringify({ id: n, method, params }))
      })
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    }
    const open = async (url, width, height, scale = 1, transparent = false) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
      await send(
        'Emulation.setDefaultBackgroundColorOverride',
        transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {},
      )
      await send('Page.navigate', { url })
      await sleep(500)
    }
    const shot = async (file, options = {}) => {
      writeFileSync(
        join(ROOT, file),
        Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...options })).data, 'base64'),
      )
      console.log(file)
    }
    await send('Page.enable')
    await open(URL_, 1200, 630, 2)
    for (let attempt = 0; !(await run("document.querySelector('#splash.done') !== null")); attempt++) {
      if (attempt > 150) throw Error('Start the game with npm run dev before capturing the card.')
      await sleep(100)
    }
    await run("document.querySelectorAll('#home,nav,.shade').forEach(el=>el.hidden=true)")
    await sleep(500)
    await shot('brand/scene.png')
    ws.close()
  } finally {
    chrome.kill('SIGKILL')
    rmSync(profile, { recursive: true, force: true, maxRetries: 4 })
  }
}

execFileSync('sh', ['scripts/marks.sh'])
const file = process.argv[2]
if (!file) await capture()
const tagline = execFileSync('rsvg-convert', ['-w', '972', 'brand/tagline.svg'])
execFileSync(
  'magick',
  [
    file || 'brand/scene.png',
    '-resize',
    '2400x1260!',
    '(',
    '-size',
    '1260x2400',
    'gradient:#1812248c-#18122400',
    '-rotate',
    '-90',
    ')',
    '-compose',
    'over',
    '-composite',
    '(',
    'public/assets/ui/logo.webp',
    '-resize',
    '1100x',
    ')',
    '-geometry',
    '+92+255',
    '-composite',
    'png:-',
    '-geometry',
    '+148+881',
    '-composite',
    '-resize',
    '1200x630!',
    '-quality',
    '88',
    'public/assets/img/og-image.jpg',
  ],
  { input: tagline },
)
