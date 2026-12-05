import { fromLonLat, get as getProjection } from 'ol/proj';
import LineString from 'ol/geom/LineString';
import Feature from 'ol/Feature';
import { Style, Stroke } from 'ol/style';

const webMercatorProjection = getProjection('EPSG:3857')

function createArcCoordinates(
  start: [number, number],
  end: [number, number],
  heightFactor: number,
  numPoints = 80
): [number, number][] {
  const p1 = fromLonLat(start, webMercatorProjection)
  const p2 = fromLonLat(end, webMercatorProjection)

  const midX = (p1[0] + p2[0]) / 2
  const midY = (p1[1] + p2[1]) / 2

  const dx = p2[0] - p1[0]
  const dy = p2[1] - p1[1]
  const len = Math.sqrt(dx * dx + dy * dy)

  if (len === 0) return [p1 as [number, number]]

  const nx = -dy / len
  const ny = dx / len

  const ctrlX = midX + nx * heightFactor
  const ctrlY = midY + ny * heightFactor

  const coords: [number, number][] = []
  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints
    const x =
      (1 - t) * (1 - t) * p1[0] +
      2 * (1 - t) * t * ctrlX +
      t * t * p2[0]
    const y =
      (1 - t) * (1 - t) * p1[1] +
      2 * (1 - t) * t * ctrlY +
      t * t * p2[1]
    coords.push([x, y])
  }
  return coords
}

function computeOverlapOffsets(flights: any[][]): number[] {
  const groups = new globalThis.Map<string, number[]>()

  flights.forEach((_, i) => {
    const [start, end] = flights[i]
    const key = `${start[0]},${start[1]}|${end[0]},${end[1]}`
    const arr = groups.get(key) || []
    arr.push(i)
    groups.set(key, arr)
  })

  const offsets = new Array(flights.length).fill(1)

  groups.forEach((indices) => {
    if (indices.length === 1) {
      offsets[indices[0]] = 1
    } else {
      indices.forEach((idx, pos) => {
        offsets[idx] = 0.7 + pos * 0.5
      })
    }
  })

  return offsets
}

function createChevronCoords(
  center: [number, number],
  angle: number,
  size: number
): [number, number][] {
  // Chevron ">" pointing along angle direction
  const halfSpread = Math.PI * 0.82
  const p1: [number, number] = [
    center[0] + size * Math.cos(angle - halfSpread),
    center[1] + size * Math.sin(angle - halfSpread),
  ]
  const p2: [number, number] = [
    center[0] + size * Math.cos(angle + halfSpread),
    center[1] + size * Math.sin(angle + halfSpread),
  ]
  return [p1, center, p2]
}

export interface FlightLayerOptions {
  activeIndex?: number
}

export function createFlights(
  vectorSource: any,
  flights: any[][],
  options: FlightLayerOptions = {}
) {
  const { activeIndex = -1 } = options
  const offsets = computeOverlapOffsets(flights)

  flights.forEach((data, i) => {
    const [start, end, times] = data
    const startCoord = [Number(start[0]), Number(start[1])] as [number, number]
    const endCoord = [Number(end[0]), Number(end[1])] as [number, number]

    if (!startCoord.every(Number.isFinite) || !endCoord.every(Number.isFinite)) return

    const p1 = fromLonLat(startCoord, webMercatorProjection)
    const p2 = fromLonLat(endCoord, webMercatorProjection)
    const dist = Math.sqrt((p2[0] - p1[0]) ** 2 + (p2[1] - p1[1]) ** 2)

    const heightFactor = dist * 0.3 * offsets[i]
    const arcCoords = createArcCoordinates(startCoord, endCoord, heightFactor)
    const isActive = i === activeIndex

    const lineColor = isActive ? '#FF6D00' : 'rgba(120, 120, 120, 0.4)'
    const lineWidth = isActive ? 3 : 1.5

    // Arc line
    const lineFeature = new Feature({ geometry: new LineString(arcCoords) })
    lineFeature.setStyle(
      new Style({ stroke: new Stroke({ color: lineColor, width: lineWidth }) })
    )
    vectorSource.addFeature(lineFeature)

    // Chevron arrow at midpoint
    if (arcCoords.length >= 5) {
      const mid = Math.floor(arcCoords.length / 2)
      const before = arcCoords[mid - 2]
      const after = arcCoords[mid + 2]
      const angle = Math.atan2(after[1] - before[1], after[0] - before[0])

      const chevronSize = 25000
      const chevronCoords = createChevronCoords(arcCoords[mid], angle, chevronSize)
      const chevronFeature = new Feature({ geometry: new LineString(chevronCoords) })
      chevronFeature.setStyle(
        new Style({
          stroke: new Stroke({
            color: isActive ? '#FF6D00' : 'rgba(120, 120, 120, 0.5)',
            width: isActive ? 3 : 1.5,
            lineCap: 'round',
            lineJoin: 'round',
          }),
        })
      )
      vectorSource.addFeature(chevronFeature)
    }
  })
}
