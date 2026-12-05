<script setup lang="ts">
import { computed } from 'vue'
import Map from '../ol-map/Map.vue'
import type { FlightRecord } from './flight-store'
import { AIRPORTS } from './airports'

const props = defineProps<{
  flights: FlightRecord[]
  activeIndex: number
}>()

const flightsString = computed(() => {
  return props.flights
    .map((f) => {
      const dep = AIRPORTS[f.departure]
      const dest = AIRPORTS[f.destination]
      if (!dep || !dest) return null
      return `${dep.lng},${dep.lat}~${dest.lng},${dest.lat};1`
    })
    .filter(Boolean)
    .join('|')
})

const pointsString = computed(() => {
  const visited = new Set<string>()
  const codes: string[] = []
  props.flights.forEach((f) => {
    if (!visited.has(f.departure)) { visited.add(f.departure); codes.push(f.departure) }
    if (!visited.has(f.destination)) { visited.add(f.destination); codes.push(f.destination) }
  })
  return codes
    .map((code) => {
      const apt = AIRPORTS[code]
      if (!apt) return null
      return `${apt.lng},${apt.lat},${code}`
    })
    .filter(Boolean)
    .join('|')
})
</script>

<template>
  <Map
    theme="dataviz"
    :flights="flightsString"
    :points="pointsString"
    :active-flight="activeIndex"
    :padding="[40, 40, 40, 40]"
    :zoom="8"
    height="100%"
  />
</template>
