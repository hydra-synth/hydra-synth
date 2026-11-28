import assert from 'node:assert/strict'
import { test } from 'node:test'
import arrays from '../src/lib/array-utils.js'

arrays.init()

test('stepped sequences wrap when played backward', () => {
  const valueAt = arrays.getValue([10, 20, 30].fast(-1))
  const values = [0, 0.5, 1, 2, 3, 4].map(time => valueAt({ time, bpm: 60 }))
  assert.deepEqual(values, [10, 30, 30, 20, 10, 30])
})

test('a negative offset wraps to the end of a stepped sequence', () => {
  const valueAt = arrays.getValue([10, 20, 30].offset(-0.5))
  const values = [0, 0.5, 1.5, 2.5, 3.5].map(time => valueAt({ time, bpm: 60 }))
  assert.deepEqual(values, [30, 10, 20, 30, 10])
})
