/**
 * Minimal ambient types for qrcode (package ships no .d.ts).
 */
declare module 'qrcode' {
  export interface QRCodeOptions {
    width?: number;
    margin?: number;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  }
  export function toBuffer(text: string, opts?: QRCodeOptions): Promise<Buffer>;
  export function toFile(path: string, text: string, opts?: QRCodeOptions): Promise<void>;
  export function toString(text: string, opts?: QRCodeOptions & { type?: string }): Promise<string>;
  export function toDataURL(text: string, opts?: QRCodeOptions): Promise<string>;
}
