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
    let cmdSize: number
    console.debug(`Process Data ACC length:  ${this.acc.length}`)
    while (this.acc.length > 0) {
      if (
        this.parent.state === 4 &&
        this.acc.charCodeAt(0) === 0 &&
        this.acc.length >= 4 &&
        this.acc.charCodeAt(2) === 0 &&
        this.acc.charCodeAt(3) === 0 &&
        this.parent.frameRequests?.complete() === true
      ) {
        this.acc = this.acc.substring(4)
        continue
      }
      const stateProcessor: IStateProcessor = this.stateProcessorFac.getProcessor(this.parent.state)
      const prevState = this.parent.state
      cmdSize = stateProcessor.processState(this.acc)
      console.debug(`State  ${prevState}  Processed. cmdSize returned ${cmdSize}`)
      if (cmdSize === 0) return
      console.debug('before acc ', this.acc)
      this.acc = this.acc.substring(cmdSize)
      console.debug(`remaining acc  ${this.acc.length} command size: ${cmdSize} new parent state: ${this.parent.state}`)
    }
  }

  updateRFBState(state: number): void {
    this.parent.state = state
  }
}
