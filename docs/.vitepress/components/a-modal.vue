<script setup lang="ts">
import { ref, nextTick } from 'vue'
import Close from './a-close.vue'
import Zoomer from './a-zoomer/index.vue'

const emit = defineEmits(['popover', 'close'])

const visible = ref(false)
const zoomerRef = ref<InstanceType<typeof Zoomer> | null>(null)

const pop = () => {
  visible.value = true
  emit('popover')
  document.body.style.overflowY = 'hidden'
}

const close = () => {
  visible.value = false
  document.body.style.overflowY = 'auto'
  zoomerRef.value?.hardReset()
  emit('close')
}

const easeScale = (s: number) => {
  if (zoomerRef.value) {
    zoomerRef.value.easeScale(s)
  }
}

const fitScale = (s: number) => {
  if (zoomerRef.value) {
    zoomerRef.value.fitScale(s)
  }
}

const hardReset = () => {
  if (zoomerRef.value) {
    zoomerRef.value.hardReset()
  }
}

defineExpose({ easeScale, fitScale, hardReset })
</script>

<template>
  <Teleport :disabled="!visible" to="body">
    <div style="line-height: initial; margin: 12px 0" aria-hidden="true">
      <div v-if="visible" class="a-modal-wrapper">
        <div class="a-modal-close" @click="close">
          <Close />
        </div>
        <div class="a-modal-actions">
          <slot name="action"></slot>
        </div>
        <Zoomer ref="zoomerRef" style="width:100%;height:100%;">
          <slot name="popover"></slot>
        </Zoomer>
      </div>
      <div @click="pop">
        <slot name="default"></slot>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="less">
.a-modal-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  height: 100%;
  width: 100%;
  background: #000;
  z-index: 2147483647;
  overflow: hidden;
  transform: translateZ(0);
}

.a-modal-close {
  position: absolute;
  right: 12px;
  top: 12px;
  z-index: 2147483646;
  color: #fff;
}

.a-modal-actions {
  position: absolute;
  left: 0;
  width: 100%;
  bottom: 0;
  margin-bottom: 24px;
  padding: 12px 12px;
  z-index: 2147483646;
}
</style>
