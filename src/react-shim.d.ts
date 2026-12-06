// Minimal typings for the two React hooks this package uses, so the build
// does not depend on @types/react. Nothing here appears in the published
// declarations: the public API only uses this package's own types.
declare module 'react' {
  export function useMemo<T> (factory: () => T, deps: readonly unknown[]): T
  export function useSyncExternalStore<T> (
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T
  ): T
}
