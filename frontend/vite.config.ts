import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const plugins = [react()]
  if (command === 'build') return { plugins }

  const values = loadEnv(mode, process.cwd(), [
    'DEV_SERVER_',
    'PREVIEW_SERVER_',
  ])
  const host = values.DEV_SERVER_HOST?.trim()
  if (!host) throw new Error('DEV_SERVER_HOST is required in the environment.')
  const readPort = (name: string) => {
    const port = Number(values[name])
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error(`${name} must be an environment port from 1 to 65535.`)
    return port
  }
  return {
    plugins,
    server: {
      host,
      port: readPort('DEV_SERVER_PORT'),
      strictPort: true,
      watch: {
        usePolling: true,
        interval: 500,
      },
      hmr: {
        overlay: true,
      },
    },
    preview: {
      host,
      port: readPort('PREVIEW_SERVER_PORT'),
      strictPort: true,
    },
  }
})
