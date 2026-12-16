/** Saving files on the web (download) and in the Android/iOS app (share sheet). */
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function safeName(s: string) {
  return s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Resume'
}

export async function saveFile(data: Uint8Array | string, fileName: string, mime: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const res =
      typeof data === 'string'
        ? await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
        : await Filesystem.writeFile({ path: fileName, data: toBase64(data), directory: Directory.Cache })
    await Share.share({ title: fileName, url: res.uri, dialogTitle: 'Save or share' })
    return
  }
  // Hosted as a claude.ai artifact: downloads go through the platform
  const host = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude
  if (host?.use) {
    const dl = (await host.use('downloads')) as { save: (r: { filename: string; data: unknown }) => Promise<unknown> } | null
    if (dl) {
      try {
        await dl.save({ filename: fileName, data: typeof data === 'string' ? data : data.slice() })
      } catch (e) {
        const code = (e as { code?: string }).code
        if (code === 'declined') throw new Error('Download cancelled')
        throw new Error('Could not save here. Open the app in a browser to download.')
      }
      return
    }
  }
  const blob = new Blob([data as BlobPart], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const KEY = 'resumeace:v1'

export function loadState<T>(fallback: () => T): T {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...fallback(), ...JSON.parse(raw) }
  } catch {
    /* storage unavailable */
  }
  return fallback()
}

export function saveState(value: unknown) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    /* storage unavailable or full */
  }
}
