declare module 'node:path' {
  const path: { join(...parts: string[]): string }
  export default path
}

declare module 'node:url' {
  export function fileURLToPath(value: unknown): string
}

interface ImportMeta { url: string }
declare const URL: { new (value: string, base?: string | URL): URL }
