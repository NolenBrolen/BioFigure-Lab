import process from 'node:process'

const longRun = Number(process.env['FUZZ_RUNS'])

export const fuzz = (normalRuns = 50): { numRuns: number; seed?: number } => (longRun > 0 ? { numRuns: longRun } : { numRuns: normalRuns, seed: 303 })

export const FUZZ = fuzz()
