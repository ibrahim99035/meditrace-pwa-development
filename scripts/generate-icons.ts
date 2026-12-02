import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import sharp, { type Sharp } from 'sharp'

const PUBLIC = join(process.cwd(), 'public')
const ICON_SVG = join(PUBLIC, 'icon.svg')
const ICONS_DIR = join(PUBLIC, 'icons')

let svgSourcePromise: Promise<Buffer> | null = null

function svgSource(): Promise<Buffer> {
  svgSourcePromise ??= sharp(ICON_SVG).png().toBuffer()
  return svgSourcePromise
}

async function render(size: number): Promise<Buffer> {
  return sharp(await svgSource()).resize(size, size, { fit: 'cover', background: { r: 247, g: 250, b: 249, alpha: 1 } }).png().toBuffer()
}

function save(path: string, buffer: Buffer) {
  mkdirSync(join(PUBLIC, ...path.split('/').slice(0, -1)), { recursive: true })
  writeFileSync(path, buffer)
}

async function main() {
  mkdirSync(ICONS_DIR, { recursive: true })

  const [icon192, icon512, maskable512, apple180] = await Promise.all([
    render(192),
    render(512),
    render(512),
    render(180),
  ])

  save(join(ICONS_DIR, 'icon-192.png'), icon192)
  save(join(ICONS_DIR, 'icon-512.png'), icon512)
  save(join(ICONS_DIR, 'maskable-512.png'), maskable512)
  save(join(ICONS_DIR, 'apple-touch-icon-180.png'), apple180)

  // Remove the corrupt legacy icon.
  const corrupt = join(PUBLIC, 'icon-192.png')
  if (existsSync(corrupt)) {
    unlinkSync(corrupt)
  }

  process.stdout.write('Wrote public/icons/icon-192.png, icon-512.png, maskable-512.png, apple-touch-icon-180.png\n')
}

void main().catch((error) => {
  process.stderr.write(`Icon generation failed: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
