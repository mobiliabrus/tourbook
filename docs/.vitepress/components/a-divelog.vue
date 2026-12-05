<script setup lang="ts">
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import Map from './ol-map/index.vue'
import Close from './a-close.vue'
import Lazyload from './a-lazyload.vue'

const isBrowser = typeof window !== 'undefined'
const isLocal = isBrowser ? location.hostname === 'localhost' : false
const imgBaseUrl = () => {
  const repo_name = isBrowser ? ((window as any).__img_repo_name__ || 'img') : 'img'
  if (isLocal) {
    return `http://localhost:3000/packages/${repo_name}/docs/assets/public/`
  }
  return `/${repo_name}/assets/public/`
}

interface DiveRecord {
  no: number | string
  date: string
  location?: string
  point: string
  objective?: string
  conditions?: string
  timein?: string
  timeout?: string
  depth?: number | string
  time?: string
  comment?: string
  buddy?: string | number
  siteMap?: string
}

const props = defineProps<{
  title?: string
  dives: DiveRecord[]
}>()

const selectedIndex = ref(0)
const modalVisible = ref(false)
const flipped = ref(false)

const diveCount = computed(() => props.dives?.length ?? 0)
const activeDive = computed(() => props.dives?.[selectedIndex.value])

const formattedDate = (date: string) => {
  if (!date) return ''
  return dayjs(date).format('D MMM YYYY')
}

const parseDuration = (timeStr: string | undefined): string => {
  if (!timeStr) return ''
  const match = timeStr.match(/(\d+)/)
  return match ? `${match[1]}min` : ''
}

const allDiveSites = computed(() => {
  if (!props.dives) return ''
  return props.dives
    .filter(d => d.point)
    .map(d => `${d.point},${d.location || `Dive ${d.no}`}`)
    .join('|')
})

// For modal map: exclude active dive from divesites to avoid duplicate label
const modalDiveSites = computed(() => {
  if (!props.dives) return ''
  return props.dives
    .filter((d, i) => d.point && i !== selectedIndex.value)
    .map(d => `${d.point},${d.location || `Dive ${d.no}`}`)
    .join('|')
})

const activePoint = computed(() => {
  const dive = activeDive.value
  if (!dive?.point) return ''
  return `${dive.point},${dive.location || `Dive ${dive.no}`}`
})

const openModal = (index: number) => {
  selectedIndex.value = index
  modalVisible.value = true
  flipped.value = false
  document.body.style.overflowY = 'hidden'
}

const closeModal = () => {
  modalVisible.value = false
  document.body.style.overflowY = 'auto'
}

const goPrev = () => {
  if (selectedIndex.value > 0) { selectedIndex.value--; flipped.value = false }
}

const goNext = () => {
  if (selectedIndex.value < diveCount.value - 1) { selectedIndex.value++; flipped.value = false }
}

const toggleFlip = () => {
  flipped.value = !flipped.value
}

const siteMapUrl = computed(() => {
  if (!isBrowser) return ''
  const name = activeDive.value?.siteMap
  if (!name) return ''
  return `${imgBaseUrl()}${name}.webp`
})
</script>

<template>
  <Lazyload>
    <div class="a-divelog" @click="openModal(0)">
      <div style="pointer-events: none">
        <Map v-if="allDiveSites" :divesites="allDiveSites" :padding="[20, 20, 20, 20]" />
      </div>
      <div class="divelog-overlay"></div>
    </div>
  </Lazyload>

  <!-- Full-screen modal -->
  <Teleport to="body">
    <div v-if="modalVisible" class="divelog-modal">
      <div class="divelog-modal-close" @click="closeModal">
        <Close />
      </div>

      <!-- Map: 70% -->
      <div class="divelog-modal-map">
        <Map
          :divesites="modalDiveSites"
          :points="activePoint"
          :center="activeDive?.point || null"
          :zoom="13"
          height="100%"
        />
      </div>

      <!-- Log: 30% -->
      <div class="divelog-modal-log">
        <div class="divelog-nav">
          <div class="divelog-nav-left">
            <button type="button" class="divelog-nav-btn" :disabled="selectedIndex === 0" @click="goPrev">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span class="divelog-nav-label">#{{ activeDive?.no }} · {{ selectedIndex + 1 }}/{{ diveCount }}</span>
            <button type="button" class="divelog-nav-btn" :disabled="selectedIndex === diveCount - 1" @click="goNext">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>
            </button>
          </div>
          <button v-if="siteMapUrl" type="button" class="divelog-flip-btn" @click="toggleFlip">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </button>
        </div>

        <div class="divelog-flip" :class="{ 'is-flipped': flipped }">
          <div class="divelog-flip-inner">
          <div class="divelog-face divelog-front">
            <div class="divelog-grid">
              <div v-if="activeDive?.date" class="divelog-field">
                <span class="field-label">Date</span>
                <span class="field-value">{{ formattedDate(activeDive.date) }}</span>
              </div>
              <div v-if="activeDive?.location" class="divelog-field">
                <span class="field-label">Location</span>
                <span class="field-value">{{ activeDive.location }}</span>
              </div>
              <div v-if="activeDive?.objective" class="divelog-field">
                <span class="field-label">Objective</span>
                <span class="field-value">{{ activeDive.objective }}</span>
              </div>
              <div v-if="activeDive?.conditions" class="divelog-field">
                <span class="field-label">Conditions</span>
                <span class="field-value">{{ activeDive.conditions }}</span>
              </div>
              <div v-if="activeDive?.timein" class="divelog-field">
                <span class="field-label">Time In</span>
                <span class="field-value">{{ activeDive.timein }}</span>
              </div>
              <div v-if="activeDive?.timeout" class="divelog-field">
                <span class="field-label">Time Out</span>
                <span class="field-value">{{ activeDive.timeout }}</span>
              </div>
              <div v-if="activeDive?.depth" class="divelog-field">
                <span class="field-label">Depth</span>
                <span class="field-value">{{ activeDive.depth }}m</span>
              </div>
              <div v-if="activeDive?.time" class="divelog-field">
                <span class="field-label">Bottom Time</span>
                <span class="field-value">{{ activeDive.time }}</span>
              </div>
              <div v-if="activeDive?.buddy" class="divelog-field">
                <span class="field-label">Buddy</span>
                <span class="field-value">#{{ activeDive.buddy }}</span>
              </div>
              <div v-if="activeDive?.comment" class="divelog-field divelog-field-full">
                <span class="field-label">Comment</span>
                <span class="field-value">{{ activeDive.comment }}</span>
              </div>
            </div>
          </div>

          <div class="divelog-face divelog-back">
            <img v-if="siteMapUrl" :src="siteMapUrl" class="divelog-sitemap-img" />
          </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.a-divelog {
  position: relative;
  width: 100vw;
  height: 30vw;
  min-height: 160px;
  max-height: 30vh;
  margin: 16px -24px;
  cursor: pointer;
  overflow: hidden;
  border-top: 1px solid #ccc;
  border-bottom: 1px solid #ccc;
}

@media (min-width: 640px) {
  .a-divelog {
    width: 100%;
    margin: 16px 0;
    border-radius: 8px;
    overflow: hidden;
  }
}

.divelog-overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: transparent;
}

/* Modal */
.divelog-modal {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: #2c2c2c;
  display: flex;
  flex-direction: column;
}

.divelog-modal-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  cursor: pointer;
  padding: 6px;
}

.divelog-modal-map {
  flex: 6;
  min-height: 0;
  overflow: hidden;
}

.divelog-modal-log {
  flex: 4;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.divelog-flip {
  flex: 1;
  min-height: 0;
  position: relative;
  perspective: 800px;
}

.divelog-flip-inner {
  width: 100%;
  height: 100%;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.4s ease;
}

.divelog-flip.is-flipped .divelog-flip-inner {
  transform: rotateY(180deg);
}

.divelog-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  display: flex;
  flex-direction: column;
  padding: 4px 14px 10px;
  overflow-y: auto;
}

.divelog-back {
  transform: rotateY(180deg);
  padding: 0;
}

.divelog-sitemap-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.divelog-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px 4px;
  flex-shrink: 0;
  position: relative;
}

.divelog-nav-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.divelog-flip-btn {
  position: absolute;
  right: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
}

.divelog-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  background: transparent;
  color: #fff;
  cursor: pointer;
}

.divelog-nav-btn:disabled {
  opacity: 0.2;
  cursor: default;
}

.divelog-nav-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

/* Grid */
.divelog-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 0;
}

.divelog-field {
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 30%;
}

.divelog-field-full {
  width: 100%;
}

.field-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: rgba(255, 255, 255, 0.4);
}

.field-value {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.85);
}
</style>

<style>
.a-divelog .map-container {
  width: 100% !important;
  margin: 0 !important;
  border: 0 !important;
}

.divelog-modal-map .map-container {
  width: 100% !important;
  height: 100% !important;
  max-height: none !important;
  min-height: 0 !important;
  margin: 0 !important;
  border: 0 !important;
}

.divelog-modal-map .fullscreen-hint,
.divelog-modal-map .fullscreen-exit {
  display: none;
}
</style>
