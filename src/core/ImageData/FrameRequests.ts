/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { type Desktop } from '../Desktop'
import { FrameRequester } from '../FrameRequester'
import { type ICommunicator } from '../Interfaces'

export class FrameRequests {
  private requester: FrameRequester | null = null
  private document: Document | undefined
  private hidden = false
  private readonly visibilityChanged = (): void => {
    this.setHidden(this.document?.hidden === true)
  }

  constructor(
    private readonly desktop: Desktop,
    private readonly socket: ICommunicator
  ) {}

  start(): boolean {
    this.stop()
    if (this.desktop.focusMode !== 0 || this.desktop.holding) return false
    this.requester = new FrameRequester(
      (data) => {
        this.socket.send(String.fromCharCode(...data))
      },
      this.desktop.frameRateDelay,
      1000,
      2
    )
    this.document = this.desktop.canvasCtx.canvas.ownerDocument
    this.document?.addEventListener('visibilitychange', this.visibilityChanged)
    if (this.document != null) this.visibilityChanged()
    this.requester.setHidden(this.hidden)
    this.requester.start(this.desktop.rwidth, this.desktop.rheight)
    return true
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden
    this.requester?.setHidden(hidden)
  }

  complete(): boolean {
    if (this.requester == null) return false
    if (this.desktop.holding || this.desktop.focusMode !== 0) {
      this.stop()
      return false
    }
    this.requester.onUpdateComplete()
    return true
  }

  resize(width: number, height: number): boolean {
    if (this.requester == null) return false
    this.requester.onDesktopResize(width, height)
    return true
  }

  stop(): void {
    this.requester?.stop()
    this.requester = null
    this.document?.removeEventListener('visibilitychange', this.visibilityChanged)
    this.document = undefined
  }
}
