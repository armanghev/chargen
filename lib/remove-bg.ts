const REMOVE_BG_URL = 'https://api.remove.bg/v1.0/removebg'

/** Calls remove.bg and returns PNG bytes (transparent background). */
export async function removeBackgroundFromBuffer(
  imageBuffer: Buffer,
  filename: string,
  mimeType: string
): Promise<Buffer> {
  const apiKey = process.env.REMOVE_BG_API_KEY
  if (!apiKey?.trim()) {
    throw new Error('REMOVE_BG_API_KEY is not configured')
  }

  const form = new FormData()
  form.append('size', 'auto')
  form.append(
    'image_file',
    new Blob([new Uint8Array(imageBuffer)], { type: mimeType }),
    filename
  )

  const res = await fetch(REMOVE_BG_URL, {
    method: 'POST',
    headers: { 'X-Api-Key': apiKey.trim() },
    body: form,
  })

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const err = (await res.json()) as {
        errors?: { title?: string; code?: string }[]
      }
      const first = err.errors?.[0]
      if (first?.title) detail = first.title
      else if (first?.code) detail = first.code
    } catch {
      const text = await res.text()
      if (text) detail = text.slice(0, 300)
    }
    throw new Error(`Remove.bg failed: ${detail}`)
  }

  return Buffer.from(await res.arrayBuffer())
}
