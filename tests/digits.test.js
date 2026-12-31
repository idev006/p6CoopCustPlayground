import { expect, it } from 'vitest'
import { arabicDigits } from '../src/domain/digits.js'
import { isPhone } from '../src/domain/verification.js'

it('เลขไทยใช้แทนเลขอารบิกได้', () => {
  expect(arabicDigits('๒๕๒๓ และ 45')).toBe('2523 และ 45')
  expect(arabicDigits(null)).toBe('')
  expect([isPhone('๐๘๐-๐๐๐-๐๐๐๐'), isPhone('12345')]).toEqual([true, false])
})
