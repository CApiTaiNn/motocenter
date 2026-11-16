import { describe, expect, it } from 'vitest'
import { passwordStrength, validatePasswordRules } from '~/utils/passwordPolicy'

describe('validatePasswordRules', () => {
  it('accepts a long, uncommon password', () => {
    expect(validatePasswordRules('route-des-cretes-2026')).toBeNull()
  })

  it('rejects passwords that are too short or too long', () => {
    expect(validatePasswordRules('court')).toMatch(/au moins 12/)
    expect(validatePasswordRules('a'.repeat(129))).toMatch(/dépasser 128/)
  })

  it('rejects common passwords whatever the case', () => {
    expect(validatePasswordRules('AAAAAAAAAAAA')).toBe('Ce mot de passe est trop courant')
  })

  it('rejects a password that contains the email or the pseudo', () => {
    expect(
      validatePasswordRules('motard-jeanne-2026', { email: 'jeanne@example.com' })
    ).toMatch(/email/)
    expect(validatePasswordRules('vive-ridermax-2026', { pseudo: 'RiderMax' })).toMatch(/pseudo/)
  })

  it('ignores identifiers shorter than 4 characters', () => {
    expect(validatePasswordRules('les-abers-bob-2026', { pseudo: 'bob' })).toBeNull()
  })
})

describe('passwordStrength', () => {
  it('scores a common password 0', () => {
    expect(passwordStrength('password123').score).toBe(0)
  })

  it('scores a long, varied password higher than a short one', () => {
    expect(passwordStrength('Route-des-Cretes-2026!').score).toBeGreaterThan(
      passwordStrength('abcdefghijkl').score
    )
  })
})
