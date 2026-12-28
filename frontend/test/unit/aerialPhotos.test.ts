import { describe, expect, it } from 'vitest'
import { clearWhite, coarseArea, hasWhiteEdge } from '~/utils/aerialPhotos'

const WIDTH = 32

/** Photo unie bleu foncé, avec du blanc là où la fonction le demande. */
const photo = (isWhite: (x: number, y: number) => boolean) => {
  const pixels = new Uint8ClampedArray(WIDTH * WIDTH * 4)
  for (let y = 0; y < WIDTH; y++)
    for (let x = 0; x < WIDTH; x++)
      pixels.set(isWhite(x, y) ? [255, 255, 255, 255] : [20, 60, 80, 255], (y * WIDTH + x) * 4)
  return pixels
}
const alphaAt = (pixels: Uint8ClampedArray, x: number, y: number) =>
  pixels[(y * WIDTH + x) * 4 + 3]

describe('coarseArea', () => {
  it('finds the zoom 12 photo and the part of it a finer photo covers', () => {
    expect(coarseArea(13, 5, 8)).toEqual({ x: 2, y: 4, left: 128, top: 0, size: 128 })
    expect(coarseArea(15, 15, 8)).toEqual({ x: 1, y: 1, left: 224, top: 0, size: 32 })
  })
})

describe('hasWhiteEdge', () => {
  it('finds white along any side', () => {
    const sides = [
      photo((x, y) => y === 0 && x < 8),
      photo((x, y) => y === WIDTH - 1 && x >= 20),
      photo((x) => x === 0),
      photo((x) => x === WIDTH - 1)
    ]
    for (const pixels of sides) expect(hasWhiteEdge(pixels, WIDTH)).toBe(true)
  })

  it('ignores white roofs and short white stretches', () => {
    expect(hasWhiteEdge(photo(() => false), WIDTH)).toBe(false)
    expect(hasWhiteEdge(photo((x, y) => x > 4 && x < 28 && y > 4 && y < 28), WIDTH)).toBe(false)
    expect(hasWhiteEdge(photo((x, y) => y === 0 && x % 8 !== 0), WIDTH)).toBe(false)
  })
})

describe('clearWhite', () => {
  it('clears the 8 px blocks that hold some white and their neighbours, nothing else', () => {
    const pixels = photo((x, y) => x === 2 && y === 12)
    clearWhite(pixels, WIDTH)
    expect(alphaAt(pixels, 2, 12)).toBe(0)
    expect(alphaAt(pixels, 0, 0)).toBe(0)
    expect(alphaAt(pixels, 15, 23)).toBe(0)
    expect(alphaAt(pixels, 16, 12)).toBe(255)
    expect(alphaAt(pixels, 2, 24)).toBe(255)
    expect(alphaAt(pixels, WIDTH - 1, 12)).toBe(255)
  })
})
