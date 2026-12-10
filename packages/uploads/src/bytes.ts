export const byte = (b: Uint8Array, i: number): number => b.at(i) ?? 0
export const u16be = (b: Uint8Array, i: number) => (byte(b, i) << 8) | byte(b, i + 1)
export const u16le = (b: Uint8Array, i: number) => byte(b, i) | (byte(b, i + 1) << 8)
export const u24le = (b: Uint8Array, i: number) => byte(b, i) | (byte(b, i + 1) << 8) | (byte(b, i + 2) << 16)
export const u32be = (b: Uint8Array, i: number) => ((byte(b, i) << 24) | (byte(b, i + 1) << 16) | (byte(b, i + 2) << 8) | byte(b, i + 3)) >>> 0
export const u32le = (b: Uint8Array, i: number) => (byte(b, i) | (byte(b, i + 1) << 8) | (byte(b, i + 2) << 16) | (byte(b, i + 3) << 24)) >>> 0
export const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n))
