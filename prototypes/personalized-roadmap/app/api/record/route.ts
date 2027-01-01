import { z } from 'zod'
import { body, current, fail, json, updateRecord } from '@/lib/server'
import { stateSchema } from '@/lib/model'
const save = z.object({ name: z.string(), version: z.number().int().nonnegative(), record: stateSchema })
export async function PUT(req: Request) {
  const who = await current()
  const data = save.safeParse(await body(req, 350000))
  if (!data.success) return fail('저장할 기록의 형식을 확인해 주세요.')
  if (!who || who.name !== data.data.name)
    return fail('로그인 상태가 바뀌었어요. 새로고침 후 다시 로그인해 주세요.', 401)
  const { name, version, record } = data.data
  if (!updateRecord(name, version, JSON.stringify(record)))
    return fail('다른 탭에서 기록을 변경했어요. 새로고침 후 다시 시도해 주세요.', 409)
  return json({ version: version + 1 })
}
