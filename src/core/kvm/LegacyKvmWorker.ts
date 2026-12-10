/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import source from '@kvm-worker-source'
import { type WorkerReply, type WorkerRequest } from './LegacyKvmWorkerProtocol'

interface WorkerEvents {
  send: (data: string) => void
  ready: (width: number, height: number) => void
  error: (message: string) => void
}

/** Runs the legacy RFB decoder and canvas calls on an OffscreenCanvas worker. */
export class LegacyKvmWorker {
  private session = 0
  private events: WorkerEvents | null = null
  private readonly visibilityChanged = (): void => {
    this.post({ type: 'visibility', session: this.session, hidden: this.document.hidden })
  }

  private constructor(
    private readonly worker: Worker,
    private readonly url: string,
    private readonly document: Document
  ) {
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      const events = this.events
      if (data.session !== this.session || events == null) return
      switch (data.type) {
        case 'send':
          events.send(data.data)
          break
        case 'ready':
          events.ready(data.width, data.height)
          break
        case 'error':
          events.error(data.message)
          break
      }
    }
    worker.onerror = (event) => this.events?.error(event.message)
  }

  static create(canvas: HTMLCanvasElement): LegacyKvmWorker | null {
    if (
      typeof Worker !== 'function' ||
      typeof OffscreenCanvas !== 'function' ||
      typeof canvas.transferControlToOffscreen !== 'function' ||
      source === ''
    )
      return null
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    let worker: Worker | undefined
    try {
      worker = new Worker(url)
      const offscreen = canvas.transferControlToOffscreen()
      const session = new LegacyKvmWorker(worker, url, canvas.ownerDocument)
      session.post({ type: 'init', canvas: offscreen }, [offscreen])
      return session
    } catch {
      worker?.terminate()
      URL.revokeObjectURL(url)
      return null
    }
  }

  start(bpp: number, events: WorkerEvents): void {
    this.events = events
    this.post({ type: 'start', session: ++this.session, bpp, hidden: this.document.hidden })
    this.document.addEventListener('visibilitychange', this.visibilityChanged)
  }

  push(data: string): void {
    if (this.events != null) this.post({ type: 'data', session: this.session, data })
  }

  stop(): void {
    if (this.events == null) return
    this.events = null
    this.document.removeEventListener('visibilitychange', this.visibilityChanged)
    this.post({ type: 'stop', session: this.session })
  }

  dispose(): void {
    this.stop()
    this.worker.terminate()
    URL.revokeObjectURL(this.url)
  }

  private post(message: WorkerRequest, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer)
  }
}
