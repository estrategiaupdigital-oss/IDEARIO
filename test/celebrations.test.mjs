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

test('Las temporadas duran el mes completo según Bogotá', () => {
  const months = { '07':'colombia','08':'cometas','09':'amistad','10':'octubre','12':'navidad' }
  for (const [month,theme] of Object.entries(months)) {
    const count = new Date(Date.UTC(2026,Number(month),0)).getUTCDate()
    for (let i=1; i<=count; i++) {
      const day = '2026-'+month+'-'+String(i).padStart(2,'0')
      assert.equal(occasion(day+'T05:00:00Z').theme,theme,day)
    }
  }
  assert.equal(occasion('2026-12-01T04:59:59Z').theme,'')
  assert.equal(occasion('2027-01-01T04:59:59Z').theme,'navidad')
  assert.equal(occasion('2027-01-01T05:00:00Z').theme,'')
})

test('Los detalles especiales se suman al tema del mes y se retiran al día siguiente', () => {
  for (const [date,detail] of Object.entries({
    '2026-07-20':'chispas','2026-08-07':'colombia','2026-09-19':'chispas',
    '2026-09-20':'','2027-09-18':'chispas','2026-10-31':'chispas',
    '2026-12-07':'velitas','2026-12-08':'','2026-12-31':'chispas',
    '2027-01-01':'chispas','2027-01-02':''
  })) assert.equal(occasion(date+'T12:00:00Z').detail,detail,date)
})
