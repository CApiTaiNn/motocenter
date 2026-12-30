import { BANNED_PHRASES, BANNED_WORDS } from '../constants/bannedWords'
import { HttpError } from './errors'

export type ContentKind = 'post' | 'pseudo' | 'review'

export type ContentCheck = { valid: true } | { valid: false; word: string }

// Common letter swaps used to dodge filters ("s4l0pe", "$alope").
const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '€': 'e'
}

// Below this length a word inside a longer pseudo is too likely to be an
// innocent part of it ("pute" in "computer").
const MIN_SUBSTRING_LENGTH = 5
// Long enough, but still found inside normal names ("Connexion", "Monique",
// "computes", "retardataire", "Negroni", "Catinella").
const NOT_AS_SUBSTRING = new Set(['conne', 'nique', 'niquer', 'putes', 'retard', 'negro', 'catin'])

const WORDS = new Set(BANNED_WORDS)
const SUBSTRING_WORDS = BANNED_WORDS.filter(
  (w) => w.length >= MIN_SUBSTRING_LENGTH && !NOT_AS_SUBSTRING.has(w)
)

function tokenize(text: string): string[] {
  const normalized = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[013457@$€]/g, (c) => LEET[c] ?? c)
  const tokens = normalized.split(/[^a-z]+/).filter(Boolean)

  // Rejoin letters spaced out to dodge the filter ("f u c k", "f.u.c.k").
  const joined: string[] = []
  let run = ''
  for (const token of tokens) {
    if (token.length === 1) {
      run += token
      continue
    }
    if (run) joined.push(run)
    run = ''
    joined.push(token)
  }
  if (run) joined.push(run)
  return joined
}

// "fuuuuck" -> "fuck" or "fuuck", so stretched letters still match while
// real double letters ("connard") are kept. Plurals match the singular.
function variants(token: string): string[] {
  const forms = [token, token.replace(/(.)\1{2,}/g, '$1'), token.replace(/(.)\1{2,}/g, '$1$1')]
  return forms.flatMap((f) => (f.length > 3 && /[sx]$/.test(f) ? [f, f.slice(0, -1)] : [f]))
}

/**
 * Check a user-written text against the banned-word list.
 * Pseudos have no spaces, so for them long banned words are also searched
 * inside the text ("xxSalopexx").
 */
export function checkContent(text: string, kind: ContentKind): ContentCheck {
  const tokens = tokenize(text)

  for (const token of tokens) {
    const word = variants(token).find((v) => WORDS.has(v))
    if (word) return { valid: false, word }
  }

  const sentence = ` ${tokens.join(' ')} `
  const phrase = BANNED_PHRASES.find((p) => sentence.includes(` ${p} `))
  if (phrase) return { valid: false, word: phrase }

  if (kind === 'pseudo') {
    const compact = tokens.join('')
    for (const candidate of variants(compact)) {
      const word = SUBSTRING_WORDS.find((w) => candidate.includes(w))
      if (word) return { valid: false, word }
    }
  }

  return { valid: true }
}

// Throws a 400 with code BANNED_WORD on the first field that breaks the rules.
// Non-string values are left to the route's own validation.
export function assertCleanContent(
  fields: Record<string, unknown>,
  kind: ContentKind
): void {
  for (const [field, value] of Object.entries(fields)) {
    if (typeof value !== 'string') continue
    if (!checkContent(value, kind).valid) {
      throw new HttpError(400, `${field} contains a banned word`, 'BANNED_WORD')
    }
  }
}
