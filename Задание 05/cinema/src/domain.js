export const ageRatings = [0, 6, 12, 16, 18]
export const collections = ['films', 'halls', 'sessions', 'tickets']
export const money = value => new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0
}).format(value)
export function today() {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((value, i) => String(value).padStart(i ? 2 : 4, '0')).join('-')
}
export function shiftDay(day, offset) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}
export function minutes(time) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}
export function clock(value) {
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' +
    String(value % 60).padStart(2, '0')
}
export function sessionInfo(data, session) {
  if (!session) return null
  const film = data.films.find(row => row.id === session.filmId)
  const hall = data.halls.find(row => row.id === session.hallId)
  const occupied = data.tickets.filter(row => row.sessionId === session.id && row.status === 'sold')
    .map(row => row.seat)
  return { ...session, film, hall, occupied, free: hall.capacity - occupied.length,
    end: clock(minutes(session.start) + film.duration) }
}
export function sessionLabel(data, session) {
  const info = sessionInfo(data, session)
  return info.start + ' · ' + info.film.title + ' · ' + info.hall.name
}
export const sortedSessions = rows => [...rows].sort((a, b) =>
  (a.date + a.start).localeCompare(b.date + b.start) || a.hallId.localeCompare(b.hallId))
