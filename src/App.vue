<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useCatalogStore } from './stores/catalog'
import { formatDate, formatStars } from './utils/format'
import TopBar from './components/TopBar.vue'
import FilterPanel from './components/FilterPanel.vue'
import RepoCard from './components/RepoCard.vue'
import RepoDetailDialog from './components/RepoDetailDialog.vue'
import WechatQrDialog from './components/WechatQrDialog.vue'
import UiIcon from './components/UiIcon.vue'

const store = useCatalogStore()
const qrDialogOpen = ref(false)
const logoUrl = `${import.meta.env.BASE_URL}images/logo.svg`
const qrUrl = `${import.meta.env.BASE_URL}images/wechat-channels-qr.webp`

const latestRepo = computed(() => store.allRepos[0] ?? null)

onMounted(() => {
  void store.init()
})
</script>

<template>
  <a href="#repo-catalog" class="skip-link visually-hidden">跳到仓库目录列表</a>

  <TopBar @open-qr="qrDialogOpen = true" />

  <section class="container index-banner" aria-label="仓库总览统计">
    <div class="banner-card">
      <p class="banner-lead">
        <strong>百里觅码</strong> 开源短视频配套仓库索引 ——
        每期一个硬核 GitHub 开源项目，直出中文核心用途，免翻简介一眼挑中趁手工具。
      </p>
      <div class="stats-strip">
        <span class="stat-chip">
          <b>{{ store.allRepos.length }}</b> 个仓库
        </span>
        <span v-if="latestRepo" class="stat-chip">
          最新 <b>#{{ latestRepo.episodeLabel }}</b>
        </span>
        <span class="stat-chip">
          累计 <b>{{ formatStars(store.totalStars) }}</b> Stars
        </span>
        <span v-if="store.catalog?.generatedAt" class="stat-chip">
          同步于 <b>{{ formatDate(store.catalog.generatedAt) }}</b>
        </span>
      </div>
    </div>
  </section>

  <FilterPanel />

  <main id="repo-catalog" class="container" tabindex="-1">
    <div v-if="store.loading" class="state-panel" role="status">
      正在加载开源仓库全览索引…
    </div>

    <div v-else-if="store.error" class="state-panel" role="alert">
      <p>{{ store.error }}</p>
      <button type="button" class="gh-cta" @click="store.init()">
        <UiIcon name="refresh" :size="14" />
        <span>重新加载</span>
      </button>
    </div>

    <div v-else-if="store.filteredRepos.length === 0" class="state-panel">
      <p>没有找到符合当前筛选条件的开源仓库</p>
      <button type="button" class="gh-cta" @click="store.resetFilters()">
        <UiIcon name="refresh" :size="14" />
        <span>清空筛选条件</span>
      </button>
    </div>

    <section
      v-else
      :class="store.viewMode === 'grid' ? 'repo-grid' : 'repo-list'"
      aria-label="开源仓库列表"
    >
      <RepoCard
        v-for="repo in store.filteredRepos"
        :key="repo.id"
        :repo="repo"
        :view-mode="store.viewMode"
      />
    </section>
  </main>

  <RepoDetailDialog />
  <WechatQrDialog :open="qrDialogOpen" @close="qrDialogOpen = false" />

  <footer class="site-footer">
    <div class="container footer-brand-grid">
      <div class="footer-brand-col">
        <div class="brand-group">
          <img
            class="brand-logo brand-logo-sm"
            :src="logoUrl"
            alt="百里觅码"
            width="36"
            height="36"
            loading="lazy"
            decoding="async"
          />
          <div>
            <div class="footer-brand-name">百里觅码 · 开源仓库全览索引</div>
            <p class="footer-brand-desc">持续更新 · 按期号倒序收录 · 自动化数据校验</p>
          </div>
        </div>

        <nav class="footer-links" aria-label="相关站点链接">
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
          <a
            class="icon-btn"
            href="https://blog.bailicode.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="个人博客 blog.bailicode.com"
            title="个人博客 · blog.bailicode.com"
          >
            <UiIcon name="book" :size="16" />
          </a>
          <a
            class="icon-btn"
            href="https://github.com/bailicode/hub"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="站点源码"
            title="站点源码 · github.com/bailicode/hub"
          >
            <UiIcon name="github" :size="16" />
          </a>
          <button
            type="button"
            class="icon-btn is-qr"
            aria-label="微信视频号二维码"
            title="微信视频号"
            @click="qrDialogOpen = true"
          >
            <UiIcon name="wechat" :size="16" />
          </button>
        </nav>
      </div>

      <div class="footer-qr-card">
        <button
          type="button"
          class="footer-qr-thumb-btn"
          aria-label="点击放大百里觅码微信视频号二维码"
          title="放大微信视频号二维码"
          @click="qrDialogOpen = true"
        >
          <span class="qr-frame qr-frame-compact">
            <img
              :src="qrUrl"
              alt="百里觅码微信视频号二维码"
              width="76"
              height="99"
              loading="lazy"
              decoding="async"
            />
          </span>
        </button>
        <button
          type="button"
          class="icon-btn"
          aria-label="放大二维码扫码"
          title="放大二维码扫码"
          @click="qrDialogOpen = true"
        >
          <UiIcon name="qr-code" :size="16" />
        </button>
      </div>
    </div>
  </footer>
</template>
