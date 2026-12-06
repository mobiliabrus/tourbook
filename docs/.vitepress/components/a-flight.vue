<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vitepress'
import dayjs from 'dayjs'
import FlightMap from './flight/FlightMap.vue'
import Close from './a-close.vue'
import { registerFlight, useFlightStore, type FlightRecord } from './flight/flight-store'
import { AIRPORTS } from './flight/airports'

interface Props {
  flight?: string
  departure: string
  departureTime: string
  destination: string
  arriveTime: string
}

const props = defineProps<Props>()

const route = useRoute()
const myIndex = ref(0)
const modalVisible = ref(false)
const selectedIndex = ref(0)
const { flights } = useFlightStore()

onMounted(() => {
  const record: FlightRecord = {
    flight: props.flight,
    departure: props.departure,
    destination: props.destination,
    departureTime: props.departureTime,
    arriveTime: props.arriveTime,
  }
  myIndex.value = registerFlight(record, route.path)
})

const activeFlight = computed(() => flights.value[selectedIndex.value])

const openModal = () => {
  selectedIndex.value = myIndex.value
  modalVisible.value = true
  document.body.style.overflowY = 'hidden'
}

const scrollToFlight = (index: number) => {
  const el = document.querySelector(`[data-flight-index="${index}"]`)
  if (el) el.scrollIntoView({ block: 'center', behavior: 'auto' })
}

const closeModal = () => {
  modalVisible.value = false
  document.body.style.overflowY = 'auto'
}

const goPrev = () => {
  if (selectedIndex.value > 0) { selectedIndex.value--; scrollToFlight(selectedIndex.value) }
}

const goNext = () => {
  if (selectedIndex.value < flights.value.length - 1) { selectedIndex.value++; scrollToFlight(selectedIndex.value) }
}

const DATE_ONLY_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const toDayValue = (value: string) => (DATE_ONLY_ISO.test(value) ? value.slice(0, 10) : value)
const hasClock = (value: string) => /\d{1,2}:\d{2}/.test(toDayValue(value))
const dayLabel = (value: string) => dayjs(toDayValue(value)).format('D MMM')
const dayLabelWithYear = (value: string) => dayjs(toDayValue(value)).format('D MMM YYYY')
const clockLabel = (value: string) => dayjs(value).format('HH:mm')

const departureTimeLocale = computed(() => {
  const v = props.departureTime
  if (!hasClock(v)) return dayLabel(v)
  return `${dayLabel(v)}, ${clockLabel(v)}`
})

const arriveTimeLocale = computed(() => {
  const v = props.arriveTime
  if (!hasClock(v)) return dayLabel(v)
  if (dayjs(toDayValue(props.departureTime)).diff(toDayValue(v), 'day') === 0) return clockLabel(v)
  return `${dayLabel(v)}, ${clockLabel(v)}`
})

const cityOf = (code: string) => AIRPORTS[code]?.city || code

const totalFlights = computed(() => flights.value.length)
const uniqueCities = computed(() => {
  const set = new Set<string>()
  flights.value.forEach((f) => {
    set.add(f.departure)
    set.add(f.destination)
  })
  return set.size
})
</script>

<template>
  <!-- Inline card -->
  <div class="a-flight" :data-flight-index="myIndex" @click="openModal">
    <div v-if="flight" class="a-flight-no"><span>{{ flight }}</span></div>
    <div class="a-flight-steps">
      <div class="a-flight-step a-flight-step-departure">
        <div class="a-flight-icon">
          <svg viewBox="0 0 1024 1024" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
            <path d="M152.362667 591.594667c2.218667-0.768 5.76 0.810667 8.106666 2.261333 24.661333 15.381333 49.130667 31.04 73.813334 46.357333 2.368 1.472 6.272 2.304 8.725333 1.429334 50.176-18.133333 100.266667-36.522667 150.357333-54.890667 0.853333-0.32 1.6-0.853333 3.050667-1.642667L203.648 285.866667c2.261333-0.981333 4.053333-1.877333 5.888-2.56 23.722667-8.746667 47.530667-17.28 71.146667-26.304 5.077333-1.92 8.32-1.024 12.416 2.24 101.781333 81.472 203.712 162.730666 305.450666 244.266666 5.226667 4.202667 9.258667 4.736 15.466667 2.432 80.96-29.930667 161.984-59.584 243.050667-89.173333 37.738667-13.781333 75.029333 8.554667 80.981333 48.298667 4.074667 27.157333-12.565333 54.101333-39.978667 64.192-63.786667 23.466667-127.637333 46.826667-191.445333 70.229333l-445.653333 163.413333c-32.064 11.776-56.533333 2.986667-76.992-24.704-18.666667-25.301333-39.36-49.088-59.178667-73.557333L85.333333 616.021333c23.04-8.469333 44.970667-16.704 67.029334-24.426666z" fill="currentColor"/>
          </svg>
        </div>
        <div class="a-flight-info">
          <div class="a-flight-code">{{ departure }}</div>
          <div class="a-flight-time">{{ departureTimeLocale }}</div>
        </div>
      </div>
      <div class="a-flight-line"></div>
      <div class="a-flight-step a-flight-step-arrival">
        <div class="a-flight-icon">
          <svg viewBox="0 0 1024 1024" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
            <path d="M128 896h768v42.666667H128v-42.666667z m384-18.133333s-167.936-103.957333-179.413333-112c-33.557333-23.466667-59.690667-44.074667-77.013334-61.44A361.536 361.536 0 0 1 149.333333 448c0-200.298667 162.368-362.666667 362.666667-362.666667s362.666667 162.368 362.666667 362.666667c0 97.493333-38.656 188.885333-106.24 256.426667-17.322667 17.365333-43.456 37.973333-77.013334 61.44-11.477333 8.042667-179.413333 112-179.413333 112zM512 576a128 128 0 1 0 0-256 128 128 0 0 0 0 256z" fill="currentColor"/>
          </svg>
        </div>
        <div class="a-flight-info">
          <div class="a-flight-code">{{ destination }}</div>
          <div class="a-flight-time">{{ arriveTimeLocale }}</div>
        </div>
      </div>
    </div>
  </div>

  <!-- Full-screen modal -->
  <Teleport to="body">
    <div v-if="modalVisible" class="flight-modal">
      <div class="flight-modal-close" @click="closeModal">
        <Close />
      </div>

      <!-- Map: 60% -->
      <div class="flight-modal-map">
        <FlightMap :flights="flights" :active-index="selectedIndex" />
      </div>

      <!-- Info: 40% -->
      <div class="flight-modal-info">
        <div class="flight-nav">
          <button type="button" class="flight-nav-btn" :disabled="selectedIndex === 0" @click="goPrev">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <span class="flight-nav-label">{{ selectedIndex + 1 }} / {{ totalFlights }}</span>
          <button type="button" class="flight-nav-btn" :disabled="selectedIndex === totalFlights - 1" @click="goNext">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>
          </button>
        </div>

        <div class="flight-detail" v-if="activeFlight">
          <div class="flight-detail-route">
            <div class="flight-detail-endpoint">
              <span class="flight-detail-code">{{ activeFlight.departure }}</span>
              <span class="flight-detail-city">{{ cityOf(activeFlight.departure) }}</span>
            </div>
            <div class="flight-detail-arrow">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="4" y1="12" x2="20" y2="12"/><polyline points="14 6 20 12 14 18"/></svg>
            </div>
            <div class="flight-detail-endpoint">
              <span class="flight-detail-code">{{ activeFlight.destination }}</span>
              <span class="flight-detail-city">{{ cityOf(activeFlight.destination) }}</span>
            </div>
          </div>

          <div class="flight-detail-meta">
            <div v-if="activeFlight.flight" class="flight-meta-item">
              <span class="meta-label">Flight</span>
              <span class="meta-value">{{ activeFlight.flight }}</span>
            </div>
            <div class="flight-meta-item">
              <span class="meta-label">Departure</span>
              <span class="meta-value">{{ dayLabelWithYear(activeFlight.departureTime) }}{{ hasClock(activeFlight.departureTime) ? ' ' + clockLabel(activeFlight.departureTime) : '' }}</span>
            </div>
            <div class="flight-meta-item">
              <span class="meta-label">Arrival</span>
              <span class="meta-value">{{ dayLabel(activeFlight.arriveTime) }}{{ hasClock(activeFlight.arriveTime) ? ' ' + clockLabel(activeFlight.arriveTime) : '' }}</span>
            </div>
          </div>
        </div>

        <div class="flight-stats">
          <span class="stat">{{ totalFlights }} flights</span>
          <span class="stat-sep">·</span>
          <span class="stat">{{ uniqueCities }} cities</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* Inline card */
.a-flight {
  position: relative;
  margin: 16px 0;
  padding: 12px 16px;
  background: var(--vp-c-bg-alt, #f6f6f6);
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.a-flight:hover {
  background: var(--vp-c-default-soft, #eee);
}

.a-flight-no {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  color: var(--vp-c-text-3, #999);
  letter-spacing: 0.5px;
}

.a-flight-steps {
  display: flex;
  align-items: center;
  padding-top: 4px;
}

.a-flight-step {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.a-flight-icon {
  color: var(--vp-c-brand-1, #108ee9);
  display: flex;
}

.a-flight-step-arrival .a-flight-icon {
  color: var(--vp-c-text-2, #666);
}

.a-flight-info {
  display: flex;
  flex-direction: column;
}

.a-flight-code {
  font-size: 16px;
  font-weight: 700;
  color: var(--vp-c-text-1, #000);
}

.a-flight-time {
  font-size: 13px;
  color: var(--vp-c-text-2, #666);
}

.a-flight-line {
  flex: 1;
  height: 1px;
  background: var(--vp-c-divider, #ddd);
  margin: 0 12px;
  min-width: 24px;
}

/* Modal */
.flight-modal {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.flight-modal-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  cursor: pointer;
  padding: 6px;
  color: #333;
}

.flight-modal-map {
  flex: 7;
  min-height: 0;
  overflow: hidden;
}

.flight-modal-info {
  flex: 3;
  display: flex;
  flex-direction: column;
  padding: 12px 20px 20px;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
}

/* Navigation */
.flight-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 16px;
}

.flight-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid rgba(0, 0, 0, 0.2);
  border-radius: 50%;
  background: transparent;
  color: #333;
  cursor: pointer;
}

.flight-nav-btn:disabled {
  opacity: 0.2;
  cursor: default;
}

.flight-nav-label {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.6);
}

/* Detail */
.flight-detail {
  flex: 1;
}

.flight-detail-route {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-bottom: 16px;
}

.flight-detail-endpoint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.flight-detail-code {
  font-size: 24px;
  font-weight: 700;
  color: #4FC3F7;
}

.flight-detail-city {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.5);
}

.flight-detail-arrow {
  color: rgba(0, 0, 0, 0.3);
}

.flight-detail-meta {
  display: flex;
  justify-content: center;
  gap: 24px;
  flex-wrap: wrap;
}

.flight-meta-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.meta-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: rgba(0, 0, 0, 0.4);
}

.meta-value {
  font-size: 14px;
  color: rgba(0, 0, 0, 0.85);
}

/* Stats */
.flight-stats {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  margin-top: 12px;
}

.stat {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.5);
}

.stat-sep {
  color: rgba(0, 0, 0, 0.2);
}
</style>

<style>
.flight-modal-map .map-container {
  width: 100% !important;
  height: 100% !important;
  max-height: none !important;
  min-height: 0 !important;
  margin: 0 !important;
  border: 0 !important;
}

.flight-modal-map .fullscreen-hint,
.flight-modal-map .fullscreen-exit {
  display: none;
}
</style>
