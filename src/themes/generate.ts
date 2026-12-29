/** Motifs calculés : de vraies fractales et courbes, pas des dessins approchés. */

export function sierpinski(depth: number, x: number, y: number, size: number): string {
  const h = (size * Math.sqrt(3)) / 2
  if (depth === 0) return `M${r(x)} ${r(y)}l${r(size)} 0l${r(-size / 2)} ${r(-h)}z`
  const s = size / 2
  return (
    sierpinski(depth - 1, x, y, s) + sierpinski(depth - 1, x + s, y, s) + sierpinski(depth - 1, x + s / 2, y - h / 2, s)
  )
}

export function koch(depth: number, cx: number, cy: number, radius: number): string {
  let pts = [0, 1, 2, 0].map((i): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)]
  })
  for (let d = 0; d < depth; d++) {
    const next: [number, number][] = [pts[0]]
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      const dx = (bx - ax) / 3
      const dy = (by - ay) / 3
      const k = Math.sqrt(3) / 2
      next.push(
        [ax + dx, ay + dy],
        [ax + 1.5 * dx + k * dy, ay + 1.5 * dy - k * dx],
        [ax + 2 * dx, ay + 2 * dy],
        [bx, by],
      )
    }
    pts = next
  }
  return 'M' + pts.map(([x, y]) => `${r(x)} ${r(y)}`).join('L') + 'Z'
}

/** Courbe du dragon (pliage de papier). */
export function dragon(iterations: number, x: number, y: number, step: number): string {
  let turns: number[] = []
  for (let i = 0; i < iterations; i++) turns = [...turns, 1, ...turns.toReversed().map((t) => -t)]
  let dir = 0
  let d = `M${x} ${y}`
  const move = () => {
    d += dir % 2 === 0 ? `h${dir === 0 ? step : -step}` : `v${dir === 1 ? step : -step}`
  }
  move()
  for (const t of turns) {
    dir = (dir + t + 4) % 4
    move()
  }
  return d
}

/** Ammonite : spirale logarithmique et cloisons. */
export function ammonite(cx: number, cy: number, size: number): { shell: string; ribs: string } {
  const turns = 3.4
  const b = 0.17
  const max = turns * 2 * Math.PI
  const at = (t: number) => size * Math.exp(b * (t - max))
  const pt = (t: number, k = 1) => `${r(cx + k * at(t) * Math.cos(t))} ${r(cy + k * at(t) * Math.sin(t))}`
  let shell = `M${pt(0)}`
  for (let t = 0.1; t <= max; t += 0.1) shell += `L${pt(t)}`
  let ribs = ''
  const inner = Math.exp(-b * 2 * Math.PI)
  for (let t = 2 * Math.PI; t <= max; t += 0.24) ribs += `M${pt(t)}L${pt(t + 0.12, inner * 1.12)}`
  return { shell, ribs }
}

/** Fronde de fougère : pennes de taille décroissante le long d'une nervure courbe. */
export function fern(x: number, y: number, length: number, angle: number, bend: number): string {
  let d = ''
  let px = x
  let py = y
  const n = 22
  for (let i = 0; i < n; i++) {
    const a = angle + (bend * i) / n
    const nx = px + (Math.cos(a) * length) / n
    const ny = py + (Math.sin(a) * length) / n
    d += `M${r(px)} ${r(py)}L${r(nx)} ${r(ny)}`
    const leaf = length * 0.24 * Math.sin(Math.PI * (0.28 + (0.68 * i) / n))
    for (const s of [-1, 1]) {
      const la = a + s * 1.05
      const tx = nx + Math.cos(la) * leaf
      const ty = ny + Math.sin(la) * leaf
      const q = a + s * 1.5
      d += `M${r(nx)} ${r(ny)}Q${r(nx + Math.cos(q) * leaf * 0.5)} ${r(ny + Math.sin(q) * leaf * 0.5)} ${r(tx)} ${r(ty)}`
      d += `Q${r(nx + Math.cos(la - s * 0.35) * leaf * 0.55)} ${r(ny + Math.sin(la - s * 0.35) * leaf * 0.55)} ${r(nx)} ${r(ny)}Z`
    }
    px = nx
    py = ny
  }
  return d
}

/** Ligne de sapins, pseudo-aléatoire mais toujours identique. */
export function firs(width: number, base: number, height: number, seed: number): string {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  let d = `M0 ${base}`
  let x = -10
  while (x < width + 10) {
    const h = height * (0.45 + 0.55 * rnd())
    const w = h * 0.34
    d += `L${r(x)} ${base}`
    for (let k = 0; k < 4; k++) {
      d += `L${r(x + (w * (k + 0.75)) / 8)} ${r(base - (h * (k + 0.75)) / 4)}L${r(x + (w * (k + 0.35)) / 8)} ${r(base - (h * (k + 0.7)) / 4)}`
    }
    d += `L${r(x + w / 2)} ${r(base - h)}`
    for (let k = 3; k >= 0; k--) {
      d += `L${r(x + w - (w * (k + 0.35)) / 8)} ${r(base - (h * (k + 0.7)) / 4)}L${r(x + w - (w * (k + 0.75)) / 8)} ${r(base - (h * (k + 0.75)) / 4)}`
    }
    d += `L${r(x + w)} ${base}`
    x += w * (0.5 + 0.4 * rnd())
  }
  return d + `L${width} ${base + 200}L0 ${base + 200}Z`
}

const r = (n: number) => Math.round(n * 10) / 10
