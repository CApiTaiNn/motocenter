import User from '../models/User'

export const EMAIL_MAX_LENGTH = 254
export const PSEUDO_MIN_LENGTH = 2
export const PSEUDO_MAX_LENGTH = 30

export const normalizeEmail = (email: string): string =>
  email.trim().toLowerCase()

export const isValidEmail = (email: string): boolean =>
  email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

// Strength 2 ignores case. Strength 1 also ignores accents, so "Hélène" and
// "helene" count as the same pseudo.
const IGNORE_CASE = { locale: 'en', strength: 2 }
const IGNORE_CASE_AND_ACCENTS = { locale: 'en', strength: 1 }

// New emails are stored in lower case. Accounts created before that rule may
// hold capitals, so fall back to a case-insensitive search for them.
export async function findUserByEmail(raw: string, select = '') {
  const email = normalizeEmail(raw)
  return (
    (await User.findOne({ email }).select(select)) ??
    (await User.findOne({ email }).collation(IGNORE_CASE).select(select))
  )
}

// Letters, digits, "_", "." and "-" only: no spaces and no invisible
// characters, which make two pseudos look the same on screen.
const PSEUDO_PATTERN = /^[\p{L}\p{N}_.-]+$/u

const RESERVED_PSEUDOS = new Set([
  'admin',
  'administrateur',
  'administrator',
  'moderateur',
  'moderator',
  'support'
])

const fold = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

export type PseudoCheck = { valid: true; pseudo: string } | { valid: false }

// Returns the pseudo to store (trimmed, one Unicode form), or invalid.
export function checkPseudo(raw: string): PseudoCheck {
  const pseudo = raw.normalize('NFKC').trim()
  if (
    pseudo.length < PSEUDO_MIN_LENGTH ||
    pseudo.length > PSEUDO_MAX_LENGTH ||
    !PSEUDO_PATTERN.test(pseudo)
  ) {
    return { valid: false }
  }
  const folded = fold(pseudo)
  if (RESERVED_PSEUDOS.has(folded) || folded.includes('perforum')) {
    return { valid: false }
  }
  return { valid: true, pseudo }
}

export async function isPseudoTaken(
  pseudo: string,
  exceptUserId?: string
): Promise<boolean> {
  const filter = exceptUserId
    ? { pseudo, _id: { $ne: exceptUserId } }
    : { pseudo }
  return !!(await User.exists(filter).collation(IGNORE_CASE_AND_ACCENTS))
}
