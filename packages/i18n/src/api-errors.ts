import { i18n } from './i18n'

const loose = i18n as unknown as {
  exists: (key: string, options: { ns: string }) => boolean
  t: (key: string, options: Record<string, unknown>) => string
}

/** What the server sends next to the English `error` text: a stable `code`, and the values the text needs. */
export type ApiErrorBody = { error?: unknown; code?: unknown; params?: unknown }

/**
 * The text to show for a server error: the `api` namespace's text for its `code` in the current language,
 * else the server's own English text, else `fallback`. Unknown codes (a newer server) fall back, never break.
 * The `api` texts belong to the live site, so the live site's own code registers them.
 */
export function apiErrorText(body: ApiErrorBody | null | undefined, fallback: string): string {
  if (typeof body?.code === 'string' && loose.exists(body.code, { ns: 'api' })) {
    const params = typeof body.params === 'object' && body.params !== null ? (body.params as Record<string, unknown>) : {}
    return loose.t(body.code, { ns: 'api', ...params })
  }
  return typeof body?.error === 'string' && body.error ? body.error : fallback
}
