// Fails the build when source files contain patterns the design rules ban.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

const ROOTS = ['src', 'index.html']
const EXTS = new Set(['.tsx', '.ts', '.css', '.html'])
const SKIP = ['src/components/motion-primitives']

const RULES = [
  [/\bquiet(ly)?\b/i, 'banned word "quiet"'],
  [/\breal\b(?!-?time)/i, 'banned word "real" (rule 16)'],
  [/Instrument\s*Serif/i, 'Instrument Serif is banned'],
  [/sparkle/i, 'sparkle icons are banned'],
  [/animate-pulse|animate-ping/, 'pulsing dots are banned'],
  [/\bblur-(2xl|3xl)\b|blur\(\s*(4\d|[5-9]\d|\d{3,})px/, 'blurry glows are banned'],
  [/\bborder-l-\d|border-left:\s*\d/, 'colored left borders are banned'],
  [/bg-clip-text/, 'gradient text is banned'],
  [/\bwhileInView\b|\bInView\b|in-view/, 'scroll fade-ins are banned'],
  [/feTurbulence|dither/i, 'noise or dithering is banned'],
  [/—/, 'em dash in copy'],
  [/\s·\s/, 'dot between words'],
  [/→|➜|ArrowRight/, 'arrow on a control'],
]
const CREAM = /#(f6f1ea|fbf8f3|ece2d3|d8c7b0|faf5ec|f5efe6)/i

function walk(p, out = []) {
  if (SKIP.some((s) => p.replaceAll('\\', '/').startsWith(s))) return out
  const st = statSync(p)
  if (st.isDirectory()) readdirSync(p).forEach((f) => walk(join(p, f), out))
  else if ((EXTS.has(extname(p)) || p.endsWith('.html')) && !p.includes('.test.')) out.push(p)
  return out
}

let bad = 0
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const [re, msg] of RULES) {
        if (msg && re.test(line)) { console.error(`${file}:${i + 1}: ${msg}`); bad++ }
      }
      if (CREAM.test(line)) { console.error(`${file}:${i + 1}: cream palette color`); bad++ }
    })
  }
}
if (bad) { console.error(`\n${bad} design rule violation(s).`); process.exit(1) }
console.log('design check passed')
