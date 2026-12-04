/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { AMTDesktop } from '../AMTDesktop'
import { DataProcessor } from '../ImageData/DataProcessor'
import { type IKvmDataCommunicator } from '../Interfaces'
import { type WorkerReply, type WorkerRequest } from './LegacyKvmWorkerProtocol'

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (reply: WorkerReply) => void
}
let context: OffscreenCanvasRenderingContext2D | null = null
let desktop: AMTDesktop | null = null
let processor: DataProcessor | null = null
let session = 0

scope.onmessage = ({ data }) => {
  if (data.type === 'init') {
    context = data.canvas.getContext('2d')
    return
  }
  if (data.type === 'start') {
    session = data.session
    if (context == null) {
      scope.postMessage({ type: 'error', session, message: 'KVM worker could not create a 2D canvas context' })
      return
    }
    const workerDesktop = new AMTDesktop(context)
    const currentSession = session
    const send = (bytes: string): void => {
      if (desktop === workerDesktop) scope.postMessage({ type: 'send', session: currentSession, data: bytes })
    }
    const ready = (): void => {
      scope.postMessage({
        type: 'ready',
        session: currentSession,
        width: workerDesktop.width,
        height: workerDesktop.height
      })
    }
    const socket = {
      send,
      onSendKvmData: (bytes: string) => workerDesktop.onSendKvmData(bytes)
    } as IKvmDataCommunicator
    workerDesktop.bpp = data.bpp
    workerDesktop.onSend = send
    workerDesktop.onScreenSizeChange = ready
    const onStateChange = workerDesktop.onStateChange.bind(workerDesktop)
    workerDesktop.onStateChange = (state) => {
      onStateChange(state)
      if (state === 3) ready()
    }
    desktop = workerDesktop
    processor = new DataProcessor(socket, workerDesktop)
    workerDesktop.start()
    workerDesktop.frameRequests?.setHidden(data.hidden)
    return
  }
  if (data.session !== session) return
  if (data.type === 'visibility') {
    desktop?.frameRequests?.setHidden(data.hidden)
    return
  }
  if (data.type === 'stop') {
    desktop?.onStateChange(0)
    desktop = null
    processor = null
    return
  }
  try {
    processor?.processData(data.data)
  } catch (error) {
    processor = null
    desktop = null
    scope.postMessage({ type: 'error', session, message: error instanceof Error ? error.message : String(error) })
  }
}
