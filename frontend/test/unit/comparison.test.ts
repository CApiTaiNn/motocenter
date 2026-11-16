import { describe, expect, it } from 'vitest'
import type { IMotorcycle } from '~/types/motorcycles'
import { buildComparison } from '~/utils/comparison'

const bike = (fields: Partial<IMotorcycle>) => fields as IMotorcycle

describe('buildComparison', () => {
  it('puts numeric specs, sound and image in their own tab', () => {
    const result = buildComparison(
      bike({ name: 'MT-07', horsePower: 73, price: 7999, soundLink: 'a.mp3', imageUrl: 'a.png' }),
      bike({ name: 'Z650', horsePower: 68, price: 7499, soundLink: 'b.mp3', imageUrl: 'b.png' })
    )
    expect(result.numbers).toEqual([
      { fieldName: 'horsePower', firstValue: 73, secondValue: 68 },
      { fieldName: 'price', firstValue: 7999, secondValue: 7499 }
    ])
    expect(result.sounds).toEqual([{ fieldName: 'soundLink', firstValue: 'a.mp3', secondValue: 'b.mp3' }])
    expect(result.images).toEqual([{ fieldName: 'imageUrl', firstValue: 'a.png', secondValue: 'b.png' }])
  })

  it('ignores fields that are not compared', () => {
    const result = buildComparison(bike({ name: 'A', _id: '1' }), bike({ name: 'B', _id: '2' }))
    expect(result).toEqual({ numbers: [], sounds: [], images: [] })
  })

  it('fills the missing side with 0 or an empty string', () => {
    const result = buildComparison(bike({ speedMax: 210, soundLink: 'a.mp3' }), bike({}))
    expect(result.numbers).toEqual([{ fieldName: 'speedMax', firstValue: 210, secondValue: 0 }])
    expect(result.sounds).toEqual([{ fieldName: 'soundLink', firstValue: 'a.mp3', secondValue: '' }])
  })
})
