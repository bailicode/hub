<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import { useTheme } from '../composables/useTheme'

const emit = defineEmits<{
  openQr: []
}>()

const store = useCatalogStore()
const { isDark, toggleTheme } = useTheme()
const searchEl = ref<HTMLInputElement | null>(null)
const homeUrl = import.meta.env.BASE_URL
const logoUrl = `${homeUrl}images/logo.webp`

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
    e.key === '/' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    document.activeElement?.tagName !== 'INPUT' &&
    document.activeElement?.tagName !== 'TEXTAREA' &&
    document.activeElement?.tagName !== 'SELECT'
  ) {
    e.preventDefault()
    searchEl.value?.focus()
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
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" stroke-linecap="round" />
          </svg>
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
          <kbd v-if="!store.searchQuery" class="search-kbd" aria-hidden="true">/</kbd>
          <button
            v-else
            type="button"
            class="search-clear"
            aria-label="清空搜索关键词"
            @click="store.setSearchQuery('')"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <div class="header-actions">
          <a
            class="nav-pill-link"
            href="https://yezihack.github.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span>博客</span>
          </a>

          <button
            type="button"
            class="nav-pill-link is-qr"
            aria-haspopup="dialog"
            @click="emit('openQr')"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h3v3h-3zM20 14v3M14 20h6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span>视频号</span>
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-pressed="store.viewMode === 'grid'"
            aria-label="卡片网格视图"
            @click="store.setViewMode('grid')"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-pressed="store.viewMode === 'list'"
            aria-label="高密度清单视图"
            @click="store.setViewMode('list')"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn"
            :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
            @click="toggleTheme"
          >
            <svg v-if="isDark" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke-linecap="round" />
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
