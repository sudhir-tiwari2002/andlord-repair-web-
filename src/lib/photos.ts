const MAX_EDGE = 1280
const MAX_CHARS = 2_500_000

export async function fileToPhotoDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Use a JPEG or PNG photo.')
  }
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Use a JPEG or PNG photo.')
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not read that photo.')
    context.drawImage(bitmap, 0, 0, width, height)
    const url = canvas.toDataURL('image/jpeg', 0.72)
    if (!url.startsWith('data:image/') || url.length > MAX_CHARS) {
      throw new Error('That photo is too large. Try another one.')
    }
    return url
  } finally {
    bitmap.close()
  }
}
