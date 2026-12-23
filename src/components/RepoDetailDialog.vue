<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import { formatDate, formatStars } from '../utils/format'

const store = useCatalogStore()
const dialogEl = ref<HTMLDialogElement | null>(null)
const copied = ref(false)

const repo = computed(() => store.activeDetailRepo)
const categoryInfo = computed(() =>
  repo.value ? store.categoryMap.get(repo.value.category) : undefined,
)

watch(
  () => store.activeDetailRepo,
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
  if (store.activeDetailRepo) {
    store.closeDetail()
  }
}

function onBackdropClick(e: MouseEvent): void {
  if (e.target === dialogEl.value) {
    dialogEl.value?.close()
  }
}

function pickTagAndClose(tag: string): void {
  store.toggleTag(tag)
  dialogEl.value?.close()
}

async function copyUrl(): Promise<void> {
  if (!repo.value) return
  try {
    await navigator.clipboard.writeText(repo.value.githubUrl)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialogEl"
    class="detail-dialog"
    aria-labelledby="detail-dialog-title"
    @close="onDialogClose"
    @click="onBackdropClick"
  >
    <div v-if="repo" class="dialog-inner">
      <div class="dialog-header">
        <div>
          <div class="card-top-left">
            <span class="episode-badge">#{{ repo.episodeLabel }}</span>
            <span v-if="categoryInfo" class="cat-badge">
              <span class="cat-dot" :style="{ backgroundColor: categoryInfo.accent }" aria-hidden="true" />
              <span>{{ categoryInfo.name }}</span>
            </span>
          </div>
          <h2 id="detail-dialog-title" class="dialog-title">
            {{ repo.oneLiner }}
          </h2>
          <div class="repo-slug-line" style="margin-block-start: 4px">
            <span>{{ repo.fullName }}</span>
            <span v-if="repo.shortTitle && repo.shortTitle !== repo.oneLiner">
              · 视频标题：{{ repo.shortTitle }}
            </span>
          </div>
        </div>

        <button
          type="button"
          class="icon-btn"
          aria-label="关闭仓库详情"
          @click="dialogEl?.close()"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <div class="dialog-meta-grid">
        <div>
          <div class="dialog-stat-label">GitHub Stars</div>
          <div class="dialog-stat-val">★ {{ formatStars(repo.stars) }}</div>
        </div>
        <div>
          <div class="dialog-stat-label">Forks</div>
          <div class="dialog-stat-val">{{ formatStars(repo.forks) }}</div>
        </div>
        <div>
          <div class="dialog-stat-label">主语言</div>
          <div class="dialog-stat-val">{{ repo.language ?? '综合' }}</div>
        </div>
        <div>
          <div class="dialog-stat-label">开源协议</div>
          <div class="dialog-stat-val">{{ repo.license ?? '见仓库' }}</div>
        </div>
        <div>
          <div class="dialog-stat-label">最近更新</div>
          <div class="dialog-stat-val">{{ formatDate(repo.pushedAt) }}</div>
        </div>
      </div>

      <p class="dialog-body">{{ repo.summary }}</p>

      <div class="card-tags">
        <button
          v-for="tag in repo.tags"
          :key="tag"
          type="button"
          class="card-tag-btn"
          @click="pickTagAndClose(tag)"
        >
          #{{ tag }}
        </button>
      </div>

      <div class="dialog-footer">
        <div class="card-actions-left">
          <button type="button" class="subtle-btn" @click="copyUrl">
            {{ copied ? '已复制仓库链接' : '复制 GitHub 链接' }}
          </button>
          <a
            v-if="repo.homepage"
            class="subtle-btn"
            style="text-decoration: none"
            :href="repo.homepage"
            target="_blank"
            rel="noopener noreferrer"
          >
            官网 / 文档 ↗
          </a>
        </div>

        <a
          class="gh-cta"
          :href="repo.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>打开 GitHub 仓库</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
            <path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </a>
      </div>
    </div>
  </dialog>
</template>
