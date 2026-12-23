<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const dialogEl = ref<HTMLDialogElement | null>(null)
const qrUrl = `${import.meta.env.BASE_URL}images/wechat-channels-qr.webp`
const logoUrl = `${import.meta.env.BASE_URL}images/logo.webp`

watch(
  () => props.open,
  (next) => {
    const el = dialogEl.value
    if (!el) return
    if (next && !el.open) {
      el.showModal()
    } else if (!next && el.open) {
      el.close()
    }
  },
)

function onDialogClose(): void {
  if (props.open) emit('close')
}

function onBackdropClick(e: MouseEvent): void {
  if (e.target === dialogEl.value) {
    dialogEl.value?.close()
  }
}
</script>

<template>
  <dialog
    ref="dialogEl"
    class="detail-dialog qr-dialog"
    aria-labelledby="qr-dialog-title"
    @close="onDialogClose"
    @click="onBackdropClick"
  >
    <div class="dialog-inner qr-dialog-inner">
      <div class="dialog-header">
        <div class="brand-group">
          <img
            class="brand-logo brand-logo-sm"
            :src="logoUrl"
            alt=""
            width="34"
            height="34"
            decoding="async"
          />
          <div>
            <h2 id="qr-dialog-title" class="dialog-title" style="margin: 0">
              关注「百里觅码」视频号
            </h2>
            <p class="brand-subtitle" style="margin-block-start: 2px">
              微信扫一扫 · 每期 15 秒拆解硬核 GitHub 开源项目
            </p>
          </div>
        </div>

        <button
          type="button"
          class="icon-btn"
          aria-label="关闭视频号二维码弹窗"
          @click="dialogEl?.close()"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <figure class="qr-stage">
        <div class="qr-frame">
          <img
            class="qr-image"
            :src="qrUrl"
            alt="百里觅码微信视频号二维码，微信扫一扫关注"
            width="280"
            height="364"
            decoding="async"
          />
        </div>
        <figcaption class="qr-caption">
          打开微信「扫一扫」识别上方二维码，获取最新开源短视频与避坑指南
        </figcaption>
      </figure>

      <div class="dialog-footer">
        <span class="qr-blog-hint">更多深度长文与技术笔记：</span>
        <a
          class="gh-cta"
          href="https://yezihack.github.io/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>访问博客 yezihack.github.io</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
            <path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </a>
      </div>
    </div>
  </dialog>
</template>
