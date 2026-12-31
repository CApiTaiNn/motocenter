/**
 * Renders the home hero film, frame by frame, from the 3D scene.
 *
 * Needs the dev server on http://localhost:3000 and google-chrome-stable.
 * Usage: node scripts/render-hero-video.cjs <outDir> <width> <height> [track.json]
 * Each frame is the average of several renders, spread over the shutter time
 * (motion blur) and over the lens (background blur). Frames are written as
 * JPEG for ffmpeg. The track file says where the leading rider is on screen in
 * each frame, so the page can hang figures on the bike.
 */
const WebSocket = require('ws')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const [outDir, width, height, trackFile] = process.argv.slice(2)
const W = Number(width)
const H = Number(height)
const FPS = 30
// Rendered larger than the output, then scaled down: smooth edges.
const SUPERSAMPLE = Number(process.env.SUPERSAMPLE || 1.5)
// Renders averaged into one frame, over half the frame time (180° shutter).
const SUBFRAMES = Number(process.env.SUBFRAMES || 24)
const PORT = 9555
const GPU = process.env.SOFTWARE
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  fs.mkdirSync(outDir, { recursive: true })
  const chrome = spawn(
    'google-chrome-stable',
    ['--headless=new', '--no-sandbox', ...GPU, `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${path.join(outDir, '.profile')}`, '--window-size=1280,800', 'about:blank'],
    { stdio: 'ignore' }
  )
  try {
    await sleep(2500)
    const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
    const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl)
    await new Promise((r) => ws.on('open', r))
    let id = 0
    const pending = new Map()
    ws.on('message', (m) => {
      const d = JSON.parse(m)
      if (pending.has(d.id)) {
        pending.get(d.id)(d)
        pending.delete(d.id)
      }
    })
    const send = (method, params = {}) =>
      new Promise((r) => {
        pending.set(++id, r)
        ws.send(JSON.stringify({ id, method, params }))
      })
    const run = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (res.result.exceptionDetails) {
        throw new Error(res.result.exceptionDetails.exception?.description || 'page error')
      }
      return res.result.result.value
    }

    // Reduced motion keeps the page from playing its own film, which would
    // compete for the graphics card.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    // The page must be hydrated for the scene factory to be exposed.
    for (let tries = 0; tries < 10; tries++) {
      await send('Page.navigate', { url: 'http://localhost:3000/' })
      await sleep(8000)
      if (await run('typeof window.__createHeroBikeScene === "function"')) break
      if (tries === 9) throw new Error('The home page did not load')
    }

    const info = await run(`(async () => {
      const gl = document.createElement('canvas')
      gl.style.cssText = 'position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:-1'
      document.body.appendChild(gl)
      const scene = await window.__createHeroBikeScene(gl, { animate: false, film: { pixelRatio: ${SUPERSAMPLE} } })
      const out = document.createElement('canvas')
      out.width = ${W}; out.height = ${H}
      const ctx = out.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      window.__film = async (frame) => {
        const t = frame / ${FPS}
        let first = null
        for (let i = 0; i < ${SUBFRAMES}; i++) {
          // Points spread evenly over the lens disc.
          const r = Math.sqrt((i + 0.5) / ${SUBFRAMES})
          const a = i * 2.39996
          const state = scene.renderAt(t + (i / ${SUBFRAMES}) * (0.5 / ${FPS}), [Math.cos(a) * r, Math.sin(a) * r])
          first = first || state
          ctx.globalAlpha = 1 / (i + 1)
          ctx.drawImage(gl, 0, 0, ${W}, ${H})
        }
        const fade = first.fade
        // The cut to black is part of the picture.
        ctx.globalAlpha = 1 - fade
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, ${W}, ${H})
        return { image: out.toDataURL('image/jpeg', 0.98), track: [first.x, first.y, fade] }
      }
      const dbg = gl.getContext('webgl2') || gl.getContext('webgl')
      const ext = dbg.getExtension('WEBGL_debug_renderer_info')
      return { frames: Math.round(scene.loopSeconds * ${FPS}), size: [gl.width, gl.height], gpu: ext ? dbg.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown' }
    })()`)
    const total = Math.min(info.frames, Number(process.env.FRAMES) || info.frames)
    const track = []
    process.stdout.write(`render ${info.size.join("x")} on ${info.gpu}, ${total} frames\n`)

    const started = Date.now()
    // START and STEP render a few frames only, to check a setting.
    const step = Number(process.env.STEP || 1)
    for (let frame = Number(process.env.START || 0); frame < total; frame += step) {
      const { image: data, track: at } = await run(`window.__film(${frame})`)
      track.push(at.map((n) => Math.round(n * 1000) / 1000))
      fs.writeFileSync(
        path.join(outDir, `f_${String(frame).padStart(4, '0')}.jpg`),
        Buffer.from(data.split(',')[1], 'base64')
      )
      if (frame % 30 === 29 || frame === total - 1) {
        const perFrame = (Date.now() - started) / (frame + 1) / 1000
        process.stdout.write(`frame ${frame + 1}/${total}, ${perFrame.toFixed(2)} s per frame\n`)
      }
    }
    if (trackFile) fs.writeFileSync(trackFile, JSON.stringify({ fps: FPS, frames: track }))
    ws.close()
  } finally {
    chrome.kill()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
