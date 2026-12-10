/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

export function u16(v: number): number[] {
  return [(v >> 8) & 0xff, v & 0xff]
}

export function u32(v: number): number[] {
  return [
    (v >>> 24) & 0xff,
    (v >> 16) & 0xff,
    (v >> 8) & 0xff,
    v & 0xff
  ]
}

/** RFB server side of the handshake up to and including ServerInit */
export function rfbServerHandshake(width: number, height: number): number[] {
  const name = [...'AMT'].map((c) => c.charCodeAt(0))
  return [
    ...[...'RFB 003.008\n'].map((c) => c.charCodeAt(0)),
    1,
    1, // one security type: None
    ...u32(0), // security result OK
    ...u16(width),
    ...u16(height),
    ...new Array(16).fill(0), // pixel format
    ...u32(name.length),
    ...name
  ]
}

export function rectHeader(x: number, y: number, w: number, h: number, encoding: number): number[] {
  return [
    ...u16(x),
    ...u16(y),
    ...u16(w),
    ...u16(h),
    ...u32(encoding)
  ]
}

export function frameUpdate(rects: number[][]): number[] {
  return [
    0,
    0,
    ...u16(rects.length),
    ...rects.flat()
  ]
}
