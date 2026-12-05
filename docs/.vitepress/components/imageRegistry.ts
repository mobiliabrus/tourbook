import { ref } from 'vue'

export interface RegisteredImage {
  id: number
  name: string
  dir?: string
  el?: Element | null
}

const images = ref<RegisteredImage[]>([])
let nextId = 0

export function registerImage(item: { name: string; dir?: string; el?: Element | null }) {
  const id = nextId++
  const entry: RegisteredImage = { id, name: item.name, dir: item.dir, el: item.el }
  images.value.push(entry)

  const update = (el: Element | null) => { entry.el = el }

  const unregister = () => {
    const idx = images.value.findIndex(i => i.id === id)
    if (idx >= 0) images.value.splice(idx, 1)
  }

  return { id, update, unregister }
}

export function getImages() {
  return images.value
}

function compareDom(a?: Element | null, b?: Element | null): number {
  if (!a || !b) return 0
  const pos = a.compareDocumentPosition(b)
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1
  return 0
}

export function getVisibleImages(secretKey: string) {
  return images.value
    .filter(img => !img.dir?.includes('privacy') || !!secretKey)
    .slice()
    .sort((a, b) => compareDom(a.el, b.el))
}
