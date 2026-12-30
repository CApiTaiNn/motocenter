// French messages for the stable error codes the API sends with a 4xx.
const MESSAGES: Record<string, string> = {
  BANNED_WORD: 'Votre texte contient un mot interdit. Merci de rester courtois.'
}

// The API's message for this error when it has a known code, otherwise the fallback.
export function apiErrorMessage(error: unknown, fallback: string): string {
  const code = (error as { data?: { code?: string } } | null)?.data?.code
  return (code && MESSAGES[code]) || fallback
}
