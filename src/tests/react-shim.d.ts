// Minimal typings for the React APIs the tests use (no @types/react needed).
declare module 'react' {
  export interface ReactElement {
    type: unknown
  }
  export function createElement (
    type: unknown,
    props?: Record<string, unknown> | null,
    ...children: unknown[]
  ): ReactElement
  export function act (callback: () => void): Promise<void>
}

declare module 'react-dom/client' {
  import type { ReactElement } from 'react'
  export interface Root {
    render: (element: ReactElement) => void
    unmount: () => void
  }
  export function createRoot (container: Element): Root
  export function hydrateRoot (
    container: Element,
    element: ReactElement,
    options?: { onRecoverableError?: (error: unknown) => void }
  ): Root
}

declare module 'react-dom/server' {
  import type { ReactElement } from 'react'
  export function renderToString (element: ReactElement): string
}
