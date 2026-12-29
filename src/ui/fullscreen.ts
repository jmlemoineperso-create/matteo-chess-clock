/** Plein écran. L'iPhone ne l'autorise pas aux pages web : installée, l'application y est déjà sans barre. */
type Doc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
type El = HTMLElement & { webkitRequestFullscreen?: () => void }

export const canFullscreen = () =>
  !!(document.documentElement.requestFullscreen || (document.documentElement as El).webkitRequestFullscreen)

export const isInstalled = () =>
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as { standalone?: boolean }).standalone === true

export async function toggleFullscreen(): Promise<boolean> {
  const d = document as Doc
  const el = document.documentElement as El
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.())
    } else if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    else return false
    return true
  } catch {
    return false
  }
}
