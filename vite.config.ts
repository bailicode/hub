import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export function resolveBasePath(
  command: string,
  env: NodeJS.ProcessEnv = process.env,
  isPreview = false,
): string {
  if (env.VITE_BASE_PATH) {
    return env.VITE_BASE_PATH
  }
  if (command !== 'build' && !isPreview && env.NODE_ENV !== 'production') {
    return '/'
  }
  return env.CF_PAGES === '1' ? '/' : '/hub/'
}

export default defineConfig(({ command, isPreview }) => ({
  plugins: [vue()],
  base: resolveBasePath(command, process.env, isPreview),
}))
