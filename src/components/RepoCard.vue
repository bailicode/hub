<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RepoItem, ViewMode } from '../shared/schema'
import { useCatalogStore } from '../stores/catalog'
import { formatStars, getLanguageColor } from '../utils/format'
import UiIcon from './UiIcon.vue'

const props = defineProps<{
  repo: RepoItem
  viewMode: ViewMode
}>()

const store = useCatalogStore()
const copied = ref(false)

const categoryInfo = computed(() => store.categoryMap.get(props.repo.category))
const langColor = computed(() => getLanguageColor(props.repo.language))
const distinctSummary = computed(() => {
  const one = props.repo.oneLiner.replace(/[….\s]+$/, '')
  const sum = props.repo.summary.trim()
  if (!sum || sum === props.repo.oneLiner) return ''
  if (one.length >= 16 && sum.startsWith(one.slice(0, 16))) {
    const rest = sum.slice(one.length).replace(/^[，。；：,\s]+/, '').trim()
    return rest.length >= 8 ? rest : ''
  }
  return sum
})

function isSelectedTag(tag: string): boolean {
  return store.selectedTags.some((t) => t.toLowerCase() === tag.toLowerCase())
}

async function copyUrl(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.repo.githubUrl)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <article
    class="repo-card"
    :class="{ 'is-list': viewMode === 'list' }"
    :data-episode="repo.episodeLabel"
  >
    <template v-if="viewMode === 'grid'">
      <header class="card-top">
        <div class="card-top-left">
          <span class="episode-badge">#{{ repo.episodeLabel }}</span>
          <button
            v-if="categoryInfo"
            type="button"
            class="cat-badge"
            :aria-label="`按分类 ${categoryInfo.name} 过滤`"
            @click="store.setCategory(categoryInfo.slug)"
          >
            <span class="cat-dot" :style="{ backgroundColor: categoryInfo.accent }" aria-hidden="true" />
            <span>{{ categoryInfo.shortName }}</span>
          </button>
        </div>

        <div class="meta-stats">
          <span v-if="repo.language" class="lang-pill">
            <span class="lang-dot" :style="{ backgroundColor: langColor }" aria-hidden="true" />
            <span>{{ repo.language }}</span>
          </span>
          <span class="star-pill" :aria-label="`${repo.stars} 颗星`">
            <UiIcon name="star" :size="13" />
            <span>{{ formatStars(repo.stars) }}</span>
          </span>
        </div>
      </header>

      <h2 class="card-heading">
        <a :href="repo.githubUrl" target="_blank" rel="noopener noreferrer">
          {{ repo.oneLiner }}
        </a>
      </h2>

      <div class="repo-slug-line">
        <a
          class="repo-slug-link"
          :href="repo.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ repo.fullName }}
        </a>
        <span v-if="repo.license" class="license-tag">{{ repo.license }}</span>
      </div>

      <p v-if="distinctSummary" class="card-summary">{{ distinctSummary }}</p>

      <div class="card-tags">
        <button
          v-for="tag in repo.tags"
          :key="tag"
          type="button"
          class="card-tag-btn"
          :class="{ 'is-selected': isSelectedTag(tag) }"
          :aria-pressed="isSelectedTag(tag)"
          @click="store.toggleTag(tag)"
        >
          #{{ tag }}
        </button>
      </div>

      <footer class="card-footer">
        <div class="card-actions-left">
          <button type="button" class="subtle-btn" @click="store.openDetail(repo)">
            <UiIcon name="info" :size="13" />
            <span>详情<span class="visually-hidden"> {{ repo.name }}</span></span>
          </button>
          <button type="button" class="subtle-btn" @click="copyUrl">
            <UiIcon :name="copied ? 'check' : 'copy'" :size="13" />
            <span>{{ copied ? '已复制' : '复制地址' }}<span class="visually-hidden"> {{ repo.name }}</span></span>
          </button>
        </div>

        <a
          class="gh-cta"
          :href="repo.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <UiIcon name="github" :size="14" />
          <span>前往 GitHub</span>
          <span class="visually-hidden"> {{ repo.fullName }}</span>
          <UiIcon name="external-link" :size="12" />
        </a>
      </footer>
    </template>

    <!-- Compact List View -->
    <template v-else>
      <div class="list-id-col">
        <span class="episode-badge">#{{ repo.episodeLabel }}</span>
        <div class="meta-stats">
          <span class="star-pill">
            <UiIcon name="star" :size="12" />
            <span>{{ formatStars(repo.stars) }}</span>
          </span>
        </div>
      </div>

      <div class="list-main-col">
        <h2 class="card-heading">
          <a :href="repo.githubUrl" target="_blank" rel="noopener noreferrer">
            {{ repo.oneLiner }}
          </a>
        </h2>
        <div class="repo-slug-line" style="margin-block-start: 2px">
          <a class="repo-slug-link" :href="repo.githubUrl" target="_blank" rel="noopener noreferrer">
            {{ repo.fullName }}
          </a>
          <span v-if="repo.language" class="lang-pill">
            <span class="lang-dot" :style="{ backgroundColor: langColor }" aria-hidden="true" />
            <span>{{ repo.language }}</span>
          </span>
          <button
            v-if="categoryInfo"
            type="button"
            class="cat-badge"
            @click="store.setCategory(categoryInfo.slug)"
          >
            {{ categoryInfo.shortName }}
          </button>
        </div>
      </div>

      <div class="card-tags">
        <button
          v-for="tag in repo.tags"
          :key="tag"
          type="button"
          class="card-tag-btn"
          :class="{ 'is-selected': isSelectedTag(tag) }"
          :aria-pressed="isSelectedTag(tag)"
          @click="store.toggleTag(tag)"
        >
          #{{ tag }}
        </button>
      </div>

      <footer class="card-footer">
        <button type="button" class="subtle-btn" @click="store.openDetail(repo)">
          <UiIcon name="info" :size="13" />
          <span>详情<span class="visually-hidden"> {{ repo.name }}</span></span>
        </button>
        <a
          class="gh-cta"
          :href="repo.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <UiIcon name="github" :size="13" />
          <span>GitHub</span>
          <span class="visually-hidden"> {{ repo.fullName }}</span>
          <UiIcon name="external-link" :size="11" />
        </a>
      </footer>
    </template>
  </article>
</template>
