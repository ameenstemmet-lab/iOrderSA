// Next.js dev (Turbopack) compiles Route Handlers and page Server Components
// as separate module graphs, so a plain module-level object is NOT actually
// shared between e.g. /order (a page) and /api/orders (a route handler) —
// each gets its own copy. A file in the OS temp dir sidesteps that: it's the
// same file regardless of which module instance reads/writes it. Never watched
// by Next's dev file-watcher since it lives outside the project directory.
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { buildInitialStore, type MockStore } from './store'

const STORE_FILE = path.join(tmpdir(), 'braai-joint-mock-store.json')

export function readStore(): MockStore {
  if (existsSync(STORE_FILE)) {
    try {
      return JSON.parse(readFileSync(STORE_FILE, 'utf-8'))
    } catch {
      // Fall through to rebuild a fresh store if the file is corrupt.
    }
  }
  const fresh = buildInitialStore()
  writeFileSync(STORE_FILE, JSON.stringify(fresh))
  return fresh
}

export function writeStore(store: MockStore): void {
  writeFileSync(STORE_FILE, JSON.stringify(store))
}
