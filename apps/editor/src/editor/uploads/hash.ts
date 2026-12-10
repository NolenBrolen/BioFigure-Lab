import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

/**
 * SHA-256 of some bytes as lowercase hex. Done in script (not `crypto.subtle`), because browsers only offer
 * `crypto.subtle` on https and localhost, and the app is also tried over plain http on a phone.
 */
export function hashBytes(bytes: Uint8Array): string {
  return bytesToHex(sha256(bytes))
}
