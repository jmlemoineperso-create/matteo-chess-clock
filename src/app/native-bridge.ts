import { Capacitor, registerPlugin } from '@capacitor/core'

/** Fonctions Android écrites dans android/…/MatteoPlugin.java. */
interface MatteoPlugin {
  ready(): Promise<void>
  keepAwake(o: { on: boolean }): Promise<void>
  toggleImmersive(): Promise<{ on: boolean }>
  saveFile(o: { name: string; type: string; content: string }): Promise<{ saved: boolean }>
  leave(): Promise<void>
}

/** Vrai dans l'application Android installée depuis un fichier APK, faux sur le web. */
export const NATIVE = Capacitor.isNativePlatform()
export const native = registerPlugin<MatteoPlugin>('Matteo')
