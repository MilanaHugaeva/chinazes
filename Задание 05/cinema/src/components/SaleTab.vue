<script setup>
import { computed, ref, watch } from 'vue'
import { today, sortedSessions, sessionInfo, sessionLabel, money } from '../domain.js'
import { sellTicket } from '../storage/repository.js'

const props = defineProps({ data: Object, requestedSession: Object })
const emit = defineEmits(['changed'])
const day = ref(today())
const selectedId = ref('')
const seat = ref('')
const age = ref('')
const busy = ref(false)
const message = ref('')
const error = ref(false)
const sessions = computed(() => sortedSessions(props.data.sessions).filter(row => row.date === day.value))
const selected = computed(() => sessionInfo(props.data, sessions.value.find(row => row.id === selectedId.value)))
const freeSeats = computed(() => selected.value ? Array.from({ length: selected.value.hall.capacity }, (_, i) => i + 1)
  .filter(n => !selected.value.occupied.includes(n)) : [])
const canSell = computed(() => selected.value && freeSeats.value.includes(seat.value) &&
  Number.isInteger(age.value) && age.value >= selected.value.film.rating && age.value <= 120)
watch(sessions, rows => {
  if (!rows.some(row => row.id === selectedId.value)) selectedId.value = rows[0]?.id || ''
}, { immediate: true })
watch(() => props.requestedSession, request => {
  const id = request?.id
  const session = props.data.sessions.find(row => row.id === id)
  if (session) { day.value = session.date; selectedId.value = session.id; seat.value = '' }
}, { immediate: true })
watch(selectedId, () => { seat.value = ''; message.value = '' })
watch(freeSeats, rows => { if (!rows.includes(seat.value)) seat.value = '' })
async function sell() {
  busy.value = true
  try {
    const ticket = await sellTicket(selectedId.value, seat.value, age.value)
    message.value = 'Билет продан. Место ' + ticket.seat + ', ' + money(ticket.price) + '.'
    error.value = false
    seat.value = ''
    age.value = ''
    emit('changed')
  } catch (e) {
    message.value = e.message
    error.value = true
    emit('changed')
  } finally { busy.value = false }
}
</script>
<template>
  <section class="panel">
    <div class="section-head"><div><h2>Продажа билета</h2><p>Выберите сеанс, свободное место и возраст зрителя.</p></div></div>
    <div class="split sales">
      <div>
        <label>Дата сеанса<input type="date" v-model="day" :disabled="busy"></label>
        <label>Сеанс<select class="list" aria-label="Сеанс для продажи" size="8" v-model="selectedId" :disabled="busy">
          <option v-for="row in sessions" :key="row.id" :value="row.id">{{ sessionLabel(data, row) }}</option>
        </select></label>
        <div v-if="selected" class="detail">
          <div class="title-row"><h3>{{ selected.film.title }}</h3><span class="rating">{{ selected.film.rating }}+</span></div>
          <p>{{ selected.hall.name }} · {{ selected.start }}–{{ selected.end }}</p>
          <p class="price">{{ money(selected.price) }}</p>
          <p>Свободно: {{ selected.free }} / {{ selected.hall.capacity }}</p>
        </div>
      </div>
      <div class="detail" v-if="selected">
        <h3>Выбор места</h3>
        <div class="screen">ЭКРАН</div>
        <div class="seats" role="group" aria-label="Места зала">
          <button v-for="n in selected.hall.capacity" :key="n" type="button" class="seat"
            :disabled="busy || selected.occupied.includes(n)" :class="{ chosen: seat === n }"
            :aria-label="'Место ' + n" :aria-pressed="seat === n" @click="seat = n">{{ n }}</button>
        </div>
        <p class="muted">Светлое — свободно, серое — продано, синее — выбрано.</p>
        <form @submit.prevent="sell">
          <fieldset :disabled="busy">
            <div class="filters compact">
              <label>Свободное место<select v-model="seat" required><option value="" disabled>Выберите место</option>
                <option v-for="n in freeSeats" :value="n" :key="n">{{ n }}</option>
              </select></label>
              <label>Возраст зрителя<input v-model.number="age" type="number" min="0" max="120" required></label>
            </div>
            <p v-if="Number.isInteger(age) && age < selected.film.rating" role="alert" class="notice warning">
              Продажа запрещена: фильм {{ selected.film.rating }}+.
            </p>
            <button type="submit" :disabled="!canSell || busy">{{ busy ? 'Сохранение…' : 'Продать билет' }}</button>
          </fieldset>
        </form>
        <p v-if="message" role="status" :class="['notice', error ? 'error' : 'success']">{{ message }}</p>
      </div>
      <p v-else class="notice">На выбранную дату сеансов нет.</p>
    </div>
  </section>
</template>
