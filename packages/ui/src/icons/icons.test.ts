import { describe, it, expect } from 'bun:test'
import { SolarIcon } from './registry'

describe('SolarIcon Registry', () => {
  it('exports SolarIcon component', () => {
    expect(typeof SolarIcon).toBe('function')
  })
})
