// `atob` is a global in Node 18+, browsers, and the Cloudflare Workers runtime.
// Declared here so the package can decode its inline base64 assets while staying
// DOM-free (no "DOM" lib, no @types/node) — keeping it Workers-safe and lean.
declare function atob(data: string): string;
