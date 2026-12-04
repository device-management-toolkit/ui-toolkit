/*********************************************************************
 * Copyright (c) Intel Corporation 2019
 * SPDX-License-Identifier: Apache-2.0
 * Author : Ramu Bachala
 **********************************************************************/

import { type IStateProcessor, type IDataProcessor, type ICommunicator } from '../Interfaces'
import { StateProcessorFactory } from '../StateProcessorFactory'
import { type Desktop } from '../Desktop'
import { AMTDesktop } from '../AMTDesktop'
import { FrameRequests } from './FrameRequests'
import { isTruthy } from '../Utilities/UtilityMethods'

/**
 * DataProcessor provides the functionality for processing different states of RFB leveraging
 * the different StateProcessors
 */
export class DataProcessor implements IDataProcessor {
  acc: string
  remoteFrameBufferStateManager: IStateProcessor
  stateProcessorFac: StateProcessorFactory
  parent: Desktop
  constructor(comm: ICommunicator, parent: Desktop) {
    this.acc = ''
    if (parent instanceof AMTDesktop) {
      parent.frameRequests?.stop()
      parent.frameRequests = new FrameRequests(parent, comm)
    }
    this.stateProcessorFac = new StateProcessorFactory(comm, parent, this.updateRFBState.bind(this))
    this.parent = parent
  }

  /**
   * processData is called from ICommunicator on new data coming over the wire
   * @param data is the current data block received on the web socket
   */
  processData(data: string): any {
    if (!isTruthy(data)) return
    this.acc += data
    let consumed = 0
    while (consumed < this.acc.length) {
      if (
        this.parent.state === 4 &&
        this.acc.length - consumed >= 4 &&
        this.acc.charCodeAt(consumed) === 0 &&
        this.acc.charCodeAt(consumed + 2) === 0 &&
        this.acc.charCodeAt(consumed + 3) === 0 &&
        this.parent.frameRequests?.complete() === true
      ) {
        consumed += 4
        continue
      }
      const processor = this.stateProcessorFac.getProcessor(this.parent.state)
      const size = processor.processState(consumed === 0 ? this.acc : this.acc.substring(consumed))
      if (size === 0) break
      consumed += size
    }
    if (consumed !== 0) this.acc = this.acc.substring(consumed)
  }

  updateRFBState(state: number): void {
    this.parent.state = state
  }
}
