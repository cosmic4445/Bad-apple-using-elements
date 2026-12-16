(() => {
  const make = (tag, css, parent) => {
    const el = document.createElement(tag)
    el.style.cssText = css
    parent?.append(el)
    return el
  }

  const root = make('div', 'position:fixed;inset:0;z-index:2147483647;background:#000;display:grid;place-items:center', document.documentElement)
  const stage = make('div', 'position:relative;isolation:isolate;overflow:hidden', root)
  const wall = make('canvas', 'position:absolute;inset:0;width:100%;height:100%', stage)
  const video = make('video', 'position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:screen;pointer-events:none;filter:grayscale(1) contrast(1.4)', stage)
  const button = make('button', 'position:absolute;padding:12px 20px;font:16px sans-serif;background:#000;color:#fff;border:1px solid #fff;cursor:pointer', root)
  button.textContent = 'load from github'
  const ctx = wall.getContext('2d')
  let url, frame

  const fit = () => {
    if (!video.videoWidth) return
    const ratio = video.videoWidth / video.videoHeight
    const width = Math.min(innerWidth, innerHeight * ratio)
    stage.style.width = width + 'px'
    stage.style.height = width / ratio + 'px'
    wall.width = width
    wall.height = width / ratio
  }

  const draw = () => {
    const clips = [...document.querySelectorAll('video')].filter(v => v !== video && v.readyState > 1)
    clips.forEach(v => {
      v.muted = true
      if (v.paused) v.play().catch(() => {})
    })
    const sources = [...clips, ...[...document.images].filter(i => i.complete && i.naturalWidth > 100 && i.naturalHeight > 100)]
    ctx.clearRect(0, 0, wall.width, wall.height)
    if (sources.length) {
      const cols = Math.max(4, Math.ceil(Math.sqrt(sources.length * wall.width / wall.height * 16 / 9)))
      const w = wall.width / cols, h = w * 16 / 9
      for (let i = 0; i < cols * Math.ceil(wall.height / h); i++) {
        const source = sources[i % sources.length]
        const sw = source.videoWidth || source.naturalWidth
        const sh = source.videoHeight || source.naturalHeight
        const scale = Math.max(w / sw, h / sh)
        ctx.drawImage(source, (sw - w / scale) / 2, (sh - h / scale) / 2, w / scale, h / scale, i % cols * w, Math.floor(i / cols) * h, w - 1, h - 1)
      }
    }
    frame = requestAnimationFrame(draw)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    video.pause()
    URL.revokeObjectURL(url)
    root.remove()
    removeEventListener('keydown', keys, true)
    removeEventListener('resize', fit)
  }

  const controls = {
    ' ': () => video.paused ? video.play() : video.pause(),
    arrowleft: () => video.currentTime -= 5,
    arrowright: () => video.currentTime += 5,
    m: () => video.muted = !video.muted,
    i: () => video.style.filter = video.style.filter.includes('invert') ? 'grayscale(1) contrast(1.4)' : 'grayscale(1) invert(1) contrast(1.4)'
  }

  const keys = e => {
    const key = e.key.toLowerCase()
    if (key === 'escape') return stop()
    if (!url || !controls[key] || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    controls[key]()
  }

  const play = blob => {
    url = URL.createObjectURL(new Blob([blob], { type: 'video/mp4' }))
    video.src = url
    video.onended = stop
    video.onloadedmetadata = fit
    video.onerror = () => {
      console.log('could not play that video')
      stop()
    }
    button.remove()
    draw()
  }

  const usePicker = () => {
    const input = make('input')
    input.type = 'file'
    input.accept = 'video/*'
    input.onchange = () => input.files[0] && play(input.files[0])
    button.textContent = 'link blocked, pick the downloaded mp4'
    button.onclick = () => input.click()
    button.disabled = false
  }

  button.onclick = async () => {
    const address = prompt('paste the github link to a bad apple mp4')
    if (!address) return
    const raw = address.trim().replace(/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//, 'raw.githubusercontent.com/$1/')
    button.disabled = true
    try {
      const response = await fetch(raw)
      if (!response.ok) throw response.status
      const blob = await response.blob()
      if (root.isConnected) play(blob)
    } catch {
      usePicker()
    }
  }

  addEventListener('keydown', keys, true)
  addEventListener('resize', fit)
})()
