<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import type { SortMode } from '../shared/schema'
import UiIcon from './UiIcon.vue'

const store = useCatalogStore()
const showAllTags = ref(false)
const INITIAL_TAG_LIMIT = 18

const visibleTags = computed(() =>
  showAllTags.value ? store.availableTags : store.availableTags.slice(0, INITIAL_TAG_LIMIT),
)

const hasMoreTags = computed(() => store.availableTags.length > INITIAL_TAG_LIMIT)

function isTagSelected(tag: string): boolean {
  return store.selectedTags.some((t) => t.toLowerCase() === tag.toLowerCase())
}

function onSortChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as SortMode
  store.setSortMode(value)
}

function onLanguageChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  store.setLanguage(value)
}
</script>

<template>
  <section class="container filter-section" aria-label="分类与标签筛选">
    <!-- Category navigation -->
    <nav class="category-nav" aria-label="仓库分类">
      <button
        type="button"
        class="cat-pill"
        :class="{ 'is-active': store.activeCategory === 'all' }"
        :aria-pressed="store.activeCategory === 'all'"
        @click="store.setCategory('all')"
      >
        <span>全部分类</span>
        <span class="pill-count">{{ store.categoryCounts.all ?? 0 }}</span>
      </button>

      <button
        v-for="cat in store.categories"
        :key="cat.slug"
        type="button"
        class="cat-pill"
        :class="{ 'is-active': store.activeCategory === cat.slug }"
        :aria-pressed="store.activeCategory === cat.slug"
        @click="store.setCategory(cat.slug)"
      >
        <span class="cat-dot" :style="{ backgroundColor: cat.accent }" aria-hidden="true" />
        <span>{{ cat.shortName }}</span>
        <span class="pill-count">{{ store.categoryCounts[cat.slug] ?? 0 }}</span>
      </button>
    </nav>

    <!-- Multi-tag & Sort bar -->
    <div class="tag-bar">
      <div class="tag-bar-header">
        <div class="tag-bar-label">
          <span>标签过滤</span>
          <div class="segmented" role="group" aria-label="多标签匹配方式">
            <button
              type="button"
              :aria-pressed="store.tagMatchMode === 'and'"
              @click="store.setTagMatchMode('and')"
            >
              同时包含 (AND)
            </button>
            <button
              type="button"
              :aria-pressed="store.tagMatchMode === 'or'"
              @click="store.setTagMatchMode('or')"
            >
              满足任一 (OR)
            </button>
          </div>
        </div>

        <div class="tag-bar-tools">
          <label for="lang-filter" class="visually-hidden">按编程语言过滤</label>
          <select
            id="lang-filter"
            class="select-control"
            :value="store.activeLanguage"
            @change="onLanguageChange"
          >
            <option value="all">全部语言</option>
            <option v-for="lang in store.availableLanguages" :key="lang.tag" :value="lang.tag">
              {{ lang.tag }} ({{ lang.count }})
            </option>
          </select>

          <label for="sort-select" class="visually-hidden">排序方式</label>
          <select
            id="sort-select"
            class="select-control"
            :value="store.sortMode"
            @change="onSortChange"
          >
            <option value="episode-desc">最新期号倒序（默认）</option>
            <option value="stars-desc">GitHub Star 最多</option>
            <option value="updated-desc">仓库最近活跃</option>
            <option value="episode-asc">最早期号正序</option>
          </select>
        </div>
      </div>

      <div class="tag-cloud">
        <button
          v-for="item in visibleTags"
          :key="item.tag"
          type="button"
          class="tag-chip"
          :class="{ 'is-selected': isTagSelected(item.tag) }"
          :aria-pressed="isTagSelected(item.tag)"
          @click="store.toggleTag(item.tag)"
        >
          <span>#{{ item.tag }}</span>
          <span class="pill-count">{{ item.count }}</span>
        </button>

        <button
          v-if="hasMoreTags"
          type="button"
          class="text-link-btn"
          :aria-expanded="showAllTags"
          @click="showAllTags = !showAllTags"
        >
          <UiIcon :name="showAllTags ? 'chevron-up' : 'chevron-down'" :size="13" />
          <span>{{ showAllTags ? '收起标签' : `展开全部 ${store.availableTags.length} 个标签` }}</span>
        </button>
      </div>
    </div>

    <!-- Active filter summary + live region -->
    <div class="active-bar">
      <div class="result-count" role="status" aria-live="polite">
        <template v-if="store.hasActiveFilters">
          筛选命中 <strong>{{ store.filteredRepos.length }}</strong> / {{ store.allRepos.length }} 个开源仓库
        </template>
        <template v-else>
          共收录 <strong>{{ store.allRepos.length }}</strong> 个开源仓库（按期号倒序展示）
        </template>
      </div>

      <div v-if="store.hasActiveFilters" class="active-chips">
        <button
          v-for="tag in store.selectedTags"
          :key="tag"
          type="button"
          class="tag-chip is-selected"
          :aria-label="`移除标签 ${tag}`"
          @click="store.toggleTag(tag)"
        >
          <span>#{{ tag }}</span>
          <UiIcon name="close" :size="12" />
        </button>
        <button type="button" class="text-link-btn" @click="store.resetFilters()">
          <UiIcon name="refresh" :size="13" />
          <span>重置全部筛选</span>
        </button>
      </div>
    </div>
  </section>
</template>
