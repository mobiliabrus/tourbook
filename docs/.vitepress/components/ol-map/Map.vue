<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useFullscreenWithScroll } from '../../composables/useFullscreenWithScroll';
import { propsType, type VectorStyle } from './constant';
import VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import Close from '../a-close.vue';
import { parsePoints, parseFlights } from './util';
import { createPoints } from './sources/points';
import { createRoute } from './sources/route';
import { createFlights } from './sources/flights';
import { style } from './style';
import diveSiteIcon from './statics/divesite';
import olms from 'ol-mapbox-style';
import Map from 'ol/Map';
import View from 'ol/View';
import type LayerGroup from 'ol/layer/Group';
import { fromLonLat } from 'ol/proj';

const mapRef = ref<HTMLElement | undefined>(undefined);
const mapInstance = ref<Map | LayerGroup | null>(null);

const { handleFullscreen, isFullscreen } = useFullscreenWithScroll();

const props = defineProps(propsType);
const theme = props.theme;
const maxZoom = props.zoom;
const mapHeight = props.height;
const mapPadding = props.padding;
const routeJSON = props.route;
const flightsData = parseFlights(props.flights);
const diveSitesData = parsePoints(props.divesites);
const pointsData = parsePoints(props.points);

const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY || 'K18uxgT9BWfvlkwGw6VG'

let fitView = () => {}
let flightSource: VectorSource | null = null

const renderFlights = () => {
  if (!flightSource || flightsData.length === 0) return
  flightSource.clear()
  createFlights(flightSource, flightsData, { activeIndex: props.activeFlight })
}

const setupLayers = (map: Map) => {
  mapInstance.value = map;
  map.getControls().clear();

  const view = map.getView();

  // General vector layer (points, routes, divesites)
  const vectorSource = new VectorSource();
  createPoints(vectorSource, pointsData);
  createPoints(vectorSource, diveSitesData, { url: diveSiteIcon });
  createRoute(vectorSource, routeJSON);

  const vectorLayer = new VectorLayer({
    source: vectorSource,
    style,
    zIndex: 10,
  });
  map.addLayer(vectorLayer);

  // Dedicated flight layer (re-renderable for highlighting)
  if (flightsData.length > 0) {
    flightSource = new VectorSource();
    createFlights(flightSource, flightsData, { activeIndex: props.activeFlight });

    const flightLayer = new VectorLayer({
      source: flightSource,
      zIndex: 11,
    });
    map.addLayer(flightLayer);
  }

  fitView = () => {
    const extent = vectorSource.getExtent();
    if (extent && extent.length === 4) {
      view.fit(extent, {
        padding: mapPadding,
        maxZoom: maxZoom || 18,
        duration: 0,
      });
    }
  };

  if (routeJSON || flightsData.length > 0 || pointsData.length > 0 || diveSitesData.length > 0) {
    fitView();
  }

  if (props.center) {
    const [lng, lat] = props.center.split(',').map(Number);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      view.setCenter(fromLonLat([lng, lat]));
      view.setZoom(props.zoom || 11);
    }
  }
};

const initMap = () => {
  if (!mapRef.value) return;

  const view = new View({ projection: 'EPSG:3857' });
  const map = new Map({ target: mapRef.value, view });
  setupLayers(map);

  olms(
    map,
    `https://api.maptiler.com/maps/${theme}/style.json?key=${MAPTILER_KEY}`
  ).catch(() => {});
};

const handleFullscreenClick = () => {
  if (mapRef.value) {
    handleFullscreen(mapRef.value);
  }
};

watch(isFullscreen, () => {
  setTimeout(fitView, 0);
});

watch(() => props.center, (val: string | null) => {
  if (!val || !mapInstance.value || !(mapInstance.value instanceof Map)) return;
  const [lng, lat] = val.split(',').map(Number);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
  const view = mapInstance.value.getView();
  view.animate({
    center: fromLonLat([lng, lat]),
    zoom: props.zoom || 11,
    duration: 300,
  });
});

watch(() => props.activeFlight, () => {
  renderFlights();
});

onMounted(() => {
  initMap();
});

onBeforeUnmount(() => {
  if (mapInstance.value && mapInstance.value instanceof Map) {
    mapInstance.value.setTarget(undefined);
    mapInstance.value = null;
  }
});
</script>

<template>
  <div ref="mapRef" class="map-container" :style="{ height: mapHeight }">
    <div class="fullscreen-hint" v-if="!isFullscreen" @click="handleFullscreenClick" />
    <div class="fullscreen-exit" v-else @click="handleFullscreenClick"><Close /></div>
  </div>
</template>

<style>
.ol-overlaycontainer-stopevent {
  display: none;
}
</style>

<style scoped>
.map-container {
  position: relative;
  background-color: #f0f0f0;
  width: 100vw;
  height: 30vw;
  min-height: 160px;
  max-height: 30vh;
  border-top: 1px solid #ccc;
  border-bottom: 1px solid #ccc;
  overflow: hidden;
  margin: 16px -24px;
}

@media (min-width: 640px) {
  .map-container {
    width: 100%;
    margin: 16px 0;
  }
}

.fullscreen-hint {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: transparent;
  z-index: 1;
}

.fullscreen-exit {
  position: absolute;
  top: 15px;
  right: 15px;
  width: 25px;
  height: 25px;
  color: #fff;
  z-index: 9007199254740991;
}
</style>
