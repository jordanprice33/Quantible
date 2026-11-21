/** Chat identity for the community rooms.
 * Every login gets a fresh random trader alias. It stays the same for the whole login
 * (page reloads, token refreshes, other tabs) and changes the next time the user logs in.
 * A user can instead choose a public @username in Settings; leaving it blank keeps them anonymous.
 */
import type { User } from '@supabase/supabase-js'

const ADJECTIVES = ['Bold', 'Swift', 'Steady', 'Lucky', 'Quiet', 'Sharp', 'Brave', 'Calm', 'Clever', 'Rapid', 'Silver', 'Golden', 'Iron', 'Patient', 'Nimble', 'Keen']
const ANIMALS = ['Falcon', 'Bull', 'Bear', 'Otter', 'Wolf', 'Hawk', 'Lynx', 'Fox', 'Owl', 'Orca', 'Heron', 'Badger', 'Raven', 'Tiger', 'Stag', 'Viper']

/** Small deterministic string hash (FNV-1a, 32-bit). Not for security; only for picking names and colors. */
function hash(input: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    value ^= input.charCodeAt(index)
    value = Math.imul(value, 0x01000193)
  }
  return value >>> 0
}

/** Used only if Supabase does not report a sign-in time: one random seed per browser tab. */
function fallbackSeed(): string {
  const key = 'quantible-chat-alias-seed'
  try {
    const existing = sessionStorage.getItem(key)
    if (existing) return existing
    const created = Math.random().toString(36).slice(2)
    sessionStorage.setItem(key, created)
    return created
  } catch {
    return 'no-storage'
  }
}

/** Random-looking alias such as "Trader-SwiftOtter42", tied to this login.
 * `last_sign_in_at` changes on every login but not on token refresh, so the alias holds for the session.
 */
export function sessionAlias(user: Pick<User, 'id' | 'last_sign_in_at'>): string {
  const seed = hash(`${user.id}:${user.last_sign_in_at ?? fallbackSeed()}`)
  const adjective = ADJECTIVES[seed % ADJECTIVES.length]
  const animal = ANIMALS[Math.floor(seed / ADJECTIVES.length) % ANIMALS.length]
  const number = Math.floor(seed / (ADJECTIVES.length * ANIMALS.length)) % 90 + 10
  return `Trader-${adjective}${animal}${number}`
}

/** Usernames cannot contain a hyphen, so they can never look like a "Trader-..." alias. */
export const USERNAME_RULE = '3–20 characters: letters, numbers and underscores.'
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/

export function usernameProblem(raw: string): string {
  const value = raw.trim().replace(/^@+/, '')
  return USERNAME_PATTERN.test(value) ? '' : `Usernames must be ${USERNAME_RULE}`
}

/** The saved @username without the "@", or '' when the user chose to stay anonymous. */
export function chatUsername(user: Pick<User, 'user_metadata'>): string {
  const value = user.user_metadata?.chat_username
  return typeof value === 'string' && USERNAME_PATTERN.test(value) ? value : ''
}

/** The name stamped on a new message: "@username" if set, otherwise this login's trader alias. */
export function chatDisplayName(user: Pick<User, 'id' | 'last_sign_in_at' | 'user_metadata'>): string {
  const username = chatUsername(user)
  return username ? `@${username}` : sessionAlias(user)
}

/** Initials and avatar color come from the sender's name, so one sender keeps one look. */
export function avatarFor(name: string): { initials: string; tone: number } {
  const clean = name.replace(/^@/, '').replace(/^Trader-/, '')
  const parts: string[] = clean.match(/[A-Z][a-z]*|[a-z]+|\d+/g) ?? []
  const [first = '', second = ''] = parts
  const initials = (first && second ? first.charAt(0) + second.charAt(0) : clean.slice(0, 2)).toUpperCase() || 'TR'
  return { initials, tone: hash(name) % 3 }
}
