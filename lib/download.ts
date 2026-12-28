import { errorMessageFrom } from '@/components/error-state'

// Downloads a file from one of our API routes. Throws the server's message if it refuses,
// so the screen can show why (e.g. "Only managers can download this report").
export async function downloadFile(url: string, fallbackName: string): Promise<void> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(await errorMessageFrom(res, "The file couldn't be downloaded."))

  const disposition = res.headers.get('Content-Disposition') ?? ''
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName
  const href = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
  URL.revokeObjectURL(href)
}

// Saves text the page already has (e.g. the team summary table) as a file
export function saveTextFile(text: string, name: string, type = 'text/csv;charset=utf-8'): void {
  const href = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
  URL.revokeObjectURL(href)
}
