import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAYMENTS } from './data.ts'
import { bearing, glow, scanOrder, search, total } from './scan.ts'

const names = (query: string) => search(PAYMENTS, query).map((p) => p.id)

test('the sample month adds up to what the page says', () => {
  assert.equal(PAYMENTS.length, 16)
  assert.equal(total(PAYMENTS), 2990)
  assert.equal(total(PAYMENTS.filter((p) => !p.icon && p.day <= 17)), 1134)
})

test('search reads names, sources and categories, in any case', () => {
  assert.deepEqual(names('stream'), ['dstv', 'netflix', 'youtube', 'appletv', 'primevideo'])
  assert.deepEqual(names('ecobank'), ['netflix', 'spotify'])
  assert.deepEqual(names(' NETFLIX '), ['netflix'])
  assert.deepEqual(names('transfer'), ['transfer'])
  assert.deepEqual(names('zzz'), [])
  assert.equal(names('').length, 16)
})

test('the beam meets markers clockwise and every payment once', () => {
  const at = new Map([['netflix', bearing(10, -10)], ['dstv', bearing(-10, -1)], ['spotify', bearing(10, 1)]])
  const order = scanOrder(at, PAYMENTS.map((p) => p.id))
  assert.equal(new Set(order.map(([id]) => id)).size, 16)
  assert.deepEqual(order.map(([id]) => id).filter((id) => at.has(id)), ['netflix', 'spotify', 'dstv'])
  assert.equal(order[0][0], 'netflix')
  assert.equal(order.at(-1)![0], 'dstv')
  assert.equal(scanOrder(new Map(), ['a', 'b']).length, 2)
})

test('a marker is hidden until the beam reaches it', () => {
  assert.equal(glow(1, 0.5, 0.5).show, 0)
  assert.equal(glow(1, 2.5, 2.5).show, 1)
  assert.equal(glow(1, 0.9, 0.9 + Math.PI * 2).show, 0)
})
