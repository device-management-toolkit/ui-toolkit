/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { Inflate, Z_SYNC_FLUSH } from 'pako'

// String.fromCharCode.apply() argument count limit, kept well below engine stack limits
const CHUNK_SIZE = 0x8000

/**
 * Inflates the persistent zlib stream used by ZRLE encoding. The server sync-flushes
 * the stream after each rectangle, so each call returns the output for that rectangle.
 * Input and output are binary strings (one byte per char), as used by the RFB state processors.
 */
export class ZlibInflator {
  private stream: Inflate
  private chunks: Uint8Array[] = []

  constructor() {
    this.inflateReset()
  }

  /**
   * Starts a new zlib stream. Call when a new KVM session starts.
   */
  inflateReset(): void {
    this.stream = new Inflate()
    this.stream.onData = (chunk: Uint8Array) => {
      this.chunks.push(chunk)
    }
  }

  /**
   * Inflates the next sync-flushed block of the stream
   * @param data compressed data as a binary string
   * @returns decompressed data as a binary string
   */
  inflate(data: string): string {
    const input = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) {
      input[i] = data.charCodeAt(i) & 0xff
    }

    this.chunks = []
    this.stream.push(input, Z_SYNC_FLUSH)
    if (this.stream.err) {
      throw new Error(`zlib inflate failed: ${this.stream.msg}`)
    }

    let output = ''
    for (const chunk of this.chunks) {
      for (let i = 0; i < chunk.length; i += CHUNK_SIZE) {
        output += String.fromCharCode.apply(null, chunk.subarray(i, i + CHUNK_SIZE) as unknown as number[])
      }
    }
    this.chunks = []
    return output
  }
}
