import { toISO } from '../domain/dates.js'
export const systemClock = { now: () => new Date().toISOString(), today: () => toISO(new Date()) }
