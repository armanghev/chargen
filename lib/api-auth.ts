export function verifyApiKey(req: Request): boolean {
  const header = req.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return !!token && token === process.env.CHARGEN_API_KEY
}
