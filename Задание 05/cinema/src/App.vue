<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import ScheduleTab from './components/ScheduleTab.vue'
import SaleTab from './components/SaleTab.vue'
import EditorTab from './components/EditorTab.vue'
import TicketsTab from './components/TicketsTab.vue'
import DataTab from './components/DataTab.vue'
import HelpTab from './components/HelpTab.vue'
import { listData, storageKey } from './storage/repository.js'

const tabs = ['Расписание', 'Продажа', 'Билеты', 'Сеансы', 'Фильмы', 'Залы', 'Данные', 'Справка']
const tab = ref(tabs[0])
const data = ref({ films: [], halls: [], sessions: [], tickets: [] })
const ready = ref(false)
const loadError = ref('')
const selectedSession = ref(null)
async function refresh() {
  try {
    data.value = await listData()
    ready.value = true
    loadError.value = ''
  } catch (error) {
    ready.value = false
    loadError.value = error.message
  }
}
function goToSale(id) {
  selectedSession.value = { id }
  tab.value = 'Продажа'
}
function onStorage(event) {
  if (event.key === storageKey || event.key === null) refresh()
}
onMounted(() => {
  refresh()
  window.addEventListener('storage', onStorage)
})
onBeforeUnmount(() => window.removeEventListener('storage', onStorage))
</script>

<template>
  <header class="masthead">
    <div class="shell masthead-inner">
      <div>
        <p class="brand">ЛЮМЕН</p>
        <h1>Касса кинотеатра</h1>
      </div>
      <span class="mode">Рабочее место кассира</span>
    </div>
    <nav class="shell nav" aria-label="Разделы кинотеатра">
      <button v-for="name in tabs" :key="name" @click="tab = name"
        :aria-current="tab === name ? 'page' : null">{{ name }}</button>
    </nav>
  </header>
  <main class="shell workspace">
    <p v-if="loadError" role="alert" class="notice error">{{ loadError }}
      Восстановление доступно на вкладке «Данные».</p>
    <p v-else-if="!ready" role="status">Загрузка кинотеатра…</p>
    <template v-if="ready">
      <ScheduleTab v-show="tab === 'Расписание'" :data="data" @sell="goToSale" />
      <SaleTab v-show="tab === 'Продажа'" :data="data" :requested-session="selectedSession" @changed="refresh" />
      <TicketsTab v-show="tab === 'Билеты'" :data="data" @changed="refresh" />
      <EditorTab v-show="tab === 'Сеансы'" kind="sessions" :data="data" @changed="refresh" />
      <EditorTab v-show="tab === 'Фильмы'" kind="films" :data="data" @changed="refresh" />
      <EditorTab v-show="tab === 'Залы'" kind="halls" :data="data" @changed="refresh" />
    </template>
    <DataTab v-show="tab === 'Данные'" :ready="ready" :data="data" @changed="refresh" />
    <HelpTab v-show="tab === 'Справка'" />
  </main>
  <footer class="shell foot">Локальная информационная система кинотеатра</footer>
</template>
