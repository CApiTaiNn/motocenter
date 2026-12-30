// Mots refusés dans les posts, pseudos et avis. Écrits en minuscules, sans
// accents : la comparaison se fait sur un texte normalisé de la même façon.
// Les jurons courants (« merde », « putain ») restent autorisés : on bloque
// les insultes, la haine et le contenu sexuel.
export const BANNED_WORDS: readonly string[] = [
  // Français
  'con',
  'conne',
  'connard',
  'connasse',
  'conasse',
  'salope',
  'salopard',
  'salaud',
  'pute',
  'putes',
  'petasse',
  'catin',
  'encule',
  'enculee',
  'enculer',
  'enfoire',
  'batard',
  'branleur',
  'bite',
  'nique',
  'niquer',
  'ntm',
  'fdp',
  'pd',
  'pede',
  'tapette',
  'gouine',
  'negre',
  'negro',
  'bougnoule',
  'youpin',
  'bicot',
  'chintok',
  // Anglais
  'fuck',
  'fucker',
  'fucking',
  'motherfucker',
  'bitch',
  'cunt',
  'whore',
  'slut',
  'dick',
  'asshole',
  'bastard',
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'retard'
]

// Expressions de plusieurs mots, comparées mot à mot.
export const BANNED_PHRASES: readonly string[] = [
  'fils de pute',
  'trou du cul',
  'nique ta mere',
  'ta mere la pute',
  'son of a bitch'
]
