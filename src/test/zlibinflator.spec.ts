/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import zlib from 'node:zlib'
import { vi } from 'vitest'
import { ZlibInflator } from '../core/Utilities/ZlibInflator'

// Compresses each input as one sync-flushed block of a single persistent zlib stream, like ZRLE
const deflateSyncFlushed = async (inputs: string[], options: zlib.ZlibOptions = {}): Promise<string[]> => {
  const deflater = zlib.createDeflate(options)
  const blocks: string[] = []
  for (const input of inputs) {
    const out: Buffer[] = []
    const onData = (data: Buffer): void => {
      out.push(data)
    }
    deflater.on('data', onData)
    deflater.write(Buffer.from(input, 'latin1'))
    await new Promise<void>((resolve) => {
      deflater.flush(zlib.constants.Z_SYNC_FLUSH, () => {
        resolve()
      })
    })
    deflater.off('data', onData)
    blocks.push(Buffer.concat(out).toString('latin1'))
  }
  deflater.close()
  return blocks
}

describe('ZlibInflator', () => {
  it('should inflate a fixed Huffman stream without using eval (CSP script-src without unsafe-eval)', async () => {
    const text = 'hello hello hello KVM'
    const [block] = await deflateSyncFlushed([text], { strategy: zlib.constants.Z_FIXED })
    const evalSpy = vi.spyOn(globalThis, 'eval').mockImplementation(() => {
      throw new EvalError('eval is blocked by CSP')
    })
    try {
      expect(new ZlibInflator().inflate(block)).toEqual(text)
      expect(evalSpy).not.toHaveBeenCalled()
    } finally {
      evalSpy.mockRestore()
    }
  })

  it('should inflate consecutive sync-flushed blocks of one stream', async () => {
    const binary = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i)).join('')
    const inputs = [
      'first rect',
      binary.repeat(4),
      'x'.repeat(200000),
      'last'
    ]
    const blocks = await deflateSyncFlushed(inputs)
    const inflator = new ZlibInflator()
    expect(blocks.map((block) => inflator.inflate(block))).toEqual(inputs)
  })

  it('should start a new stream after inflateReset', async () => {
    const inflator = new ZlibInflator()
    const [first] = await deflateSyncFlushed(['session one'])
    expect(inflator.inflate(first)).toEqual('session one')

    inflator.inflateReset()
    const [second] = await deflateSyncFlushed(['session two'])
    expect(inflator.inflate(second)).toEqual('session two')
  })

  it('should throw on invalid deflate data', () => {
    expect(() => new ZlibInflator().inflate('not zlib data')).toThrow('zlib inflate failed')
  })
})
