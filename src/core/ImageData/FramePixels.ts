/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { type FramePresentation } from './FramePresentation'
import { getPixelLut, type BytesPerPixel } from './PixelFormat'

/** Reuse one RGBA surface for normal, unrotated decoding and upload each tile as before. */
export class FramePixels {
  private image: ImageData | null = null
  private pixels: Uint32Array | null = null
  private lut = getPixelLut(1)
  private offset = 0
  private tileWidth = 0
  private imageWidth = 0
  private tileHeight = 0

  begin(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    bpp: BytesPerPixel
  ): boolean {
    const canvas = ctx.canvas
    this.tileWidth = 0
    if (x < 0 || y < 0 || x + width > canvas.width || y + height > canvas.height) return false
    if (this.image == null || this.image.width !== canvas.width || this.image.height !== canvas.height) {
      this.image = ctx.createImageData(canvas.width, canvas.height)
      this.pixels = new Uint32Array(this.image.data.buffer, this.image.data.byteOffset, this.image.data.byteLength / 4)
    }
    this.imageWidth = canvas.width
    this.offset = y * canvas.width + x
    this.tileWidth = width
    this.tileHeight = height
    this.lut = getPixelLut(bpp)
    return true
  }

  isDecoding(): boolean {
    return this.tileWidth > 0
  }

  write(index: number, value: number): void {
    if (this.pixels == null || index >= this.tileWidth * this.tileHeight) return
    const row = Math.floor(index / this.tileWidth)
    this.pixels[this.offset + row * this.imageWidth + (index % this.tileWidth)] = this.lut[value]
  }

  present(ctx: CanvasRenderingContext2D, x: number, y: number, presentation?: FramePresentation): void {
    const image = this.image
    if (image != null && presentation?.put(ctx, image, 0, 0, x, y, this.tileWidth, this.tileHeight) !== true) {
      ctx.putImageData(image, 0, 0, x, y, this.tileWidth, this.tileHeight)
    }
    this.finish()
  }

  finish(): void {
    this.tileWidth = 0
  }
}
