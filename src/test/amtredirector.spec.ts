/*********************************************************************
 * Copyright (c) Intel Corporation 2019
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { vi } from 'vitest'
import { AMTRedirector, type RedirectorConfig } from '../core/AMTRedirector'

describe('Test AMT redirector class', () => {
  let config: RedirectorConfig
  let redirector: AMTRedirector

  beforeEach(() => {
    config = {
      mode: 'kvm',
      protocol: 1,
      fr: new FileReader(),
      host: '',
      port: 16994,
      user: '',
      pass: '',
      tls: 1,
      tls1only: 1,
      authToken: '',
      server: ''
    }
    redirector = new AMTRedirector(config)
  })

  it('', () => {
    redirector.hex_md5('string')
    redirector.socket = new WebSocket('wss://localhost:3000')
    redirector.sendAmtKeepAlive()
    redirector.generateRandomNonce(10)
  })

  it('test the socket connected function', () => {
    redirector.onNewState = vi.fn()
    redirector.urlvars = {
      redirtrace: 'redirector'
    }
    redirector.onSocketConnected()

    expect(redirector.state).toEqual(2)
  })

  it.each([
    { bytes: [] },
    { bytes: [0x00] },
    { bytes: [0x00, 0x84] },
    { bytes: [
        0x00,
        0x03,
        0xff
      ] }
  ])('reports only complete SOL OEM capability payloads ($bytes)', ({ bytes }) => {
    redirector.protocol = 1
    redirector.onSolOemCapabilities = vi.fn()
    const send = vi.spyOn(redirector, 'socketSend').mockImplementation(() => {})
    const reply = String.fromCharCode(0x11, 0, ...new Array<number>(10).fill(0), bytes.length, ...bytes)
    redirector.onMessage(new MessageEvent('message', { data: reply.slice(0, -1) }))
    expect(redirector.onSolOemCapabilities).not.toHaveBeenCalled()
    redirector.onMessage(new MessageEvent('message', { data: reply.slice(-1) }))
    expect(redirector.onSolOemCapabilities).toHaveBeenCalledExactlyOnceWith(bytes)
    expect(send).toHaveBeenCalledOnce()
  })

  it('does not report KVM OEM data as SOL capabilities', () => {
    redirector.protocol = 2
    redirector.onSolOemCapabilities = vi.fn()
    vi.spyOn(redirector, 'socketSend').mockImplementation(() => {})
    redirector.onMessage(
      new MessageEvent('message', {
        data: String.fromCharCode(0x11, 0, ...new Array<number>(10).fill(0), 2, 0, 4)
      })
    )
    expect(redirector.onSolOemCapabilities).not.toHaveBeenCalled()
  })

  it('should send the data over websocket to the server', () => {
    const data = '0x28'
    redirector.send(data)
    expect(redirector.protocol).toEqual(1)
  })

  it('should process the socket data received ', () => {
    const event = {
      data: {
        data: 'stringdata'
      }
    }
    redirector.onMessage(event as any)

    expect(redirector.fileReaderInUse).toEqual(true)
  })

  it('should send the received settings data to the data processor', () => {
    const event = { data: '!+\t\t\t\t\t)\t\t\t\t\t\v\v\v\v\v\v\t\t\t\t\v\v\v' } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.connectState).toBe(-1)
  })

  it('should send the received redirection data to the data processor', () => {
    const dataStream = `${String.fromCharCode(17)}${String.fromCharCode(0)}\v\v\v\v\v\v\v\v\v\v\v\v`
    const event = { data: dataStream } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.amtAccumulator.length).toEqual(14)
  })

  it('should send the received authentication data to the data processor', () => {
    const dataStream = `${String.fromCharCode(20)}123456789`
    const event = { data: dataStream } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)

    expect(redirector.port).toEqual(16994)
  })

  it('should send the received serial setting data to the data processor', () => {
    const event = { data: ')\t\t\t\t\t\t\t\t\t\t\t' } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.connectState).toBe(-1)
  })

  it('should send the received display data to the data processor', () => {
    const event = { data: '*!@123qwerty' } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.port).toEqual(16994)
  })

  it('should send the received KVM data to the data processor', () => {
    const event = { data: 'A\t\t\t\t\t\t\t\t\t\t\t' } as any
    redirector.onError = vi.fn()
    redirector.onStart = vi.fn()
    redirector.onProcessData = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.protocol).toEqual(1)
  })

  it('should send the received keepalive message data to the data processor', () => {
    const event = { data: '+\t\t\t\t\t\t\t\t\t\t\t' } as any
    redirector.onError = vi.fn()
    redirector.onNewState = vi.fn()
    redirector.onMessage(event)
    expect(redirector.connectState).toBe(-1)
  })

  it('should send the data to the server over websocket', () => {
    redirector.socket = new WebSocket('wss://localhost:3000')
    redirector.socket.onopen = vi.fn()
    redirector.urlvars = {
      redirtrace: 'redirector'
    }
    redirector.socketSend('')
    expect(redirector.port).toEqual(16994)
  })

  it('should disconnect the socket connection when socket is closed', () => {
    const event: any = {}
    redirector.onNewState = vi.fn()
    redirector.urlvars = {
      redirtrace: 'redirector'
    }
    redirector.onSocketClosed(event)

    expect(redirector.connectState).toEqual(-1)
  })

  it('should stop and report an error when processing FileReader data throws', () => {
    const close = vi.fn()
    class FakeWebSocket {
      readyState = 1
      onopen: any
      onmessage: any
      onclose: any
      close = close
      send = vi.fn()
    }
    redirector = new AMTRedirector({ ...config, protocol: 2, fr: {} as any })
    redirector.onNewState = vi.fn()
    redirector.onStateChanged = vi.fn()
    redirector.onError = vi.fn()
    redirector.onProcessData = () => {
      throw new Error('Invalid tile size')
    }
    redirector.start(FakeWebSocket as any)
    redirector.connectState = 1
    redirector.fileReaderInUse = true
    redirector.fileReaderAcc = [new Blob(['queued'])]

    const onload = (redirector.fileReader as any).onload
    expect(() => onload({ target: { result: 'kvm data' } })).not.toThrow()

    expect(redirector.onError).toHaveBeenCalledTimes(1)
    expect(redirector.onStateChanged).toHaveBeenLastCalledWith(redirector, 0)
    expect(close).toHaveBeenCalled()
    expect(redirector.connectState).toEqual(-1)
    expect(redirector.fileReaderInUse).toEqual(false)
    expect(redirector.fileReaderAcc).toEqual([])
  })
  it('should stop without throwing when FileReader data processing throws and no onError is set', () => {
    const close = vi.fn()
    class FakeWebSocket {
      readyState = 1
      onopen: any
      onmessage: any
      onclose: any
      close = close
      send = vi.fn()
    }
    redirector = new AMTRedirector({ ...config, protocol: 2, fr: {} as any })
    redirector.onNewState = vi.fn()
    redirector.onStateChanged = vi.fn()
    redirector.onProcessData = () => {
      throw new Error('Invalid tile size')
    }
    redirector.start(FakeWebSocket as any)
    redirector.connectState = 1
    redirector.fileReaderInUse = true

    const onload = (redirector.fileReader as any).onload
    expect(() => onload({ target: { result: 'kvm data' } })).not.toThrow()

    expect(redirector.onStateChanged).toHaveBeenLastCalledWith(redirector, 0)
    expect(close).toHaveBeenCalled()
    expect(redirector.fileReaderInUse).toEqual(false)
  })
})
