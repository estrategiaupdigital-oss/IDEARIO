import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const app = readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
const occasion = runInNewContext([
  app.match(/const calendarTodayFormat = .+/)[0],
  app.match(/const calendarObject = .+/)[0],
  app.match(/function celebrationFor\([\s\S]*?\n}/)[0],
  'date => celebrationFor(calendarTodayFormat.format(new Date(date)))'
].join('\n'))

test('La novena y Navidad comienzan y terminan a medianoche en Colombia', () => {
  assert.equal(occasion('2026-12-16T04:59:59Z'),'')
  assert.equal(occasion('2026-12-16T05:00:00Z'),'navidad')
  assert.equal(occasion('2026-12-26T04:59:59Z'),'navidad')
  assert.equal(occasion('2026-12-26T05:00:00Z'),'')
})

test('Celebraciones de Colombia, cambio de año y tercer sábado de septiembre', () => {
  for (const [date,theme] of Object.entries({
    '2026-07-20':'colombia','2026-08-07':'colombia','2026-09-19':'amistad',
    '2026-09-20':'','2027-09-18':'amistad','2026-12-07':'velitas',
    '2026-12-31':'nuevo','2027-01-01':'nuevo','2027-01-02':''
  })) assert.equal(occasion(date+'T12:00:00Z'),theme,date)
})
