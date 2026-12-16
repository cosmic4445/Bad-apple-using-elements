(() => {
  let cols, rows, url, media, width, height, count, frame
  let invert = false, colour = false
  const tiktok = location.hostname.endsWith('tiktok.com')
  const picks = tiktok ? 'img' : 'img,svg,button,a,h1,h2,h3,input,label,li,p,span,td'
  const props = ['color', 'background-color', 'background-image', 'background-size', 'border', 'border-radius', 'font', 'fill', 'stroke', 'text-transform', 'object-fit', 'padding']
  const make = (tag, css, parent) => {
    const el = document.createElement(tag)
    el.style.cssText = css
    parent?.append(el)
    return el
  }

  const clear = c => c === 'transparent' || c === 'rgba(0, 0, 0, 0)'
  let bg = getComputedStyle(document.body).backgroundColor
  if (clear(bg)) bg = getComputedStyle(document.documentElement).backgroundColor
  if (clear(bg)) bg = '#fff'

  const parts = [...document.querySelectorAll(picks)].filter(el => {
    const r = el.getBoundingClientRect()
    if (tiktok) return r.width > 60 && r.height > 60
    return r.width > 8 && r.height > 8 && r.width < 500 && r.height < 300
  }).slice(0, 250).map(el => {
    const r = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const copy = el.cloneNode(true)
    copy.removeAttribute('id')
    copy.querySelectorAll('[id]').forEach(c => c.tagName !== 'symbol' && c.removeAttribute('id'))
    props.forEach(p => copy.style.setProperty(p, style.getPropertyValue(p)))
    if (clear(style.backgroundColor) && !/^(img|svg)$/i.test(el.tagName)) {
      copy.style.backgroundColor = style.color
      copy.style.color = bg
      copy.style.fill = bg
    }
    return { copy, w: r.width, h: r.height, color: style.color }
  })

  if (!parts.length) return console.log('nothing to steal on this page')

  const root = make('div', `position:fixed;inset:0;z-index:2147483647;background:${bg};overflow:hidden`, document.documentElement)
  const cw = tiktok ? 18 : 20, ch = tiktok ? 32 : 20
  const stage = make('div', 'position:absolute;left:50%;top:50%', root)
  const cells = []

  const button = make('button', 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:12px 20px;font:16px sans-serif;background:#000;color:#fff;border:1px solid #fff;cursor:pointer', root)
  button.textContent = 'load from github'

  const video = make('video')
  const ctx = make('canvas').getContext('2d', { willReadFrequently: true })
  const tint = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;mix-blend-mode:multiply')
  const paint = tint.getContext('2d')

  const build = () => {
    const ratio = width / height
    stage.replaceChildren()
    cells.length = 0
    cols = Math.max(1, Math.round(Math.sqrt(count * ratio * ch / cw)))
    rows = Math.max(1, Math.round(cols * cw / (ratio * ch)))
    ctx.canvas.width = cols
    ctx.canvas.height = rows
    tint.width = cols
    tint.height = rows
    stage.style.width = cols * cw + 'px'
    stage.style.height = rows * ch + 'px'
    for (let i = 0; i < cols * rows; i++) {
      const part = parts[Math.random() * parts.length | 0]
      const cell = make('div', `position:absolute;left:${i % cols * cw}px;top:${(i / cols | 0) * ch}px;width:${cw + 1}px;height:${ch + 1}px;overflow:hidden;visibility:hidden;background:${part.color}`, stage)
      const copy = part.copy.cloneNode(true)
      Object.assign(copy.style, {
        display: 'block', position: 'absolute', left: '0', top: '0', margin: '0',
        boxSizing: 'border-box', overflow: 'hidden', maxWidth: 'none', maxHeight: 'none',
        minWidth: '0', minHeight: '0', width: part.w + 'px', height: part.h + 'px',
        transformOrigin: '0 0', transform: `scale(${cw / part.w},${ch / part.h})`
      })
      cell.append(copy)
      cells.push(cell)
    }
    stage.append(tint)
    fit()
    render()
  }

  const fit = () => {
    const scale = Math.min(innerWidth / (cols * cw), innerHeight / (rows * ch))
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`
  }

  const render = () => {
    const all = colour || media !== video
    tint.style.display = all ? 'block' : 'none'
    if (all) {
      paint.clearRect(0, 0, cols, rows)
      paint.drawImage(media, 0, 0, cols, rows)
    }
    let data
    if (!all) {
      ctx.drawImage(media, 0, 0, cols, rows)
      data = ctx.getImageData(0, 0, cols, rows).data
    }
    cells.forEach((cell, i) => {
      const show = all || (data[i * 4] < 128) !== invert ? 'visible' : 'hidden'
      if (cell.style.visibility !== show) cell.style.visibility = show
    })
  }

  const loop = () => {
    if (cells.length) render()
    frame = requestAnimationFrame(loop)
  }

  const load = (source, w, h, total) => {
    media = source
    width = w
    height = h
    count = total
    build()
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    video.pause()
    URL.revokeObjectURL(url)
    root.remove()
    removeEventListener('keydown', keys, true)
    removeEventListener('resize', fit)
  }

  const resize = factor => {
    count = Math.min(6000, Math.max(300, Math.round(count * factor)))
    build()
  }

  const controls = {
    ' ': () => video.paused ? video.play() : video.pause(),
    arrowleft: () => video.currentTime -= 5,
    arrowright: () => video.currentTime += 5,
    m: () => video.muted = !video.muted,
    l: () => video.loop = !video.loop,
    i: () => invert = !invert,
    c: () => colour = !colour,
    r: () => build(),
    '+': () => resize(1.4),
    '=': () => resize(1.4),
    '-': () => resize(1 / 1.4)
  }

  const keys = e => {
    const key = e.key.toLowerCase()
    if (key === 'escape') return stop()
    if (!media || !controls[key] || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    controls[key]()
  }

  const fail = () => {
    console.log('this site blocked the file, or your browser cannot open it')
    stop()
  }

  const showImage = () => {
    const img = new Image()
    img.onload = () => load(img, img.naturalWidth, img.naturalHeight, 4000)
    img.onerror = fail
    img.src = url
  }

  const playVideo = () => {
    video.onloadeddata = () => {
      load(video, video.videoWidth, video.videoHeight, tiktok ? 900 : 1728)
      loop()
    }
    video.onended = stop
    video.onerror = fail
    video.src = url
    video.play()
  }

  button.onclick = async () => {
    const address = prompt('paste the github link to a bad apple mp4 or image')
    if (!address) return
    const raw = address.trim().replace(/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//, 'raw.githubusercontent.com/$1/')
    button.remove()
    try {
      const response = await fetch(raw)
      if (!response.ok) throw response.status
      const blob = await response.blob()
      if (!root.isConnected) return
      const image = /\.(png|jpe?g|gif|webp)(\?|$)/i.test(raw)
      url = URL.createObjectURL(image ? blob : new Blob([blob], { type: 'video/mp4' }))
      image ? showImage() : playVideo()
    } catch {
      console.log('could not load that link from this site')
      stop()
    }
  }

  addEventListener('keydown', keys, true)
  addEventListener('resize', fit)
})()
