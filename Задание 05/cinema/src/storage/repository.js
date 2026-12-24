import seed from '../../seed.json'
import { ageRatings, collections, minutes, shiftDay, today } from '../domain.js'

export const storageKey = 'web05.cinema-lumen'
const version = 1
const catalogs = ['films', 'halls', 'sessions']
class DataError extends Error {
  constructor(field, message) {
    super(message)
    this.field = field
  }
}
function fail(field, message) { throw new DataError(field, message) }
function required(value, field, max = 150) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    fail(field, 'Заполните поле «' + field + '» (до ' + max + ' символов).')
  return value.trim()
}
function integer(value, field, min, max) {
  if (!Number.isInteger(value) || value < min || value > max)
    fail(field, field + ': допустимо от ' + min + ' до ' + max + '.')
  return value
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)
    fail('date', 'Укажите действительную дату.')
  return value
}
function time(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    fail('start', 'Укажите время сеанса в формате ЧЧ:ММ.')
  return value
}
const norm = value => value.trim().toLocaleLowerCase('ru')
function fields(kind, row) {
  if (kind === 'films') {
    if (!ageRatings.includes(row.rating)) fail('rating', 'Выберите возрастное ограничение.')
    return {
      title: required(row.title, 'Название'), year: integer(row.year, 'Год', 1900, 2100),
      duration: integer(row.duration, 'Длительность', 30, 240), rating: row.rating,
      director: required(row.director, 'Режиссёр'),
      cast: required(row.cast, 'Актёры', 400), summary: required(row.summary, 'Содержание', 800)
    }
  }
  if (kind === 'halls') return {
    name: required(row.name, 'Название зала'), capacity: integer(row.capacity, 'Места', 1, 200)
  }
  if (kind === 'sessions') return {
    filmId: required(row.filmId, 'Фильм'), hallId: required(row.hallId, 'Зал'),
    date: date(row.date), start: time(row.start), price: integer(row.price, 'Цена', 1, 50000)
  }
  if (kind === 'tickets') {
    if (!['sold', 'cancelled'].includes(row.status)) fail('status', 'Неизвестный статус билета.')
    if (typeof row.soldAt !== 'string' || !Number.isFinite(Date.parse(row.soldAt)))
      fail('soldAt', 'Некорректная дата продажи.')
    if (row.status === 'cancelled' &&
        (typeof row.cancelledAt !== 'string' || !Number.isFinite(Date.parse(row.cancelledAt)) ||
         Date.parse(row.cancelledAt) < Date.parse(row.soldAt)))
      fail('cancelledAt', 'Некорректная дата отмены.')
    return {
      sessionId: required(row.sessionId, 'Сеанс'), seat: integer(row.seat, 'Место', 1, 200),
      age: integer(row.age, 'Возраст', 0, 120), price: integer(row.price, 'Цена', 1, 50000),
      status: row.status, soldAt: row.soldAt,
      cancelledAt: row.status === 'cancelled' ? row.cancelledAt : null
    }
  }
  fail('collection', 'Неизвестный справочник.')
}
function unique(rows, key, message) {
  const values = rows.map(key)
  if (new Set(values).size !== values.length) fail('unique', message)
}
function validate(data) {
  if (!data || data.version !== version) fail('version', 'Версия данных не поддерживается.')
  for (const kind of collections) {
    if (!Array.isArray(data[kind])) fail(kind, 'Отсутствует раздел ' + kind + '.')
    for (const row of data[kind]) {
      if (!row || typeof row.id !== 'string' || !row.id.trim())
        fail('id', 'Отсутствует идентификатор.')
      fields(kind, row)
    }
    unique(data[kind], row => row.id, 'Повторяющийся идентификатор.')
  }
  unique(data.films, row => norm(row.title) + '/' + row.year, 'Такой фильм уже внесён.')
  unique(data.halls, row => norm(row.name), 'Название зала уже занято.')
  const films = new Map(data.films.map(row => [row.id, row]))
  const halls = new Map(data.halls.map(row => [row.id, row]))
  const sessions = new Map(data.sessions.map(row => [row.id, row]))
  const intervals = new Map()
  for (const session of data.sessions) {
    const film = films.get(session.filmId)
    if (!film || !halls.has(session.hallId)) fail('session', 'Сеанс ссылается на отсутствующий фильм или зал.')
    const start = minutes(session.start)
    const end = start + film.duration
    if (end > 1440) fail('start', 'Сеанс должен закончиться в день показа.')
    const key = session.hallId + '/' + session.date
    const list = intervals.get(key) || []
    if (list.some(row => start < row.end && end > row.start))
      fail('start', 'В этом зале уже запланирован пересекающийся сеанс.')
    list.push({ start, end })
    intervals.set(key, list)
  }
  const active = data.tickets.filter(row => row.status === 'sold')
  unique(active, row => row.sessionId + '/' + row.seat, 'Место уже продано.')
  for (const ticket of data.tickets) {
    const session = sessions.get(ticket.sessionId)
    if (!session) fail('sessionId', 'Билет ссылается на отсутствующий сеанс.')
    if (ticket.status === 'sold') {
      if (ticket.seat > halls.get(session.hallId).capacity) fail('seat', 'Место отсутствует в зале.')
      if (ticket.age < films.get(session.filmId).rating) fail('age', 'Возраст зрителя ниже ограничения фильма.')
    }
  }
}
function parse(raw) {
  let data
  try { data = JSON.parse(raw) }
  catch { fail('json', 'Файл JSON повреждён.') }
  if (data && (data.version === 0 || data.version === undefined)) {
    data = { ...data, version }
    if (Array.isArray(data.tickets)) {
      data.tickets = data.tickets.map(row => ({ status: 'sold', cancelledAt: null, ...row }))
    }
  }
  validate(data)
  // Приводим строковые поля к единому виду и оставляем только атрибуты схемы.
  return Object.fromEntries([['version', version], ...collections.map(kind =>
    [kind, data[kind].map(row => ({ id: row.id, ...fields(kind, row) }))])])
}
function freshSeed() {
  const data = structuredClone(seed)
  const offset = Math.round((Date.parse(today()) - Date.parse(data.demoDate)) / 86400000)
  for (const session of data.sessions) session.date = shiftDay(session.date, offset)
  for (const ticket of data.tickets) {
    ticket.soldAt = new Date(Date.parse(ticket.soldAt) + offset * 86400000).toISOString()
    if (ticket.cancelledAt) ticket.cancelledAt = new Date(Date.parse(ticket.cancelledAt) + offset * 86400000).toISOString()
  }
  delete data.demoDate
  return data
}
function write(data) {
  validate(data)
  try { localStorage.setItem(storageKey, JSON.stringify(data)) }
  catch (error) {
    fail('storage', error.name === 'QuotaExceededError' ? 'Хранилище заполнено.' : 'Хранилище недоступно.')
  }
}
function read() {
  let raw
  try { raw = localStorage.getItem(storageKey) }
  catch { fail('storage', 'Хранилище недоступно.') }
  if (raw === null) {
    const data = freshSeed()
    write(data)
    return data
  }
  const data = parse(raw)
  if (JSON.parse(raw).version !== version) write(data)
  return data
}
async function locked(operation) {
  if (!navigator.locks) fail('storage', 'Для работы необходим браузер с Web Locks на localhost.')
  return navigator.locks.request(storageKey, operation)
}
export async function listData() { return locked(read) }
export async function saveRecord(kind, id, draft) {
  return locked(() => {
    if (!catalogs.includes(kind)) fail('collection', 'Неизвестный справочник.')
    const data = read()
    const rows = data[kind]
    const record = { id: id || crypto.randomUUID(), ...fields(kind, draft) }
    if (id) {
      const index = rows.findIndex(row => row.id === id)
      if (index < 0) fail('id', 'Запись уже удалена.')
      if (kind === 'sessions' && data.tickets.some(row => row.sessionId === id)) {
        const original = rows[index]
        if (['filmId', 'hallId', 'date', 'start'].some(key => record[key] !== original[key]))
          fail('session', 'У сеанса есть история билетов. Можно изменить только цену.')
      }
      rows[index] = record
    } else rows.push(record)
    write(data)
    return record
  })
}
export async function removeRecord(kind, id) {
  return locked(() => {
    if (!catalogs.includes(kind)) fail('collection', 'Неизвестный справочник.')
    const data = read()
    if (kind === 'films' && data.sessions.some(row => row.filmId === id))
      fail('id', 'Фильм указан в расписании. Сначала удалите или измените сеансы.')
    if (kind === 'halls' && data.sessions.some(row => row.hallId === id))
      fail('id', 'В зале запланированы сеансы. Сначала измените расписание.')
    if (kind === 'sessions' && data.tickets.some(row => row.sessionId === id))
      fail('id', 'У сеанса есть история билетов. Удаление невозможно.')
    if (!data[kind].some(row => row.id === id)) fail('id', 'Запись уже удалена.')
    data[kind] = data[kind].filter(row => row.id !== id)
    write(data)
  })
}
export async function sellTicket(sessionId, seat, age) {
  return locked(() => {
    const data = read()
    const session = data.sessions.find(row => row.id === sessionId)
    if (!session) fail('sessionId', 'Сеанс удалён. Выберите другой.')
    const hall = data.halls.find(row => row.id === session.hallId)
    const film = data.films.find(row => row.id === session.filmId)
    integer(seat, 'Место', 1, hall.capacity)
    integer(age, 'Возраст', 0, 120)
    if (age < film.rating) fail('age', 'Ограничение ' + film.rating + '+. Продажа запрещена.')
    if (data.tickets.some(row => row.sessionId === sessionId && row.seat === seat && row.status === 'sold'))
      fail('seat', 'Место уже продано.')
    const ticket = { id: crypto.randomUUID(), sessionId, seat, age,
      price: session.price, status: 'sold', soldAt: new Date().toISOString(), cancelledAt: null }
    data.tickets.push(ticket)
    write(data)
    return ticket
  })
}
export async function cancelTicket(id) {
  return locked(() => {
    const data = read()
    const ticket = data.tickets.find(row => row.id === id)
    if (!ticket || ticket.status !== 'sold') fail('id', 'Билет уже отменён или не найден.')
    ticket.status = 'cancelled'
    ticket.cancelledAt = new Date().toISOString()
    write(data)
  })
}
export async function exportBackup() { return locked(() => JSON.stringify(read(), null, 2) + '\n') }
export async function importBackup(raw) { return locked(() => write(parse(raw))) }
export async function resetData() { return locked(() => write(freshSeed())) }
