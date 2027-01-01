import { z } from 'zod'
import { allowed, body, current, fail, json, publicAccount, signIn, signOut } from '@/lib/server'
export async function GET() {
  return json({ ...publicAccount(await current()), ai: !!process.env.GEMINI_API_KEY })
}
const auth = z.object({
  action: z.enum(['login', 'register']),
  name: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_]{4,24}$/),
  password: z.string().min(8).max(128),
})
export async function POST(req: Request) {
  const input = await body(req, 2048)
  if (input?.action === 'logout' || input?.action === 'delete') return signOut(input.action === 'delete')
  if (!allowed(req, 'account', 15)) return fail('잠시 후 다시 시도해 주세요.', 429)
  const parsed = auth.safeParse(input)
  if (!parsed.success) return fail('아이디는 영문·숫자·밑줄 4~24자, 비밀번호는 8~128자로 입력해 주세요.')
  const { action, name, password } = parsed.data
  return signIn(req, name.toLowerCase(), password, action === 'register')
}
