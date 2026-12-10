/*********************************************************************
 * Copyright (c) Intel Corporation 2026
 * SPDX-License-Identifier: Apache-2.0
 **********************************************************************/

import { FramePresentation } from '../core/ImageData/FramePresentation'

it('stages adjacent legacy tile draws and presents their merged region at update completion', () => {
  const drawImage = vi.fn()
  const staging = { canvas: { width: 128, height: 128 }, drawImage: vi.fn(), putImageData: vi.fn() }
  const canvas = {
    width: 128,
    height: 128,
    ownerDocument: {
      createElement: () => ({ getContext: () => staging })
    }
  }
  const ctx = { canvas, clearRect: vi.fn(), drawImage } as unknown as CanvasRenderingContext2D
  const tile = { width: 16, height: 16 } as ImageData
  const presentation = new FramePresentation()

  presentation.put(ctx, tile, 0, 0)
  presentation.present(ctx)
  drawImage.mockClear()

  presentation.put(ctx, tile, 0, 0)
  presentation.put(ctx, tile, 16, 0)
  expect(staging.putImageData).toHaveBeenCalledTimes(3)
  expect(drawImage).not.toHaveBeenCalled()
  presentation.present(ctx)
  expect(drawImage).toHaveBeenCalledExactlyOnceWith(staging.canvas, 0, 0, 32, 16, 0, 0, 32, 16)
})
