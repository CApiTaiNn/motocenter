import { describe, expect, it } from 'vitest'
import { apiErrorMessage } from '~/utils/apiError'

describe('apiErrorMessage', () => {
  it('explains a banned word in French', () => {
    expect(apiErrorMessage({ data: { code: 'BANNED_WORD' } }, 'Erreur')).toMatch(/mot interdit/)
  })

  it('falls back for unknown codes, network errors and empty values', () => {
    expect(apiErrorMessage({ data: { code: 'NOPE' } }, 'Erreur')).toBe('Erreur')
    expect(apiErrorMessage(new Error('fetch failed'), 'Erreur')).toBe('Erreur')
    expect(apiErrorMessage(null, 'Erreur')).toBe('Erreur')
  })
})
