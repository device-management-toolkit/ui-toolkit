/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { FramePixels } from '../core/ImageData/FramePixels'

it('reuses one decode surface while uploading each tile immediately', () => {
  const createImageData = vi.fn((width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4)
  }))
  const putImageData = vi.fn()
  const ctx = { canvas: { width: 4, height: 3 }, createImageData, putImageData } as unknown as CanvasRenderingContext2D
  const pixels = new FramePixels()
  expect(pixels.begin(ctx, 1, 1, 2, 2, 1)).toBe(true)
  pixels.write(0, 224)
  pixels.write(3, 28)
  pixels.present(ctx, 1, 1)
  const [
    image,
    ,
    ,
    x,
    y,
    width,
    height
  ] = putImageData.mock.calls[0]
  expect([
    x,
    y,
    width,
    height
  ]).toEqual([
    1,
    1,
    2,
    2
  ])
  expect(Array.from(image.data.slice(20, 24))).toEqual([
    224,
    0,
    0,
    255
  ])
  expect(Array.from(image.data.slice(40, 44))).toEqual([
    0,
    224,
    0,
    255
  ])
  expect(pixels.begin(ctx, 0, 0, 1, 1, 2)).toBe(true)
  pixels.write(0, 0xf800)
  pixels.present(ctx, 0, 0)
  expect(createImageData).toHaveBeenCalledTimes(1)
  expect(putImageData).toHaveBeenCalledTimes(2)
  expect(putImageData.mock.calls[1][0]).toBe(image)
  expect(Array.from(image.data.slice(0, 4))).toEqual([
    248,
    0,
    0,
    255
  ])
})
