/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { AMTRedirector, type RedirectorConfig } from './AMTRedirector'
import { type IKvmDataCommunicator } from './Interfaces'
import { fromLatin1, RedirectionReceiver } from './RedirectionReceiver'

export class AMTKvmDataRedirector extends AMTRedirector implements IKvmDataCommunicator {
  onSendKvmData: (data: string) => void
  private receiver: RedirectionReceiver | null = null

  constructor(config: RedirectorConfig) {
    super(config)
  }

  override start<T extends WebSocket>(transport: new (path: string, auth: string) => T): void {
    this.receiver?.stop()
    this.connectState = 0
    this.receiver = new RedirectionReceiver(
      {
        server: this.server || new URL('.', window.location.href).href.replace(/\/$/, '').replace(/^http/, 'ws'),
        host: this.host,
        port: this.port,
        user: this.user,
        pass: this.pass,
        tls: this.tls,
        tls1only: this.tlsv1only,
        authToken: this.authToken
      },
      {
        onStateChange: (state) => {
          this.socket = this.receiver?.socket ?? null
          if (state === 0) this.connectState = -1
          this.onStateChange(state)
        },
        onStart: () => {
          this.connectState = 1
          this.onStart()
        },
        onData: (data) => {
          // The legacy DataProcessor still takes a binary string. Convert only at that boundary.
          let binary = ''
          for (let offset = 0; offset < data.length; offset += 8192) {
            binary += String.fromCharCode(...data.subarray(offset, offset + 8192))
          }
          try {
            this.onProcessData(binary)
          } catch (error) {
            console.error(error)
            this.stop()
            this.onError?.()
          }
        }
      },
      transport
    )
    this.receiver.start()
  }

  override send(data: string): void {
    this.receiver?.send(fromLatin1(data))
  }

  override stop(): void {
    this.receiver?.stop()
    this.receiver = null
  }
}
