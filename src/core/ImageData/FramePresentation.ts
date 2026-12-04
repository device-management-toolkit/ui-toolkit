/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { DirtyRegions } from './DirtyRegions'

type FrameCanvasContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Stages legacy tile draws and uploads the merged regions at the end of an update. */
export class FramePresentation {
  private readonly regions = new DirtyRegions()
  private staging: FrameCanvasContext | null = null

  private prepare(target: FrameCanvasContext): FrameCanvasContext | null {
    const canvas = target.canvas
    if (this.staging == null) {
      this.staging =
        typeof OffscreenCanvas === 'function' && canvas instanceof OffscreenCanvas
          ? new OffscreenCanvas(canvas.width, canvas.height).getContext('2d')
          : (canvas as HTMLCanvasElement).ownerDocument?.createElement('canvas').getContext('2d') ?? null
    }
    const staging = this.staging
    if (staging == null) return null
    const { width, height } = target.canvas
    if (
      staging.canvas.width !== width ||
      staging.canvas.height !== height ||
      this.regions.width !== width ||
      this.regions.height !== height
    ) {
      staging.canvas.width = width
      staging.canvas.height = height
      this.regions.resize(width, height)
      if (width > 0 && height > 0) staging.drawImage(target.canvas, 0, 0)
    }
    return staging
  }

  put(
    target: FrameCanvasContext,
    image: ImageData,
    x: number,
    y: number,
    dirtyX = 0,
    dirtyY = 0,
    width = image.width,
    height = image.height
  ): boolean {
    const staging = this.prepare(target)
    if (staging == null) return false
    staging.putImageData(image, x, y, dirtyX, dirtyY, width, height)
    this.regions.markDirty(x + dirtyX, y + dirtyY, width, height)
    return true
  }

  fill(target: FrameCanvasContext, x: number, y: number, width: number, height: number): boolean {
    const staging = this.prepare(target)
    if (staging == null) return false
    staging.fillStyle = target.fillStyle
    staging.fillRect(x, y, width, height)
    this.regions.markDirty(x, y, width, height)
    return true
  }

  present(target: FrameCanvasContext): void {
    const staging = this.staging
    if (staging == null) return
    this.regions.flushDirty((x, y, width, height) => {
      target.clearRect(x, y, width, height)
      target.drawImage(staging.canvas, x, y, width, height, x, y, width, height)
    })
  }

  reset(): void {
    this.staging = null
    this.regions.resize(0, 0)
  }
}
