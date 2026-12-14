// Reminders (Mon–Fri, Jakarta time): 15 minutes before Shelia check-in closes, when check-out opens, and
// 15 minutes before check-out closes. The site sends only shift times and today's done flags; tokens never reach the extension.
import { ALLOWED_ORIGINS, todayWIB } from './mh.js'

const SITE = ALLOWED_ORIGINS[0] + '/'
const WIB = 7 * 3600_000
const BEFORE = 15
export const DEFAULT_SCHEDULE = { masuk: '08:00', pulang: '17:00' } // event times until the site sends a shift
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const KINDS = ['masuk', 'pulang'] // always scheduled
const ALL = [...KINDS, 'tutup'] // tutup (check-out closes) only when the shift gives it
// Minutes before each event: warn before check-in closes, fire when check-out opens, warn before check-out closes.
const LEAD = { masuk: BEFORE, pulang: 0, tutup: BEFORE }
const LABEL = { masuk: 'absen masuk', pulang: 'absen pulang', tutup: 'absen pulang ditutup' }
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
// Plain on purpose: requireInteraction notifications are reported to never show on macOS.
// How long it stays on screen is the macOS setting for Chrome (Banners or Alerts).
const NOTE = { type: 'basic', iconUrl: 'icon.png' }

/** The next Monday–Friday instant, `before` minutes before `event` (HH:MM, Jakarta), strictly after now. */
export function nextAt(event, now = new Date(), before = BEFORE) {
  const [h, m] = event.split(':').map(Number)
  const w = new Date(now.getTime() + WIB) // Jakarta wall clock, read with UTC getters
  for (let d = 0; d < 8; d++) {
    const day = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + d))
    const t = day.getTime() + (h * 60 + m - before) * 60_000 - WIB
    if (t > now.getTime() && day.getUTCDay() % 6 !== 0) return t
  }
}

/** What is still open for this alarm; status from another day counts as nothing done. */
export function pending(kind, status, today) {
  const s = status && status.date === today ? status : {}
  if (kind === 'masuk') return s.masuk ? [] : ['absen masuk Shelia']
  return [!s.pulang && 'absen pulang Shelia', !s.log && 'kirim log MagangHub'].filter(Boolean)
}

const load = async (chrome) => (await chrome.storage.local.get('remind')).remind || {}

export async function schedule(chrome, now = new Date()) {
  const times = { ...DEFAULT_SCHEDULE, ...(await load(chrome)).schedule }
  for (const k of ALL) {
    if (times[k]) chrome.alarms.create(k, { when: nextAt(times[k], now, LEAD[k]) })
    else chrome.alarms.clear?.(k) // a shift without a closing time leaves no stale tutup alarm
  }
  return times
}

/** Install or update: schedule, and show one notification now, so a blocked notification shows up today, not at the next reminder. */
export async function installed(chrome, now = new Date()) {
  const times = await schedule(chrome, now)
  const [k, t] = ALL.filter((k) => times[k]).map((k) => [k, nextAt(times[k], now, LEAD[k])]).sort((a, b) => a[1] - b[1])[0]
  const w = new Date(t + WIB) // Jakarta wall clock, read with UTC getters
  chrome.notifications.create('aktif', { ...NOTE, title: 'Pengingat absen aktif', message: `Berikutnya ${DAYS[w.getUTCDay()]} ${w.toISOString().slice(11, 16)}: ${LABEL[k]}.` })
}

/** { schedule: {masuk, pulang} } and/or { status: {date, masuk, pulang, log} } from the site. */
export async function onRemind(msg, chrome) {
  const { schedule: sch, status: st } = msg
  if (sch && (!KINDS.every((k) => HHMM.test(sch[k])) || (sch.tutup !== undefined && !HHMM.test(sch.tutup)))) return { error: 'invalid' }
  if (st && !(/^\d{4}-\d\d-\d\d$/.test(st.date) && ['masuk', 'pulang', 'log'].every((k) => typeof st[k] === 'boolean'))) return { error: 'invalid' }
  if (!sch && !st) return { error: 'invalid' }
  const r = await load(chrome)
  if (sch) r.schedule = { masuk: sch.masuk, pulang: sch.pulang, ...(sch.tutup && { tutup: sch.tutup }) }
  if (st) r.status = { date: st.date, masuk: st.masuk, pulang: st.pulang, log: st.log }
  await chrome.storage.local.set({ remind: r })
  if (sch) await schedule(chrome)
  return { ok: true }
}

export async function onAlarm(alarm, chrome, now = new Date()) {
  if (!ALL.includes(alarm.name)) return
  const r = await load(chrome)
  const event = { ...DEFAULT_SCHEDULE, ...r.schedule }[alarm.name]
  if (!event) return
  const open = pending(alarm.name, r.status, todayWIB(now))
  if (open.length) {
    const title = { masuk: `Absen masuk sebelum ${event}`, pulang: 'Absen pulang sudah dibuka', tutup: `Absen pulang tutup ${event}` }[alarm.name]
    chrome.notifications.create(alarm.name, { ...NOTE, title, message: `Belum: ${open.join(', ')}.` })
  }
  chrome.alarms.create(alarm.name, { when: nextAt(event, now, LEAD[alarm.name]) })
}

/** Open the Absen page (reusing a Phoenix tab); with the log still open, ask it to generate. */
export async function onClick(id, chrome, now = new Date()) {
  const r = await load(chrome)
  const evening = id === 'pulang' || id === 'tutup'
  const url = SITE + (evening && pending('pulang', r.status, todayWIB(now)).includes('kirim log MagangHub') ? '?generate=1' : '')
  const [tab] = await chrome.tabs.query({ url: SITE + '*' })
  if (tab) {
    await chrome.tabs.update(tab.id, { active: true, url })
    await chrome.windows.update(tab.windowId, { focused: true })
  } else await chrome.tabs.create({ url })
  chrome.notifications.clear?.(id)
}
