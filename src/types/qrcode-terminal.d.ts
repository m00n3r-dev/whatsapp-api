/**
 * Minimal ambient types for qrcode-terminal (package ships no .d.ts).
 */
declare module 'qrcode-terminal' {
  export function generate(text: string, opts?: { small?: boolean }, cb?: (qr: string) => void): void;
}
