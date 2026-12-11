import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { accountEmail,validAccountEmail,validAccountPassword,saveAccount } from './accounts.mjs'

const [role,address,flag] = process.argv.slice(2)
const email = accountEmail(address)
if (!['admin','equipo'].includes(role) || !validAccountEmail(email) || (flag && flag !== '--actualizar')) {
  console.error('Uso: npm run cuenta -- admin|equipo correo@ejemplo.com [--actualizar]')
  process.exitCode = 1
} else {
  const storage = process.env.NEXO_DATA_DIR || fileURLToPath(new URL('./data',import.meta.url))
  try {
    mkdirSync(storage,{ recursive:true,mode:0o700 })
    if (process.stdin.isTTY) process.stderr.write('Contraseña (mínimo 12 caracteres, escritura oculta): ')
    const silent = new Writable({ write(_chunk,_encoding,callback) { callback() } })
    const lines = createInterface({ input:process.stdin,output:silent,terminal:Boolean(process.stdin.isTTY),historySize:0 })
    let password = ''
    for await (const line of lines) {
      password = line
      break
    }
    if (process.stdin.isTTY) process.stderr.write('\n')
    if (!validAccountPassword(password)) throw Error('Usa una contraseña de al menos 12 caracteres y hasta 256 bytes.')
    await saveAccount(storage,{ email,role,password,update:flag === '--actualizar' })
    console.log(flag === '--actualizar' ? 'Cuenta actualizada.' : 'Cuenta creada.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
