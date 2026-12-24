<script setup>
import { ref } from 'vue'
import { today } from '../domain.js'
import { exportBackup, importBackup, resetData } from '../storage/repository.js'
defineProps({ data: Object, ready: Boolean })
const emit = defineEmits(['changed'])
const message = ref('')
const error = ref(false)
const busy = ref(false)
async function run(operation, success, changed = false) {
  busy.value = true
  try {
    await operation()
    message.value = success
    error.value = false
    if (changed) emit('changed')
  } catch (e) { message.value = e.message; error.value = true }
  finally { busy.value = false }
}
function download() {
  return run(async () => {
    const raw = await exportBackup()
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'backup-' + today() + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'Резервная копия выгружена.')
}
async function restore(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (file && confirm('Заменить текущие записи данными из файла?'))
    await run(async () => importBackup(await file.text()), 'Данные восстановлены.', true)
}
function reset() {
  if (confirm('Заменить текущие записи демонстрационными?'))
    return run(resetData, 'Начальное наполнение восстановлено.', true)
}
</script>
<template>
  <section class="panel">
    <div class="section-head"><div><h2>Данные кинотеатра</h2><p>Резервная копия включает фильмы, залы, сеансы и билеты.</p></div></div>
    <div v-if="ready" class="stats">
      <div><strong>{{ data.films.length }}</strong><span>Фильмы</span></div>
      <div><strong>{{ data.halls.length }}</strong><span>Залы</span></div>
      <div><strong>{{ data.sessions.length }}</strong><span>Сеансы</span></div>
      <div><strong>{{ data.tickets.length }}</strong><span>Билеты</span></div>
    </div>
    <fieldset :disabled="busy" class="detail">
      <div class="actions">
        <button @click="download" :disabled="!ready">Выгрузить JSON</button>
        <button class="danger" @click="reset">Сбросить данные</button>
      </div>
      <label>Восстановить из файла JSON<input type="file" accept=".json,application/json" @change="restore"></label>
      <p class="muted">Импорт и сброс заменяют данные после подтверждения. Снимок проверяется до записи.</p>
    </fieldset>
    <p v-if="message" role="status" :class="['notice', error ? 'error' : 'success']">{{ message }}</p>
  </section>
</template>
