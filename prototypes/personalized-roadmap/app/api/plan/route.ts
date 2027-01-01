import { allowed, body, current, fail, json } from '@/lib/server'
import { basicPlan, requestSchema } from '@/lib/model'
import { generate } from '@/lib/gemini'
export async function POST(req: Request) {
  const data = requestSchema.safeParse(await body(req, 12000))
  if (!data.success) return fail('정보와 목표를 확인해 주세요. 목표는 1~5개 선택할 수 있어요.')
  const { profile, kept, basic } = data.data
  if (profile.courses.length && !(await current()))
    return fail('수강 과목을 반영하려면 다시 로그인해 주세요.', 401)
  if (basic) return json({ items: basicPlan(profile, kept), method: 'basic' })
  if (!allowed(req, 'ai', 10)) return fail('추천 요청이 많아요. 1분 후 다시 시도해 주세요.', 429)
  try {
    return json({ items: await generate(profile, kept), method: 'ai' })
  } catch {
    return fail('Gemini 추천을 받지 못했어요.', 503)
  }
}
