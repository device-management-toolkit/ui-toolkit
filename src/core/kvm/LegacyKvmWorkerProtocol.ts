/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

export type WorkerRequest =
  | { type: 'init'; canvas: OffscreenCanvas }
  | { type: 'start'; session: number; bpp: number; hidden: boolean }
  | { type: 'visibility'; session: number; hidden: boolean }
  | { type: 'data'; session: number; data: string }
  | { type: 'stop'; session: number }

export type WorkerReply =
  | { type: 'send'; session: number; data: string }
  | { type: 'ready'; session: number; width: number; height: number }
  | { type: 'error'; session: number; message: string }
