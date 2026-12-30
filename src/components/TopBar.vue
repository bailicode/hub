<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import { useTheme } from '../composables/useTheme'
import UiIcon from './UiIcon.vue'

const emit = defineEmits<{
  openQr: []
}>()

const store = useCatalogStore()
const { isDark, toggleTheme } = useTheme()
const searchEl = ref<HTMLInputElement | null>(null)
const homeUrl = import.meta.env.BASE_URL
const logoUrl = `${homeUrl}images/logo.svg`
const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'

function onBrandHomeClick(e: MouseEvent): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return
  }
  e.preventDefault()
  const targetUrl = new URL(homeUrl, window.location.origin).href
  if (window.location.href === targetUrl) {
    window.location.reload()
  } else {
    window.location.assign(targetUrl)
  }
}

function onGlobalKeydown(e: KeyboardEvent): void {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k' &&
    !e.altKey &&
    !e.shiftKey &&
    !e.isComposing
  ) {
    e.preventDefault()
    searchEl.value?.focus()
    searchEl.value?.select()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <header class="site-header">
    <div class="container masthead-row">
      <a
        class="brand-group brand-home-link"
        :href="homeUrl"
        aria-label="百里觅码 · 返回首页并刷新"
        title="返回首页并刷新"
        @click="onBrandHomeClick"
      >
        <img
          class="brand-logo"
          :src="logoUrl"
          alt="百里觅码"
          width="40"
          height="40"
          decoding="async"
        />
        <div class="brand-copy">
          <h1 class="brand-title">
            <span>百里觅码 · 开源仓库全览</span>
            <span class="brand-tag">REVERSE INDEX</span>
          </h1>
          <p class="brand-subtitle">
            按期号倒序收录 · 一句话看懂每个 GitHub 仓库做什么的
          </p>
        </div>
      </a>

      <div class="header-controls">
        <div class="search-box">
          <label for="repo-search" class="visually-hidden">搜索期号、仓库名、中文用途或标签</label>
          <UiIcon name="search" :size="16" class="search-icon" />
          <input
            id="repo-search"
            ref="searchEl"
            type="search"
            class="search-input"
            autocomplete="off"
            placeholder="搜 #147 / 仓库 / 用途 / 标签…"
            :value="store.searchQuery"
            @input="store.setSearchQuery(($event.target as HTMLInputElement).value)"
          />
          <kbd v-if="!store.searchQuery" class="search-kbd" aria-hidden="true">{{ shortcutLabel }}</kbd>
          <button
            v-else
            type="button"
            class="search-clear"
            aria-label="清空搜索关键词"
            @click="store.setSearchQuery('')"
          >
            <UiIcon name="close" :size="14" />
          </button>
        </div>

        <div class="header-actions">
          <a
            class="icon-btn"
            href="https://www.bailicode.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="主站主页 www.bailicode.com"
            title="主站主页 · www.bailicode.com"
          >
            <UiIcon name="home" :size="16" />
          </a>

          <a
            class="icon-btn"
            href="https://x.com/bailicode"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="X 关于 @bailicode"
            title="X 关于 · x.com/bailicode"
          >
            <UiIcon name="x" :size="15" />
          </a>

          <button
            type="button"
            class="icon-btn is-qr"
            aria-haspopup="dialog"
            aria-label="微信视频号二维码"
            title="微信视频号"
            @click="emit('openQr')"
          >
            <UiIcon name="wechat" :size="16" />
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-pressed="store.viewMode === 'grid'"
            aria-label="卡片网格视图"
            @click="store.setViewMode('grid')"
          >
            <UiIcon name="grid" :size="16" />
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-pressed="store.viewMode === 'list'"
            aria-label="高密度清单视图"
            @click="store.setViewMode('list')"
          >
            <UiIcon name="list" :size="16" />
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
            @click="toggleTheme"
          >
            <UiIcon v-if="isDark" name="sun" :size="16" />
            <UiIcon v-else name="moon" :size="16" />
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
