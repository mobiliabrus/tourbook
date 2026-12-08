<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import crypto from './crypto.js'
import { base64ToFile, getSecret } from './util.js'
import { registerImage, getVisibleImages } from './imageRegistry.js'
import AModal from './a-modal.vue'

interface Props {
  name: string
  dir?: string
  hide?: boolean
  alt?: string
  bleed?: boolean
}

const props = defineProps<Props>()

// Check if we're in browser environment
const isBrowser = typeof window !== 'undefined'
const isLocal = isBrowser ? location.hostname === 'localhost' : false
const secretKey = ref(isBrowser ? getSecret() : '')

const baseUrl = (localSuffix = 'docs/assets/') => {
  const repo_name = (window as any).__img_repo_name__ || 'img'
  if (isLocal) {
    return `http://localhost:3000/packages/${repo_name}/${localSuffix}`
  }
  return `/${repo_name}/assets/`
}

const img = ref<HTMLImageElement | undefined>(undefined)
const popoverImg = ref<HTMLImageElement | null>(null)
const modalRef = ref<InstanceType<typeof AModal> | null>(null)
const src = ref<string | undefined>(undefined)
const srcMin = ref<string | undefined>(undefined)
const scale = ref<number | undefined>(undefined)
const loading = ref(false)
const exifInfo = ref<any>(null)
const visible = computed(() => !props.dir?.includes('privacy') || !!secretKey.value)

// --- Global image registry ---
const lazyRef = ref<{ $el: Element } | null>(null)
let unregister: (() => void) | null = null
let pendingEl: Element | null = null
const myId = ref(-1)

const isSlickClone = (el: Element | null) => !!el?.closest('.slick-cloned')

onMounted(() => {
  if (props.hide) return
  pendingEl = lazyRef.value?.$el ?? null
  if (isSlickClone(pendingEl)) return
  const entry = registerImage({ name: props.name, dir: props.dir, el: pendingEl })
  myId.value = entry.id
  unregister = entry.unregister
})

const handlePopoverOpen = () => {
  navList.value = getVisibleImages(secretKey.value)
  if (myId.value === -1 && pendingEl) {
    // Clicked a slick clone — map to the real slide via name+dir
    const key = `${props.dir}|${props.name}`
    const idx = navList.value.findIndex(i => `${i.dir}|${i.name}` === key)
    modalNavIndex.value = idx >= 0 ? idx : 0
  } else {
    const idx = navList.value.findIndex(i => i.id === myId.value)
    modalNavIndex.value = idx >= 0 ? idx : 0
  }
  modalSrc.value = src.value
  modalSrcMin.value = srcMin.value
  nextTick(() => {
    applyFit(true)
  })
}

onBeforeUnmount(() => {
  unregister?.()
})

// --- Modal navigation state ---
const modalSrc = ref<string | undefined>(undefined)
const modalSrcMin = ref<string | undefined>(undefined)
const modalLoading = ref(false)
const modalNavIndex = ref(0)
const navList = ref<{ id: number; name: string; dir?: string }[]>([])

const inGroup = computed(() => navList.value.length > 1)
const hasPrev = computed(() => inGroup.value && modalNavIndex.value > 0)
const hasNext = computed(() => inGroup.value && modalNavIndex.value < navList.value.length - 1)

const onLoad = () => {
  load('min', 'srcMin')
}

// Parse EXIF data from ArrayBuffer
const readExif = async (data: ArrayBuffer | SharedArrayBuffer) => {
  try {
    // @ts-ignore - exifreader module resolution issue with bundler mode
    const ExifReader = await import('exifreader')
    const exifData = await ExifReader.load(data)
    if (exifData) {
      
      // Extract camera info
      exifInfo.value = {
        make: exifData.Make?.description || '',
        model: exifData.Model?.description || '',
        focalLength: exifData.FocalLength?.description || '',
        focalLength35mm: exifData.FocalLengthIn35mmFilm?.description || exifData.FocalLength35efl?.description || '',
        fNumber: exifData.FNumber?.description || '',
        exposureTime: exifData.ExposureTime?.description || ''
      }
    }
  } catch (error) {
    console.warn('Failed to parse EXIF data:', error)
  }
}

const onImageLoad = async (e: Event) => {
  img.value = e.target as HTMLImageElement
  
  // Parse EXIF data for non-encrypted images
  if (!props.dir?.includes('privacy')) {
    try {
      const response = await fetch(img.value.src)
      const arrayBuffer = await response.arrayBuffer()
      await readExif(arrayBuffer)
    } catch (error) {
      console.warn('Failed to load image for EXIF parsing:', error)
    }
  }
}

// After navigation the zoomer may still hold the previous image's pan/zoom.
// fitScale is absolute and clears translation, so the new image always fills
// from a clean state instead of inheriting (black border) or stacking (flicker).
const onModalImgLoad = (e: Event) => {
  popoverImg.value = e.target as HTMLImageElement
  applyFit(false)
}

const handleModalClose = () => {
  navList.value = []
  modalNavIndex.value = 0
  modalSrc.value = undefined
  modalSrcMin.value = undefined
  popoverImg.value = null
}

// Watch for visibility changes to ensure scaling happens even if image was already loaded
watch(visible, (isVisible: boolean) => {
  if (isVisible && img.value) {
    nextTick(() => applyFit(true))
  }
})

const onImageError = (e: Event) => {
  const target = e.target as HTMLImageElement
  const srcPath = target.getAttribute('src')?.split('/').slice(-1).join('')
  console.error(`${srcPath} load error.`)
}

// Computes the fit-to-viewport scale for the current popover (or thumbnail)
// image and stores it, then commands the modal zoomer to that absolute scale.
// animate=true grows/shrinks toward it; false snaps (used on navigation).
const scaleIn = () => {
  const el = popoverImg.value ?? img.value
  if (el) {
    const nw = el.naturalWidth
    const nh = el.naturalHeight
    if (nw && nh) {
      const popoverH = Math.min(nh, window.innerWidth * nh / nw)
      scale.value = window.innerHeight / popoverH
    } else {
      scale.value = window.innerHeight / el.offsetHeight
    }
  }
}

const applyFit = (animate = true) => {
  scaleIn()
  if (!scale.value) return
  if (animate) {
    modalRef.value?.easeScale(scale.value)
  } else {
    modalRef.value?.fitScale(scale.value)
  }
}

const scaleOut = () => {
  scale.value = 0
  modalRef.value?.hardReset()
}

const loadHD = () => {
  load('', 'src')
}

const buildUrl = (subdir: string, filename: string) => {
  return `${baseUrl()}${subdir}${filename}`
}

const requestEncrypted = async (url: string, t: 'src' | 'srcMin') => {
  loading.value = true
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (res.status !== 200) {
      throw new Error(`${url.split('/').slice(-1)} ${res.statusText.toLowerCase()}.`)
    }
    const blob = await res.blob()
    const reader = new FileReader()
    
    return new Promise<void>((resolve, reject) => {
      reader.onload = async function () {
        try {
          const secret = (reader.result as string).split('datatext/plainbase64')[1]
          const base64 = crypto(secret, secretKey.value || '', 'decrypt')
          const decryptedBlob = base64ToFile(base64)
          const blobUrl = URL.createObjectURL(decryptedBlob)
          if (t === 'src') src.value = blobUrl
          else srcMin.value = blobUrl
          
          // Parse EXIF data from decrypted image
          readExif(await decryptedBlob.arrayBuffer())
          
          resolve()
        } catch (e) {
          reject(e)
        }
      }
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } finally {
    loading.value = false
  }
}

const load = async (suffix = '', t: 'src' | 'srcMin' = 'src') => {
  const error = (message: string) => console.warn(message)
  const name = props.name.split('.')[0]
  
  if (props.dir === 'privacy' || props.dir === 'privacy-gif') {
    if (!secretKey.value) return
    const ext = props.dir === 'privacy-gif' ? (suffix ? `${suffix}.g1f` : 'gif') : (suffix ? `${suffix}.webp` : 'webp')
    const filename = suffix ? `${name}.${ext}` : props.name
    const url = buildUrl('privacy/', filename)
    
    try {
      await requestEncrypted(url, t)
    } catch {
      if (isLocal) {
        const fallback = baseUrl('src/') + 'privacy/' + props.name
        if (t === 'src') src.value = fallback
        else srcMin.value = fallback
        error(`${filename} asset load fail, use source instead.`)
      }
    }
  } else if (props.dir === 'animation') {
    const imgUrl = buildUrl('animation/', [props.name, suffix, 'gif'].filter(Boolean).join('.'))
    if (t === 'src') src.value = imgUrl
    else srcMin.value = imgUrl
  } else if (props.dir === 'origin') {
    const imgUrl = buildUrl('', props.name)
    srcMin.value = imgUrl
    src.value = imgUrl
  } else {
    const imgUrl = buildUrl('public/', [props.name, suffix, 'webp'].filter(Boolean).join('.'))
    if (t === 'src') src.value = imgUrl
    else srcMin.value = imgUrl
  }
}

// --- Modal navigation: load a sibling item ---
const loadItemForModal = async (item: { name: string; dir?: string }) => {
  modalRef.value?.hardReset()
  modalLoading.value = true
  modalSrc.value = undefined
  modalSrcMin.value = undefined
  exifInfo.value = null

  const name = item.name.split('.')[0]

  if (item.dir === 'privacy' || item.dir === 'privacy-gif') {
    if (!secretKey.value) { modalLoading.value = false; return }
    const ext = item.dir === 'privacy-gif' ? 'min.g1f' : 'min.webp'
    const filename = `${name}.${ext}`
    const url = buildUrl('privacy/', filename)
    try {
      const res = await fetch(url, { mode: 'cors' })
      if (res.status !== 200) throw new Error('load fail')
      const blob = await res.blob()
      const reader = new FileReader()
      await new Promise<void>((resolve, reject) => {
        reader.onload = async () => {
          try {
            const secret = (reader.result as string).split('datatext/plainbase64')[1]
            const base64 = crypto(secret, secretKey.value || '', 'decrypt')
            const decryptedBlob = base64ToFile(base64)
            const blobUrl = URL.createObjectURL(decryptedBlob)
            modalSrc.value = blobUrl
            modalSrcMin.value = blobUrl
            readExif(await decryptedBlob.arrayBuffer())
            resolve()
          } catch (e) { reject(e) }
        }
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
    } catch {
      if (isLocal) {
        const fallback = baseUrl('src/') + 'privacy/' + item.name
        modalSrc.value = fallback
        modalSrcMin.value = fallback
      }
    }
  } else if (item.dir === 'animation') {
    const imgUrl = buildUrl('animation/', [name, 'gif'].filter(Boolean).join('.'))
    modalSrc.value = imgUrl
    modalSrcMin.value = imgUrl
  } else if (item.dir === 'origin') {
    const imgUrl = buildUrl('', item.name)
    modalSrc.value = imgUrl
    modalSrcMin.value = imgUrl
  } else {
    const imgUrl = buildUrl('public/', [name, 'webp'].filter(Boolean).join('.'))
    modalSrc.value = imgUrl
    modalSrcMin.value = imgUrl
  }

  modalLoading.value = false
}

const navigatePrev = () => {
  if (!hasPrev.value) return
  modalNavIndex.value--
  const item = navList.value[modalNavIndex.value]
  loadItemForModal(item)
  if (item?.el) item.el.scrollIntoView({ block: 'center', behavior: 'auto' })
}

const navigateNext = () => {
  if (!hasNext.value) return
  modalNavIndex.value++
  const item = navList.value[modalNavIndex.value]
  loadItemForModal(item)
  if (item?.el) item.el.scrollIntoView({ block: 'center', behavior: 'auto' })
}
</script>

<template>
  <div :class="{ 'a-img-bleed': bleed }">
    <a-lazyload ref="lazyRef" @load="onLoad" aria-hidden="true">
    <a-placeholder v-if="visible && (!src && !srcMin)"></a-placeholder>
    <a-modal ref="modalRef" v-if="!loading || (src || srcMin)" @popover="handlePopoverOpen" @close="handleModalClose">
      <template #action>
        <div v-if="inGroup" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <button type="button" style="padding:4px 5px;" v-if="hasPrev" @click="navigatePrev">
            <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M608 128L288 512l320 384" fill="none" stroke="#fff" stroke-width="72" stroke-linecap="round" stroke-linejoin="round"></path></svg>
          </button>
          <span v-else></span>
          <button type="button" style="padding:4px 5px;" v-if="hasNext" @click="navigateNext">
            <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M416 128l320 384-320 384" fill="none" stroke="#fff" stroke-width="72" stroke-linecap="round" stroke-linejoin="round"></path></svg>
          </button>
          <span v-else></span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div class="a-img-lefaction">
            <button type="button" style="padding:4px 5px;" v-if="!src" @click="loadHD" :loading="loading">
              <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M128 128h768a42.666667 42.666667 0 0 1 42.666667 42.666667v682.666666a42.666667 42.666667 0 0 1-42.666667 42.666667H128a42.666667 42.666667 0 0 1-42.666667-42.666667V170.666667a42.666667 42.666667 0 0 1 42.666667-42.666667z m192 352V384H256v256h64v-96h85.333333V640H469.333333V384H405.333333v96h-85.333333z m298.666667-32H682.666667a21.333333 21.333333 0 0 1 21.333333 21.333333v85.333334a21.333333 21.333333 0 0 1-21.333333 21.333333h-64v-128zM554.666667 384v256h128a85.333333 85.333333 0 0 0 85.333333-85.333333v-85.333334a85.333333 85.333333 0 0 0-85.333333-85.333333h-128z" fill="#fff"></path></svg>
            </button>
          </div>
          
          <!-- Camera info display -->
          <div v-if="exifInfo && (exifInfo.model || exifInfo.focalLength)" class="a-img-exif-info">
            <span v-if="exifInfo.model" class="exif-item" style="max-width: 88px; overflow: hidden; text-overflow: ellipsis;">
              {{ exifInfo.model }}
            </span>
            <span v-if="exifInfo.focalLength" class="exif-item">
              {{ exifInfo.focalLength }}{{ exifInfo.focalLength35mm ? ` (${exifInfo.focalLength35mm})` : '' }}
            </span>
            <span v-if="exifInfo.fNumber" class="exif-item">{{ exifInfo.fNumber }}</span>
            <!-- <span v-if="exifInfo.exposureTime" class="exif-item">{{ exifInfo.exposureTime }}s</span> -->
          </div>
          
          <div class="a-img-righaction">
            <button type="button" style="padding:4px 5px;" @click="applyFit(true)">
              <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M149.333333 394.666667c17.066667 0 32-14.933333 32-32v-136.533334l187.733334 187.733334c6.4 6.4 14.933333 8.533333 23.466666 8.533333s17.066667-2.133333 23.466667-8.533333c12.8-12.8 12.8-32 0-44.8l-187.733333-187.733334H362.666667c17.066667 0 32-14.933333 32-32s-14.933333-32-32-32H149.333333c-4.266667 0-8.533333 0-10.666666 2.133334-8.533333 4.266667-14.933333 10.666667-19.2 17.066666-2.133333 4.266667-2.133333 8.533333-2.133334 12.8v213.333334c0 17.066667 14.933333 32 32 32zM874.666667 629.333333c-17.066667 0-32 14.933333-32 32v136.533334L642.133333 597.333333c-12.8-12.8-32-12.8-44.8 0s-12.8 32 0 44.8l200.533334 200.533334H661.333333c-17.066667 0-32 14.933333-32 32s14.933333 32 32 32h213.333334c4.266667 0 8.533333 0 10.666666-2.133334 8.533333-4.266667 14.933333-8.533333 17.066667-17.066666 2.133333-4.266667 2.133333-8.533333 2.133333-10.666667V661.333333c2.133333-17.066667-12.8-32-29.866666-32zM381.866667 595.2l-200.533334 200.533333V661.333333c0-17.066667-14.933333-32-32-32s-32 14.933333-32 32v213.333334c0 4.266667 0 8.533333 2.133334 10.666666 4.266667 8.533333 8.533333 14.933333 17.066666 17.066667 4.266667 2.133333 8.533333 2.133333 10.666667 2.133333h213.333333c17.066667 0 32-14.933333 32-32s-14.933333-32-32-32h-136.533333l200.533333-200.533333c12.8-12.8 12.8-32 0-44.8s-29.866667-10.666667-42.666666 0zM904.533333 138.666667c0-2.133333 0-2.133333 0 0-4.266667-8.533333-10.666667-14.933333-17.066666-17.066667-4.266667-2.133333-8.533333-2.133333-10.666667-2.133333H661.333333c-17.066667 0-32 14.933333-32 32s14.933333 32 32 32h136.533334l-187.733334 187.733333c-12.8 12.8-12.8 32 0 44.8 6.4 6.4 14.933333 8.533333 23.466667 8.533333s17.066667-2.133333 23.466667-8.533333l187.733333-187.733333V362.666667c0 17.066667 14.933333 32 32 32s32-14.933333 32-32V149.333333c-2.133333-4.266667-2.133333-8.533333-4.266667-10.666666z" fill="#fff"></path></svg>
            </button>
            <button type="button" style="padding:4px 5px;" @click="scaleOut">
              <svg viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M313.6 358.4H177.066667c-17.066667 0-32 14.933333-32 32s14.933333 32 32 32h213.333333c4.266667 0 8.533333 0 10.666667-2.133333 8.533333-4.266667 14.933333-8.533333 17.066666-17.066667 2.133333-4.266667 2.133333-8.533333 2.133334-10.666667v-213.333333c0-17.066667-14.933333-32-32-32s-32 14.933333-32 32v136.533333L172.8 125.866667c-12.8-12.8-32-12.8-44.8 0-12.8 12.8-12.8 32 0 44.8l185.6 187.733333zM695.466667 650.666667H832c17.066667 0 32-14.933333 32-32s-14.933333-32-32-32H618.666667c-4.266667 0-8.533333 0-10.666667 2.133333-8.533333 4.266667-14.933333 8.533333-17.066667 17.066667-2.133333 4.266667-2.133333 8.533333-2.133333 10.666666v213.333334c0 17.066667 14.933333 32 32 32s32-14.933333 32-32v-136.533334l200.533333 200.533334c6.4 6.4 14.933333 8.533333 23.466667 8.533333s17.066667-2.133333 23.466667-8.533333c12.8-12.8 12.8-32 0-44.8l-204.8-198.4zM435.2 605.866667c-4.266667-8.533333-8.533333-14.933333-17.066667-17.066667-4.266667-2.133333-8.533333-2.133333-10.666666-2.133333H192c-17.066667 0-32 14.933333-32 32s14.933333 32 32 32h136.533333L128 851.2c-12.8 12.8-12.8 32 0 44.8 6.4 6.4 14.933333 8.533333 23.466667 8.533333s17.066667-2.133333 23.466666-8.533333l200.533334-200.533333V832c0 17.066667 14.933333 32 32 32s32-14.933333 32-32V618.666667c-2.133333-4.266667-2.133333-8.533333-4.266667-12.8zM603.733333 403.2c4.266667 8.533333 8.533333 14.933333 17.066667 17.066667 4.266667 2.133333 8.533333 2.133333 10.666667 2.133333h213.333333c17.066667 0 32-14.933333 32-32s-14.933333-32-32-32h-136.533333L896 170.666667c12.8-12.8 12.8-32 0-44.8-12.8-12.8-32-12.8-44.8 0l-187.733333 187.733333V177.066667c0-17.066667-14.933333-32-32-32s-32 14.933333-32 32v213.333333c2.133333 4.266667 2.133333 8.533333 4.266666 12.8z" fill="#fff"></path></svg>
            </button>
          </div>
        </div>
      </template>
      <template #popover>
        <template v-if="inGroup">
          <img v-if="modalSrc || modalSrcMin" class="a-img-popover-item" :src="modalSrc || modalSrcMin" :alt="navList[modalNavIndex]?.name" @load="onModalImgLoad" />
          <div v-else-if="modalLoading" class="a-img-popover-loading" aria-hidden="true">
            <span class="a-img-popover-spinner"></span>
          </div>
        </template>
        <img v-else class="a-img-popover-item" :src="visible ? (src || srcMin) : undefined" :alt="name" />
      </template>
      <template #default>
        <img v-if="visible && hide && (src || srcMin)" src="data:image/gif;base64,R0lGODlhAQABAIAAAMLCwgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==" style="width:100vw;height:56.25vw;max-height:30vh" />
        <img v-if="visible && !hide && (src || srcMin)" :src="src || srcMin" :alt="name" @load="onImageLoad" @error="onImageError" class="a-img-thumb" />
        <div v-if="alt && visible && (src || srcMin)" class="a-img-caption">{{ alt }}</div>
      </template>
    </a-modal>
    </a-lazyload>
  </div>
</template>

<style scoped>
.a-img-popover-item {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  left: 0;
  margin: auto;
}

.a-img-popover-loading {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.a-img-popover-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: rgba(255, 255, 255, 0.85);
  border-radius: 50%;
  animation: a-img-popover-spin 0.8s linear infinite;
}

@keyframes a-img-popover-spin {
  to { transform: rotate(360deg); }
}

.a-img-left-action {
  width: 50%;
  text-align: left;
  float: left;
}

.a-img-right-action {
  width: 50%;
  text-align: right;
  float: right;
}

.a-img-exif-info {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #fff;
  font-size: 12px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 4px 8px;
  max-width: calc(100vw - 114px);
  white-space: nowrap;
  overflow: hidden;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.exif-item {
  opacity: 0.9;
}

.a-img-thumb {
  width: 100%;
}

/* Full-bleed on mobile, like the map: break past the 24px content padding, revert on desktop. */
@media (max-width: 639px) {
  .a-img-bleed {
    width: 100vw;
    margin-left: -24px;
    margin-right: -24px;
  }
}

.a-img-caption {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
  color: var(--vp-c-text-3);
}
</style>