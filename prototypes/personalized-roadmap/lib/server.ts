import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { empty } from './model'

let db: DatabaseSync | undefined
function database() {
  if (!db) {
    mkdirSync('data', { recursive: true, mode: 0o700 })
    db = new DatabaseSync('data/aide.sqlite')
    db.exec(`PRAGMA foreign_keys=ON;
  PRAGMA journal_mode=WAL;
  PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS accounts (name TEXT PRIMARY KEY, salt TEXT NOT NULL, hash BLOB NOT NULL, record TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT NOT NULL REFERENCES accounts(name) ON DELETE CASCADE, expires INTEGER NOT NULL);`)
  }
  return db
}
type Account = { name: string; record: string; version: number }
const hashToken = (v: string) => createHash('sha256').update(v).digest('hex')
const cookie = 'aide_session'
const derive = promisify(scrypt)
export const json = (v: object, status = 200) =>
  NextResponse.json(v, { status, headers: { 'Cache-Control': 'private, no-store' } })
export const fail = (error: string, status = 400) => json({ error }, status)
export async function current() {
  const token = (await cookies()).get(cookie)?.value
  if (!token) return
  return database()
    .prepare(
      'SELECT a.name,a.record,a.version FROM accounts a JOIN sessions s ON s.name=a.name WHERE s.token=? AND s.expires>?',
    )
    .get(hashToken(token), Date.now()) as Account | undefined
}
export function publicAccount(ac?: Account) {
  return ac ? { name: ac.name, record: JSON.parse(ac.record), version: ac.version } : { name: null }
}
export async function signIn(req: Request, name: string, password: string, create: boolean) {
  const db = database()
  const existing = db.prepare('SELECT * FROM accounts WHERE name=?').get(name) as
    (Account & { salt: string; hash: Uint8Array }) | undefined
  const salt = existing?.salt ?? randomBytes(16).toString('hex')
  const hash = (await derive(password, salt, 64)) as Buffer
  if (create) {
    if (
      !db
        .prepare('INSERT OR IGNORE INTO accounts(name,salt,hash,record) VALUES(?,?,?,?)')
        .run(name, salt, hash, JSON.stringify(empty())).changes
    )
      return fail('이미 사용 중인 아이디예요.', 409)
  } else if (!existing || !timingSafeEqual(hash, existing.hash))
    return fail('아이디 또는 비밀번호를 다시 확인해 주세요.', 401)
  const token = randomBytes(32).toString('hex'),
    ttl = 60 * 60 * 24 * 14
  const jar = await cookies()
  db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(
    Date.now(),
    hashToken(jar.get(cookie)?.value || ''),
  )
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hashToken(token), name, Date.now() + 1000 * ttl)
  const response = json(publicAccount(existing || { name, record: JSON.stringify(empty()), version: 0 }))
  response.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ttl,
    secure:
      req.headers.get('x-forwarded-proto') === 'https' ||
      req.headers.get('origin')?.startsWith('https://') === true,
  })
  return response
}
export async function signOut(remove: boolean) {
  const ac = await current()
  if (ac && remove) database().prepare('DELETE FROM accounts WHERE name=?').run(ac.name)
  const jar = await cookies()
  database()
    .prepare('DELETE FROM sessions WHERE token=?')
    .run(hashToken(jar.get(cookie)?.value || ''))
  jar.delete(cookie)
  return json({ name: null })
}
export function updateRecord(name: string, version: number, record: string) {
  return database()
    .prepare('UPDATE accounts SET record=?, version=version+1 WHERE name=? AND version=?')
    .run(record, name, version).changes
}
const limits = new Map<string, { count: number; until: number }>()
export function allowed(req: Request, bucket: string, max: number) {
  const ip = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local'
  const key = bucket + ':' + ip
  const now = Date.now()
  for (const [k, x] of limits) if (x.until < now) limits.delete(k)
  const value = limits.get(key) || { count: 0, until: now + 60000 }
  limits.set(key, value)
  return ++value.count <= max
}
export async function body(req: Request, max = 200000) {
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    return null
  const reader = req.body?.getReader()
  if (!reader) return null
  const parts: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > max) {
        await reader.cancel()
        return null
      }
      parts.push(value)
    }
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    return null
  }
}
