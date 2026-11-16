import type { IMotorcycle } from '~/types/motorcycles'

export interface IComparisonRow<T> {
  fieldName: string
  firstValue: T
  secondValue: T
}

export interface IComparison {
  numbers: IComparisonRow<number>[]
  sounds: IComparisonRow<string>[]
  images: IComparisonRow<string>[]
}

export const COMPARISON_NUMBER_FIELDS = [
  'year',
  'engine_size',
  'horsePower',
  'torque',
  'weight',
  'consumption',
  'acceleration',
  'speedMax',
  'price'
]
const SOUND_FIELD = 'soundLink'
const IMAGE_FIELD = 'imageUrl'

/**
 * Split the fields of two bikes into the comparo tabs. A field present on only
 * one bike still gets a row, with 0 or '' for the missing side.
 */
export function buildComparison(first: IMotorcycle, second: IMotorcycle): IComparison {
  const result: IComparison = { numbers: [], sounds: [], images: [] }
  const keys = new Set([...Object.keys(first), ...Object.keys(second)])

  for (const key of keys) {
    const fieldName = key as keyof IMotorcycle
    if (COMPARISON_NUMBER_FIELDS.includes(fieldName)) {
      result.numbers.push({
        fieldName,
        firstValue: Number(first[fieldName] ?? 0),
        secondValue: Number(second[fieldName] ?? 0)
      })
    } else if (fieldName === SOUND_FIELD || fieldName === IMAGE_FIELD) {
      const target = fieldName === SOUND_FIELD ? result.sounds : result.images
      target.push({
        fieldName,
        firstValue: String(first[fieldName] ?? ''),
        secondValue: String(second[fieldName] ?? '')
      })
    }
  }
  return result
}
