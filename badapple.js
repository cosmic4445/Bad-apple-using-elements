(() => {
  const total = 1728
  let cols, rows
  const picks = 'img,svg,button,a,h1,h2,h3,input,label,li,p,span,td'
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
  const cw = 20, ch = 20
  const stage = make('div', 'position:absolute;left:50%;top:50%', root)
  const cells = []

  const button = make('button', 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:12px 20px;font:16px sans-serif;background:#000;color:#fff;border:1px solid #fff;cursor:pointer', root)
  button.textContent = 'pick bad apple video'

  const input = make('input')
  input.type = 'file'
  input.accept = 'video/*'
  button.onclick = () => input.click()

  const video = make('video')
  const ctx = make('canvas').getContext('2d', { willReadFrequently: true })
  let frame, invert = false

  const build = () => {
    const ratio = video.videoWidth / video.videoHeight
    cols = Math.round(Math.sqrt(total * ratio))
    rows = Math.round(cols / ratio)
    ctx.canvas.width = cols
    ctx.canvas.height = rows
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
    fit()
  }

  const fit = () => {
    const scale = Math.min(innerWidth / (cols * cw), innerHeight / (rows * ch))
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`
  }

  const draw = () => {
    ctx.drawImage(video, 0, 0, cols, rows)
    const data = ctx.getImageData(0, 0, cols, rows).data
    cells.forEach((cell, i) => {
      const show = (data[i * 4] < 128) !== invert ? 'visible' : 'hidden'
      if (cell.style.visibility !== show) cell.style.visibility = show
    })
    frame = requestAnimationFrame(draw)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    video.pause()
    URL.revokeObjectURL(video.src)
    root.remove()
    removeEventListener('keydown', keys, true)
    removeEventListener('resize', fit)
  }

  const keys = e => {
    if (e.key === 'Escape') stop()
    if (e.key === 'i') invert = !invert
  }

  input.onchange = () => {
    if (!input.files[0]) return
    button.remove()
    video.src = URL.createObjectURL(input.files[0])
    video.onloadedmetadata = build
    video.onended = stop
    video.onerror = () => {
      console.log('this site blocked the video, or the file is broken')
      stop()
    }
    video.play().then(draw)
  }

  addEventListener('keydown', keys, true)
  addEventListener('resize', fit)
})()
