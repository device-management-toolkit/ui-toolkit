/*********************************************************************
 * Copyright (c) Intel Corporation 2019
 * SPDX-License-Identifier: Apache-2.0
 * Author : Ramu Bachala
 **********************************************************************/

/**
 * Interface for handling ZRLE decoding. The zlib data is inflated with pako (see ZlibInflator).
 */
interface IRLEDecoder {
  Decode: (
    acc: string,
    ptr: number,
    x: number,
    y: number,
    width: number,
    height: number,
    s: number,
    datalen: number
  ) => void
}

export type { IRLEDecoder }
