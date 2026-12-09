import { deltaE } from '@/engine/color'
import { COLORS } from './options'

/** Loads a picked or captured file into an image element. */
function load(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not an image we can read.')) }
    img.src = url
  })
}

function draw(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.naturalWidth * scale))
  c.height = Math.max(1, Math.round(img.naturalHeight * scale))
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

/** Median colour of the middle of the photo, where the garment usually is. */
function centerColor(img: HTMLImageElement): string {
  const c = draw(img, 64)
  const ctx = c.getContext('2d')!
  const x0 = Math.floor(c.width * 0.3), y0 = Math.floor(c.height * 0.3)
  const { data } = ctx.getImageData(x0, y0, Math.max(1, Math.floor(c.width * 0.4)), Math.max(1, Math.floor(c.height * 0.4)))
  const rs: number[] = [], gs: number[] = [], bs: number[] = []
  for (let i = 0; i < data.length; i += 4) { rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]) }
  const med = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? 128
  return hex(med(rs), med(gs), med(bs))
}

export interface PreparedPhoto {
  /** Re-encoded JPEG for upload: resized, and the re-encode drops location and camera metadata. */
  upload: Blob
  /** Small preview stored on the device when signed out. */
  thumb: string
  /** Colour picked from the photo, snapped to a named swatch when close. */
  color: string
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!file.type.startsWith('image/')) throw new Error('Pick a photo file.')
  if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too large.')
  const img = await load(file)
  const upload = await new Promise<Blob>((resolve, reject) =>
    draw(img, 1600).toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that photo.'))), 'image/jpeg', 0.86))
  const thumb = draw(img, 360).toDataURL('image/jpeg', 0.8)
  const raw = centerColor(img)
  const near = COLORS.map((c) => ({ c, d: deltaE(raw, c.hex) })).sort((a, b) => a.d - b.d)[0]
  return { upload, thumb, color: near && near.d < 14 ? near.c.hex : raw }
}
