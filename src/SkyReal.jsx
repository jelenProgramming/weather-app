import { useEffect, useRef } from 'react'

const WET = new Set(['rain', 'drizzle', 'thunder'])
const MAX_PIXELS = 1650000

const GRAD = {
  clear: { day: ['#124a92', '#2f78c4', '#6aa7dd', '#bcdcf2', '#e9eff0'], night: ['#070d20', '#0f1a3a', '#1d2b52', '#334266'] },
  partly: { day: ['#1b56a2', '#4488ce', '#84b5e0', '#cde1f2', '#e6edf0'], night: ['#0a122c', '#152347', '#263762', '#3d4e76'] },
  clouds: { day: ['#5b6f82', '#7e91a3', '#a9bac8', '#cfd9e2'], night: ['#121926', '#202c3d', '#35455a'] },
  fog: { day: ['#95a0a9', '#b3bcc4', '#d2d8dd', '#e3e7eb'], night: ['#181f27', '#28313b', '#3d4752'] },
  drizzle: { day: ['#505e6b', '#6d7c89', '#929fab', '#b1bcc6'], night: ['#0e141b', '#1a242f', '#2d3844'] },
  rain: { day: ['#222a32', '#36444f', '#53626e', '#76828d'], night: ['#090e15', '#141c26', '#26313d', '#384451'] },
  snow: { day: ['#5c6c7e', '#8497aa', '#b6c6d4', '#dce6ee'], night: ['#182432', '#2b3e52', '#445d77'] },
  thunder: { day: ['#242931', '#353c47', '#4e5561', '#6a727e'], night: ['#070a0f', '#11151c', '#1e242d'] },
}

const CLOUD_CFG = {
  clear: { set: 'day', opDay: 0.24, opNight: 0.14, y: 0.02, h: 0.42 },
  partly: { set: 'day', opDay: 0.58, opNight: 0.26, y: 0.0, h: 0.56 },
  clouds: { set: 'day', opDay: 0.84, opNight: 0.36, y: -0.04, h: 0.72 },
  fog: { set: 'dusk', opDay: 0.48, opNight: 0.24, y: 0.06, h: 0.74 },
  drizzle: { set: 'dusk', opDay: 0.78, opNight: 0.36, y: -0.04, h: 0.76 },
  rain: { set: 'dusk', opDay: 0.86, opNight: 0.4, y: -0.05, h: 0.8 },
  snow: { set: 'day', opDay: 0.7, opNight: 0.32, y: -0.02, h: 0.7 },
  thunder: { set: 'dusk', opDay: 0.9, opNight: 0.42, y: -0.06, h: 0.82 },
}

const TEX_URLS = {
  day: ['/clouds/day-1.webp', '/clouds/day-2.webp', '/clouds/day-3.webp'],
  dusk: ['/clouds/dusk-1.webp', '/clouds/dusk-2.webp', '/clouds/dusk-3.webp'],
}

const imgCache = new Map()

function loadTexture(url, onLoad) {
  let entry = imgCache.get(url)
  if (!entry) {
    const img = new Image()
    img.decoding = 'async'
    entry = { img, ready: false, listeners: new Set() }
    img.onload = () => {
      entry.ready = true
      entry.listeners.forEach(fn => fn())
      entry.listeners.clear()
    }
    img.src = url
    imgCache.set(url, entry)
  }
  if (!entry.ready && onLoad) entry.listeners.add(onLoad)
  return entry
}

const rnd = (a, b) => a + Math.random() * (b - a)

function makeParticles(cat, day, heavy) {
  const wet = WET.has(cat)
  const clearish = cat === 'clear' || cat === 'partly'

  const stars = !day && clearish
    ? Array.from({ length: 115 }, () => ({
        x: Math.random(),
        y: Math.random() * 0.62,
        r: rnd(0.45, 1.45),
        base: rnd(0.32, 0.95),
        speed: rnd(0.8, 2.4),
        phase: rnd(0, Math.PI * 2),
      }))
    : []

  const drops = wet
    ? Array.from({ length: Math.round(75 + heavy * 85) }, () => ({
        x: Math.random(),
        y: Math.random(),
        len: rnd(cat === 'drizzle' ? 10 : 18, cat === 'drizzle' ? 18 : 38),
        speed: rnd(cat === 'drizzle' ? 0.55 : 1.05, cat === 'drizzle' ? 0.85 : 1.55),
        alpha: rnd(0.12, 0.36),
        w: rnd(0.8, 1.5),
      }))
    : []

  const flakes = cat === 'snow'
    ? Array.from({ length: 90 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: rnd(1.1, 3.1),
        speed: rnd(0.055, 0.13),
        sway: rnd(0.008, 0.022),
        phase: rnd(0, Math.PI * 2),
        alpha: rnd(0.45, 0.92),
      }))
    : []

  const mist = cat === 'fog'
    ? Array.from({ length: 5 }, (_, i) => ({
        x: i * 0.28,
        y: 0.24 + i * 0.15,
        rx: rnd(0.45, 0.72),
        ry: rnd(0.11, 0.19),
        speed: (i % 2 === 0 ? 1 : -1) * rnd(0.006, 0.014),
        alpha: rnd(0.14, 0.26),
      }))
    : []

  return { stars, drops, flakes, mist }
}

export default function SkyReal({ weather }) {
  const ref = useRef(null)
  const cat = weather?.category || 'clouds'
  const day = weather?.isDay ?? true
  const wind = weather?.windKph ?? 8
  const precip = weather?.precip ?? 0

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const ac = new AbortController()
    const { signal } = ac
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = mql.matches

    const tod = day ? 'day' : 'night'
    const stops = (GRAD[cat] || GRAD.clouds)[tod]
    const cfg = CLOUD_CFG[cat] || CLOUD_CFG.clouds
    const texSet = day ? cfg.set : 'dusk'
    const wet = WET.has(cat)
    const clearish = cat === 'clear' || cat === 'partly'
    const heavy = Math.min(1, precip / 5)
    const windFactor = Math.max(0.4, Math.min(2.6, 0.55 + wind * 0.04))
    const slant = Math.min(22, 5 + wind * 0.35)

    const particles = makeParticles(cat, day, heavy)
    const state = {
      w: 0,
      h: 0,
      dpr: 1,
      t: 0,
      flash: 0,
      nextFlash: rnd(4.5, 10),
      raf: 0,
      lastTs: 0,
    }

    const scheduleStatic = () => {
      if (reduced || document.hidden) draw(0)
    }
    const textures = TEX_URLS[texSet].map(url => loadTexture(url, scheduleStatic))

    function resize() {
      const rect = canvas.getBoundingClientRect()
      const w = Math.max(1, Math.round(rect.width || window.innerWidth))
      const h = Math.max(1, Math.round(rect.height || window.innerHeight))
      let dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (w * dpr * h * dpr > MAX_PIXELS) {
        dpr = Math.sqrt(MAX_PIXELS / (w * h))
      }
      state.w = w
      state.h = h
      state.dpr = dpr
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(0)
    }

    function drawGradient(w, h) {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }

    function drawCelestial(w, h, t) {
      if (!clearish) return
      const cx = w * 0.76
      const cy = h * 0.22
      if (day) {
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w, h) * 0.42)
        glow.addColorStop(0, 'rgba(255, 253, 240, 0.92)')
        glow.addColorStop(0.14, 'rgba(255, 245, 214, 0.56)')
        glow.addColorStop(0.45, 'rgba(255, 232, 178, 0.16)')
        glow.addColorStop(1, 'rgba(255, 232, 178, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, w, h)
      } else {
        ctx.fillStyle = '#ffffff'
        for (const s of particles.stars) {
          const tw = 0.6 + 0.4 * Math.sin(t * s.speed + s.phase)
          ctx.globalAlpha = s.base * tw
          ctx.beginPath()
          ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1

        const halo = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.min(w, h) * 0.24)
        halo.addColorStop(0, 'rgba(232, 240, 255, 0.52)')
        halo.addColorStop(0.35, 'rgba(204, 218, 248, 0.16)')
        halo.addColorStop(1, 'rgba(204, 218, 248, 0)')
        ctx.fillStyle = halo
        ctx.fillRect(0, 0, w, h)

        ctx.fillStyle = '#eff3ff'
        ctx.beginPath()
        ctx.arc(cx, cy, 24, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    function drawClouds(w, h, t) {
      const baseOp = day ? cfg.opDay : cfg.opNight
      const layerSpecs = [
        { idx: 0, speed: 5.5, yOff: 0, hScale: 1.0, op: 0.72 },
        { idx: 1, speed: 9.5, yOff: 0.05, hScale: 0.92, op: 0.85 },
        { idx: 2, speed: 14.5, yOff: 0.11, hScale: 0.82, op: 0.62 },
      ]

      for (const layer of layerSpecs) {
        const entry = textures[layer.idx]
        if (!entry?.ready || !entry.img.naturalWidth) continue
        const img = entry.img
        const drawH = Math.max(220, h * cfg.h * layer.hScale)
        const drawW = Math.max(drawH * (img.naturalWidth / img.naturalHeight), w * 1.03)
        const y = h * (cfg.y + layer.yOff)
        const drift = (t * layer.speed * windFactor) % drawW
        let x = -drift
        if (x > 0) x -= drawW

        ctx.globalAlpha = Math.min(1, baseOp * layer.op)
        while (x < w) {
          const x0 = Math.round(x)
          ctx.drawImage(img, x0, y, Math.round(x + drawW) - x0, drawH)
          x += drawW
        }
      }
      ctx.globalAlpha = 1

      if (!day) {
        ctx.fillStyle = 'rgba(8, 14, 26, 0.34)'
        ctx.fillRect(0, 0, w, h)
      }
    }

    function drawMist(w, h, t) {
      if (cat !== 'fog') return
      const col = day ? '234, 239, 244' : '116, 130, 148'
      for (const m of particles.mist) {
        const cx = (((m.x + t * m.speed) % 1.4) + 1.4) % 1.4 - 0.2
        const x = cx * w
        const y = m.y * h
        const rx = m.rx * w
        const ry = m.ry * h
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(1, ry / rx)
        const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx)
        g.addColorStop(0, `rgba(${col}, ${m.alpha})`)
        g.addColorStop(0.6, `rgba(${col}, ${m.alpha * 0.45})`)
        g.addColorStop(1, `rgba(${col}, 0)`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    function drawPrecip(w, h, dt) {
      if (wet) {
        ctx.strokeStyle = day ? '#dce7f2' : '#aebccf'
        ctx.lineCap = 'round'
        for (const d of particles.drops) {
          if (dt > 0) {
            d.y += d.speed * dt
            d.x += (slant / Math.max(w, 320)) * d.speed * dt * 2.4
            if (d.y > 1.08) { d.y -= 1.16; d.x = Math.random() }
            if (d.x > 1.08) d.x -= 1.16
          }
          const px = d.x * w
          const py = d.y * h
          ctx.globalAlpha = d.alpha
          ctx.lineWidth = d.w
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.lineTo(px + slant * (d.len / 28), py + d.len)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      } else if (cat === 'snow') {
        ctx.fillStyle = '#ffffff'
        for (const f of particles.flakes) {
          if (dt > 0) {
            f.y += f.speed * dt
            f.x += Math.sin(state.t * 0.9 + f.phase) * f.sway * dt
            if (f.y > 1.04) { f.y = -0.04; f.x = Math.random() }
            if (f.x < -0.04) f.x += 1.08
            if (f.x > 1.04) f.x -= 1.08
          }
          ctx.globalAlpha = f.alpha
          ctx.beginPath()
          ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
    }

    function drawThunder(w, h, dt) {
      if (cat !== 'thunder' || reduced) return
      if (dt > 0) {
        state.nextFlash -= dt
        if (state.nextFlash <= 0) {
          state.flash = 0.62
          state.nextFlash = rnd(6, 13)
        }
        if (state.flash > 0) {
          state.flash = Math.max(0, state.flash - dt * 2.8)
        }
      }
      if (state.flash > 0.01) {
        ctx.fillStyle = `rgba(226, 236, 255, ${state.flash * 0.55})`
        ctx.fillRect(0, 0, w, h)
      }
    }

    function drawAtmosphere(w, h) {
      if (wet) {
        const g = ctx.createLinearGradient(0, h * 0.72, 0, h)
        g.addColorStop(0, 'rgba(10, 15, 22, 0)')
        g.addColorStop(1, 'rgba(10, 15, 22, 0.36)')
        ctx.fillStyle = g
        ctx.fillRect(0, h * 0.72, w, h * 0.28)
      }
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.32, w * 0.5, h * 0.45, Math.max(w, h) * 0.85)
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vig.addColorStop(1, day && !wet ? 'rgba(12, 28, 50, 0.2)' : 'rgba(0, 0, 0, 0.36)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, h)
    }

    function draw(dt) {
      const { w, h } = state
      if (!w || !h) return
      state.t += dt
      drawGradient(w, h)
      drawCelestial(w, h, state.t)
      drawClouds(w, h, state.t)
      drawMist(w, h, state.t)
      drawPrecip(w, h, dt)
      drawThunder(w, h, dt)
      drawAtmosphere(w, h)
    }

    function tick(ts) {
      state.raf = 0
      if (reduced || document.hidden) return
      const dt = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0
      state.lastTs = ts
      draw(dt)
      state.raf = requestAnimationFrame(tick)
    }

    function start() {
      if (reduced || document.hidden || state.raf) return
      state.lastTs = 0
      state.raf = requestAnimationFrame(tick)
    }

    function stop() {
      if (state.raf) {
        cancelAnimationFrame(state.raf)
        state.raf = 0
      }
    }

    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop()
      else start()
    }, { signal })

    mql.addEventListener('change', e => {
      reduced = e.matches
      if (reduced) { stop(); draw(0) }
      else start()
    }, { signal })

    resize()
    start()

    return () => {
      stop()
      ro.disconnect()
      ac.abort()
      for (const entry of textures) {
        entry.listeners.delete(scheduleStatic)
      }
    }
  }, [cat, day, wind, precip])

  return <canvas ref={ref} className="sky" aria-hidden="true" />
}
