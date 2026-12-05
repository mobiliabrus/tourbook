import { ref, type Ref } from 'vue'

export interface FlightRecord {
  flight?: string
  departure: string
  destination: string
  departureTime: string
  arriveTime: string
}

const flights: Ref<FlightRecord[]> = ref([])
let registeredPath = ''

export function registerFlight(record: FlightRecord, pagePath: string): number {
  if (pagePath !== registeredPath) {
    flights.value = []
    registeredPath = pagePath
  }
  flights.value.push(record)
  return flights.value.length - 1
}

export function useFlightStore() {
  return { flights }
}
