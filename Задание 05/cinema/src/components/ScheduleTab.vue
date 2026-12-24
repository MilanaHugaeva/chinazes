<script setup>
import { computed, ref, watch } from 'vue'
import { today, minutes, money, sortedSessions, sessionInfo, sessionLabel } from '../domain.js'

const props = defineProps({ data: Object })
const emit = defineEmits(['sell'])
const day = ref(today())
const atTime = ref('')
const exact = ref(false)
const hallId = ref('')
const filmId = ref('')
const selectedId = ref('')
const results = computed(() => sortedSessions(props.data.sessions).filter(session => {
  const film = props.data.films.find(row => row.id === session.filmId)
  const start = minutes(session.start)
  const t = atTime.value ? minutes(atTime.value) : null
  return session.date === day.value && (!hallId.value || session.hallId === hallId.value) &&
    (!filmId.value || session.filmId === filmId.value) &&
    (t === null || (exact.value ? t === start : t >= start && t < start + film.duration))
}))
const selected = computed(() => sessionInfo(props.data, results.value.find(row => row.id === selectedId.value)))
const byHall = computed(() => props.data.halls.map(hall => ({
  ...hall, sessions: results.value.filter(row => row.hallId === hall.id)
})).filter(hall => hall.sessions.length))
function reset() {
  day.value = today()
  atTime.value = hallId.value = filmId.value = ''
  exact.value = false
}
watch(results, rows => {
  if (!rows.some(row => row.id === selectedId.value)) selectedId.value = rows[0]?.id || ''
}, { immediate: true })
watch(() => props.data, data => {
  if (!data.halls.some(row => row.id === hallId.value)) hallId.value = ''
  if (!data.films.some(row => row.id === filmId.value)) filmId.value = ''
})
</script>
<template>
  <section class="panel">
    <div class="section-head"><div><h2>Расписание сеансов</h2><p>Фильмы по залам и информация о выбранном показе.</p></div>
      <button class="secondary" @click="reset">Сегодня · сброс фильтров</button></div>
    <div class="filters">
      <label>Дата<input type="date" v-model="day" required></label>
      <label>Время<input type="time" v-model="atTime"></label>
      <label>Зал<select v-model="hallId"><option value="">Все залы</option>
        <option v-for="hall in data.halls" :key="hall.id" :value="hall.id">{{ hall.name }}</option>
      </select></label>
      <label>Фильм<select v-model="filmId"><option value="">Все фильмы</option>
        <option v-for="film in data.films" :key="film.id" :value="film.id">{{ film.title }}</option>
      </select></label>
    </div>
    <label class="check"><input type="checkbox" v-model="exact"> Только начало в указанное время</label>
    <p class="muted" v-if="atTime">Если флажок снят, показываются фильмы, идущие в указанное время.</p>
    <div class="split">
      <div>
        <h3>Найдено сеансов: {{ results.length }}</h3>
        <select class="list" aria-label="Сеансы расписания" size="9" v-model="selectedId">
          <optgroup v-for="hall in byHall" :key="hall.id" :label="hall.name">
            <option v-for="session in hall.sessions" :key="session.id" :value="session.id">
              {{ sessionLabel(data, session) }}
            </option>
          </optgroup>
        </select>
        <p v-if="!results.length" class="notice">По заданным условиям сеансов нет.</p>
      </div>
      <article class="detail" v-if="selected">
        <div class="title-row"><h3>{{ selected.film.title }}</h3><span class="rating">{{ selected.film.rating }}+</span></div>
        <p>{{ selected.film.year }} г. · {{ selected.film.duration }} мин.</p>
        <p>{{ selected.film.summary }}</p>
        <dl><dt>Режиссёр</dt><dd>{{ selected.film.director }}</dd>
          <dt>Актёры</dt><dd>{{ selected.film.cast }}</dd>
          <dt>Показ</dt><dd>{{ selected.date }} · {{ selected.start }}–{{ selected.end }}</dd>
          <dt>Зал</dt><dd>{{ selected.hall.name }}</dd><dt>Свободно мест</dt><dd>{{ selected.free }} из {{ selected.hall.capacity }}</dd>
          <dt>Цена билета</dt><dd class="price">{{ money(selected.price) }}</dd></dl>
        <p v-if="selected.film.rating" class="notice warning">Возрастное ограничение: {{ selected.film.rating }}+. При продаже проверяется возраст зрителя.</p>
        <button :disabled="!selected.free" @click="emit('sell', selected.id)">К продаже билета</button>
      </article>
    </div>
  </section>
</template>
