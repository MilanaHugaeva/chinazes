<script setup>
import { computed, ref, watch } from 'vue'
import { money, sessionLabel } from '../domain.js'
import { cancelTicket } from '../storage/repository.js'
const props = defineProps({ data: Object })
const emit = defineEmits(['changed'])
const filter = ref('')
const selectedId = ref('')
const busy = ref(false)
const message = ref('')
const error = ref(false)
const rows = computed(() => [...props.data.tickets].filter(row => !filter.value || row.status === filter.value)
  .sort((a, b) => b.soldAt.localeCompare(a.soldAt)))
const selected = computed(() => rows.value.find(row => row.id === selectedId.value))
const session = computed(() => props.data.sessions.find(row => row.id === selected.value?.sessionId))
const revenue = computed(() => props.data.tickets.filter(row => row.status === 'sold')
  .reduce((sum, row) => sum + row.price, 0))
watch(rows, records => {
  if (!records.some(row => row.id === selectedId.value)) selectedId.value = records[0]?.id || ''
}, { immediate: true })
function label(row) {
  const show = props.data.sessions.find(item => item.id === row.sessionId)
  return show.date + ' · ' + sessionLabel(props.data, show) + ' · место ' + row.seat
}
async function cancel() {
  if (!selected.value || !confirm('Отменить продажу билета и освободить место?')) return
  busy.value = true
  try {
    await cancelTicket(selectedId.value)
    message.value = 'Билет отменён, место снова свободно.'
    error.value = false
    emit('changed')
  } catch (e) { message.value = e.message; error.value = true }
  finally { busy.value = false }
}
</script>
<template>
  <section class="panel">
    <div class="section-head"><div><h2>Журнал билетов</h2><p>Все продажи и отмены. Цена сохраняется на момент покупки.</p></div>
      <p class="price">Выручка: {{ money(revenue) }}</p></div>
    <label>Статус<select v-model="filter"><option value="">Все</option><option value="sold">Проданы</option>
      <option value="cancelled">Отменены</option></select></label>
    <div class="split">
      <div><h3>Записей: {{ rows.length }}</h3>
        <select class="list" aria-label="Проданные билеты" size="10" v-model="selectedId" :disabled="busy">
          <option v-for="row in rows" :key="row.id" :value="row.id">{{ label(row) }} · {{ row.status === 'sold' ? 'продан' : 'отменён' }}</option>
        </select>
      </div>
      <article v-if="selected && session" class="detail">
        <h3>Билет № {{ selected.id.slice(0, 8).toUpperCase() }}</h3>
        <p>{{ session.date }} · {{ sessionLabel(data, session) }}</p>
        <dl><dt>Место</dt><dd>{{ selected.seat }}</dd><dt>Возраст</dt><dd>{{ selected.age }}</dd>
          <dt>Цена при продаже</dt><dd>{{ money(selected.price) }}</dd><dt>Статус</dt><dd>{{ selected.status === 'sold' ? 'Продан' : 'Отменён' }}</dd>
          <dt>Время продажи</dt><dd>{{ new Date(selected.soldAt).toLocaleString('ru-RU') }}</dd>
          <dt v-if="selected.cancelledAt">Время отмены</dt><dd v-if="selected.cancelledAt">{{ new Date(selected.cancelledAt).toLocaleString('ru-RU') }}</dd></dl>
        <button class="danger" @click="cancel" :disabled="busy || selected.status !== 'sold'">Отменить билет</button>
        <p v-if="message" role="status" :class="['notice', error ? 'error' : 'success']">{{ message }}</p>
      </article>
      <p v-else class="notice">В журнале нет записей по заданному условию.</p>
    </div>
  </section>
</template>
