/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { AMTDesktop } from '../core/AMTDesktop'
import { DataProcessor } from '../core/ImageData/DataProcessor'
import { type ICommunicator } from '../core/Interfaces'
import { frameUpdate, rfbServerHandshake } from './helper/kvmTestHelpers'

it('refills one of two outstanding requests on an empty update and cancels the refill on disconnect', () => {
  vi.useFakeTimers()
  try {
    const send = vi.fn()
    const desktop = new AMTDesktop({ canvas: { width: 0, height: 0 }, fillRect: vi.fn() })
    const processor = new DataProcessor({ send } as unknown as ICommunicator, desktop)
    const requests = () => send.mock.calls.filter(([packet]) => packet.length === 10 && packet.charCodeAt(0) === 3)
    desktop.start()
    processor.processData(String.fromCharCode(...rfbServerHandshake(128, 128)))
    expect(requests()).toHaveLength(2)
    processor.processData(String.fromCharCode(...frameUpdate([])))
    expect(requests()).toHaveLength(2)
    vi.advanceTimersByTime(2)
    expect(requests()).toHaveLength(3)
    processor.processData(String.fromCharCode(...frameUpdate([])))
    desktop.onStateChange(0)
    vi.advanceTimersByTime(2)
    expect(requests()).toHaveLength(3)
  } finally {
    vi.useRealTimers()
  }
})
