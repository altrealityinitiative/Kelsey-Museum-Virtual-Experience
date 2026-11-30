// webpack's compile-time directory listing, used by content/registry.ts.
interface WebpackContext {
  keys(): string[];
  (request: string): unknown;
}

interface NodeRequire {
  context(directory: string, useSubdirectories: boolean, pattern: RegExp): WebpackContext;
}
