<script setup>
import { computed, ref, watch } from 'vue'
import { ageRatings, today, sessionLabel, sortedSessions } from '../domain.js'
import { saveRecord, removeRecord } from '../storage/repository.js'

const props = defineProps({ kind: String, data: Object })
const emit = defineEmits(['changed'])
const headings = { films: 'Каталог фильмов', halls: 'Залы кинотеатра', sessions: 'Редактор расписания' }
const selectedId = ref('')
const draft = ref({})
const message = ref('')
const error = ref(false)
const busy = ref(false)
const rows = computed(() => props.kind === 'sessions' ?
  sortedSessions(props.data.sessions) : props.data[props.kind])
function blank() {
  if (props.kind === 'films') return { title: '', year: new Date().getFullYear(),
    duration: 90, rating: 0, director: '', cast: '', summary: '' }
  if (props.kind === 'halls') return { name: '', capacity: 24 }
  return { filmId: '', hallId: '', date: today(), start: '12:00', price: 350 }
}
function selectRecord() {
  const row = rows.value.find(row => row.id === selectedId.value)
  draft.value = row ? { ...row } : blank()
  message.value = ''
}
function newRecord() { selectedId.value = ''; selectRecord() }
function label(row) {
  if (props.kind === 'sessions') return row.date + ' · ' + sessionLabel(props.data, row)
  if (props.kind === 'films') return row.title + ' · ' + row.year + ' · ' + row.rating + '+'
  return row.name + ' · ' + row.capacity + ' мест'
}
async function save() {
  busy.value = true
  try {
    const record = await saveRecord(props.kind, selectedId.value, draft.value)
    selectedId.value = record.id
    draft.value = { ...record }
    message.value = 'Запись сохранена.'
    error.value = false
    emit('changed')
  } catch (e) { message.value = e.message; error.value = true }
  finally { busy.value = false }
}
async function remove() {
  if (!selectedId.value || !confirm('Удалить выбранную запись?')) return
  busy.value = true
  try {
    await removeRecord(props.kind, selectedId.value)
    newRecord()
    message.value = 'Запись удалена.'
    error.value = false
    emit('changed')
  } catch (e) { message.value = e.message; error.value = true }
  finally { busy.value = false }
}
watch(rows, records => {
  if (selectedId.value && !records.some(row => row.id === selectedId.value)) {
    newRecord()
    message.value = 'Запись удалена в другой вкладке.'
    error.value = true
  }
})
newRecord()
</script>
<template>
  <section class="panel">
    <div class="section-head"><div><h2>{{ headings[kind] }}</h2><p>Выберите запись из списка или создайте новую.</p></div></div>
    <div class="split">
      <div>
        <h3>Записей: {{ rows.length }}</h3>
        <select class="list" aria-label="Записи справочника" size="11"
          v-model="selectedId" @change="selectRecord" :disabled="busy">
          <option v-for="row in rows" :key="row.id" :value="row.id">{{ label(row) }}</option>
        </select>
        <button class="secondary" @click="newRecord" :disabled="busy">Новая запись</button>
      </div>
      <form class="detail" @submit.prevent="save">
        <h3>{{ selectedId ? 'Редактирование записи' : 'Добавление записи' }}</h3>
        <fieldset :disabled="busy">
          <template v-if="kind === 'films'">
            <label>Название<input v-model.trim="draft.title" required maxlength="150"></label>
            <div class="filters compact">
              <label>Год<input type="number" v-model.number="draft.year" min="1900" max="2100" required></label>
              <label>Длительность, мин<input type="number" v-model.number="draft.duration" min="30" max="240" required></label>
              <label>Возрастное ограничение<select v-model="draft.rating">
                <option v-for="rating in ageRatings" :key="rating" :value="rating">{{ rating }}+</option>
              </select></label>
            </div>
            <label>Режиссёр<input v-model.trim="draft.director" required maxlength="150"></label>
            <label>Актёры<textarea v-model.trim="draft.cast" required maxlength="400" rows="2"></textarea></label>
            <label>Краткое содержание<textarea v-model.trim="draft.summary" required maxlength="800" rows="3"></textarea></label>
          </template>
          <template v-else-if="kind === 'halls'">
            <label>Название зала<input v-model.trim="draft.name" required maxlength="150"></label>
            <label>Количество мест<input type="number" v-model.number="draft.capacity" min="1" max="200" required></label>
          </template>
          <template v-else>
            <label>Фильм<select v-model="draft.filmId" required><option value="" disabled>Выберите фильм</option>
              <option v-for="film in data.films" :key="film.id" :value="film.id">{{ film.title }} · {{ film.rating }}+</option>
            </select></label>
            <label>Зал<select v-model="draft.hallId" required><option value="" disabled>Выберите зал</option>
              <option v-for="hall in data.halls" :key="hall.id" :value="hall.id">{{ hall.name }}</option>
            </select></label>
            <div class="filters compact">
              <label>Дата<input type="date" v-model="draft.date" required></label>
              <label>Начало<input type="time" v-model="draft.start" required></label>
              <label>Цена, ₽<input type="number" v-model.number="draft.price" min="1" max="50000" required></label>
            </div>
          </template>
          <div class="actions">
            <button type="submit">{{ selectedId ? 'Сохранить' : 'Добавить' }}</button>
            <button type="button" class="danger" @click="remove" :disabled="!selectedId">Удалить</button>
          </div>
        </fieldset>
        <p v-if="message" role="status" :class="['notice', error ? 'error' : 'success']">{{ message }}</p>
      </form>
    </div>
  </section>
</template>
