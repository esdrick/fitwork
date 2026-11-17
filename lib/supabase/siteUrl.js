/**
 * Devuelve la URL base de la aplicación según el entorno (desarrollo vs producción en Vercel).
 */
export function getSiteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    let url = process.env.NEXT_PUBLIC_SITE_URL
    url = url.startsWith('http') ? url : `https://${url}`
    return url.endsWith('/') ? url.slice(0, -1) : url
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }

  return 'http://localhost:3000'
}
