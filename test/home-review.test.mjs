import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8')
const helpers = [
  app.match(/const isActiveTask = .+/)[0],
  app.slice(app.indexOf('const calendarISO ='), app.indexOf('const nextMonday =')),
  app.match(/function homeTasks\([\s\S]*?\n}/)[0]
].join('\n')

test('El avance conserva las revisiones de semanas anteriores sin cambiar la agenda', () => {
  const previous = { status:'review', due:'2025-12-28' }
  const publication = { status:'review', publishOn:'2025-11-03' }
  const weekly = [
    { status:'review', due:'2025-12-29' },
    { status:'review' },
    { status:'done', due:'2026-01-01' },
    { status:'todo', due:'2026-01-10' }
  ]
  const tasks = [
    previous, publication, ...weekly,
    { ...previous, deleted:true }, { ...previous, deletedAt:'2025-12-29' },
    { ...previous, status:'todo' }, { ...previous, status:'doing' }
  ]
  const homeTasks = runInNewContext(helpers + '\nhomeTasks', { state:{ tasks } })
  const summary = () => homeTasks('2026-01-01', { includePastReviews:true })
  assert.deepEqual(homeTasks('2026-01-01'), weekly)
  assert.deepEqual(summary(), [previous, publication, ...weekly])
  previous.status = 'done'
  assert.deepEqual(summary(), [publication, ...weekly])
})
