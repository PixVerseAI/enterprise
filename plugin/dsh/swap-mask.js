import { inflateSync } from 'node:zlib'

const MEDIA_ORIGINS = new Set(['https://media.pixverse.ai', 'https://media.pixverseai.cn'])
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const MAX_PNG_BYTES = 4 * 1024 * 1024
const MAX_MASK_PIXELS = 1920 * 1080

async function readMask(url, signal) {
  const asset = new URL(url)
  if (!MEDIA_ORIGINS.has(asset.origin) || asset.username || asset.password) {
    throw new Error('Unknown mask origin')
  }
  const timeout = AbortSignal.timeout(12000)
  const response = await fetch(asset.href, {
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > MAX_PNG_BYTES) {
    throw new Error('Mask response is unavailable or too large')
  }
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > MAX_PNG_BYTES) throw new Error('Mask response is too large')
    chunks.push(chunk)
  }
  return decodeMask(Buffer.concat(chunks, size))
}

function paeth(left, up, diagonal) {
  const predictor = left + up - diagonal
  const dx = Math.abs(predictor - left)
  const dy = Math.abs(predictor - up)
  const dz = Math.abs(predictor - diagonal)
  if (dx <= dy && dx <= dz) return left
  return dy <= dz ? up : diagonal
}

function decodeMask(png) {
  // The mask service emits non-interlaced, eight-bit RGBA PNGs. Materializing
  // only the alpha channel keeps comparison independent of display colors.
  if (png.length < 45 || !png.subarray(0, 8).equals(PNG_SIGNATURE)
    || png.readUInt32BE(8) !== 13 || png.toString('ascii', 12, 16) !== 'IHDR'
    || png[24] !== 8 || png[25] !== 6 || png[26] !== 0 || png[27] !== 0 || png[28] !== 0) {
    throw new Error('Unsupported mask image')
  }
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  if (!width || !height || width * height > MAX_MASK_PIXELS) throw new Error('Invalid mask dimensions')
  const imageData = []
  let ended = false
  for (let offset = 33; offset + 12 <= png.length;) {
    const length = png.readUInt32BE(offset)
    const type = png.toString('ascii', offset + 4, offset + 8)
    const end = offset + 12 + length
    if (end > png.length) throw new Error('Incomplete mask chunk')
    if (type === 'IDAT') imageData.push(png.subarray(offset + 8, end - 4))
    if (type === 'IEND') {
      ended = length === 0 && end === png.length
      break
    }
    offset = end
  }
  if (!ended || !imageData.length) throw new Error('Missing mask data')
  const stride = width * 4 + 1
  const expectedBytes = stride * height
  const data = inflateSync(Buffer.concat(imageData), { maxOutputLength: expectedBytes })
  if (data.length !== expectedBytes) throw new Error('Invalid mask data length')
  const alpha = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const offset = y * stride
    const filter = data[offset]
    if (filter > 4) throw new Error('Invalid PNG row filter')
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const left = x ? alpha[i - 1] : 0
      const up = y ? alpha[i - width] : 0
      const diagonal = x && y ? alpha[i - width - 1] : 0
      let alphaOffset = 0
      if (filter === 1) alphaOffset = left
      if (filter === 2) alphaOffset = up
      if (filter === 3) alphaOffset = (left + up) >> 1
      if (filter === 4) alphaOffset = paeth(left, up, diagonal)
      alpha[i] = data[offset + 4 + x * 4] + alphaOffset
    }
  }
  return { width, height, alpha }
}

function maskOverlap(reference, candidate) {
  if (reference.width !== candidate.width || reference.height !== candidate.height) {
    throw new Error('Mask dimensions changed')
  }
  let intersection = 0
  let union = 0
  for (let i = 0; i < reference.alpha.length; i++) {
    const expected = reference.alpha[i] > 0
    const actual = candidate.alpha[i] > 0
    if (expected && actual) intersection++
    if (expected || actual) union++
  }
  return union ? intersection / union : 0
}

/** Match the fixed showcase reference to one mask from this exact selection. */
export async function matchSwapMask({ referenceUrl, candidates, signal }) {
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 32) return undefined
  const ids = candidates.map(candidate => candidate?.maskId)
  if (new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || id.trim() === '')) {
    return undefined
  }
  try {
    const reference = await readMask(referenceUrl, signal)
    let winner
    let best = 0
    let second = 0
    for (const candidate of candidates) {
      const score = maskOverlap(reference, await readMask(candidate.url, signal))
      if (score > best) {
        second = best
        best = score
        winner = candidate
      } else {
        second = Math.max(score, second)
      }
    }
    // Allow small edge differences while rejecting any plausible second match.
    return best >= 0.95 && second < 0.75 ? winner : undefined
  } catch {
    // An unreadable or incomparable candidate makes uniqueness unverifiable.
    return undefined
  }
}
