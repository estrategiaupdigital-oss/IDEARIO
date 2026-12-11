import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, readFileSync, writeFileSync, renameSync, openSync, closeSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

export const accountEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : ''
export const validAccountEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
export const validAccountPassword = value => typeof value === 'string' && Buffer.byteLength(value) >= 12 && Buffer.byteLength(value) <= 256
const derive = promisify(scrypt)
const options = { N:32768,r:8,p:1,maxmem:64*1024*1024 }
const dummySalt = randomBytes(16)

export function readAccounts(storage) {
  const path = join(storage,'team-accounts.json')
  return existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : []
}

export async function accountPasswordMatches(account,password) {
  const expected = Buffer.from(account?.hash || '', 'hex')
  const calculated = await derive(password,account ? Buffer.from(account.salt,'hex') : dummySalt,32,options)
  return expected.length === calculated.length && timingSafeEqual(expected,calculated)
}

export async function saveAccount(storage,{ email,role,password,update }) {
  const salt = randomBytes(16)
  const hash = await derive(password,salt,32,options)
  const entry = { email,role,salt:salt.toString('hex'),hash:hash.toString('hex') }
  const file = join(storage,'team-accounts.json')
  const lock = file + '.lock'
  const fd = openSync(lock,'wx',0o600)
  try {
    const accounts = readAccounts(storage)
    const position = accounts.findIndex(account => account.email === email)
    if (position !== -1 && !update) throw Error('La cuenta ya existe. Usa --actualizar para cambiar sus datos.')
    if (position === -1 && update) throw Error('La cuenta no existe.')
    if (position === -1) accounts.push(entry)
    else accounts[position] = entry
    if (!accounts.some(account => account.role === 'admin')) throw Error('Deja al menos una cuenta administradora.')
    writeFileSync(file + '.tmp',JSON.stringify(accounts),{ mode:0o600 })
    renameSync(file + '.tmp',file)
  } finally {
    closeSync(fd)
    unlinkSync(lock)
  }
}
