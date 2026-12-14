import { describe, expect, it } from 'vitest'

import {
  detectPitch,
  frequencyToMidi,
  midiToFrequency,
  centsFrom,
  noteName,
  resolveTuning
} from './pitch'

const sampleRate = 48000

function sineWave(frequency) {
  return Float32Array.from(
    { length: 4096 },
    (_, i) =>
      0.5 * Math.sin(
        2 * Math.PI * frequency * i / sampleRate
      )
  )
}

describe("Guitar pitch detection", () => {

  it.each([
    ["E2", 82.4069],
    ["A2", 110],
    ["D3", 146.8324],
    ["G3", 195.9977],
    ["B3", 246.9417],
    ["E4", 329.6276]
  ])("detects %s accurately", (_, expected) => {

    const result = detectPitch(
      sineWave(expected),
      sampleRate
    )

    expect(result).not.toBeNull()

    expect(
      Math.abs(centsFrom(result, expected))
    ).toBeLessThan(2)
  })

  it("detects a note containing harmonics", () => {

    const samples = Float32Array.from(
      { length: 4096 },
      (_, i) => {

        const phase =
          2 * Math.PI * 110 * i / sampleRate

        return (
          0.3 * Math.sin(phase) +
          0.2 * Math.sin(2 * phase) +
          0.1 * Math.sin(3 * phase)
        )
      }
    )

    expect(
      Math.abs(
        centsFrom(detectPitch(samples, sampleRate), 110)
      )
    ).toBeLessThan(2)
  })

  it("rejects silence", () => {

    expect(
      detectPitch(
        new Float32Array(4096),
        sampleRate
      )
    ).toBeNull()
  })

  it("rejects nonperiodic noise", () => {

    let seed = 12345

    const samples = Float32Array.from(
      { length: 4096 },
      () => {
        seed = (
          Math.imul(seed, 1664525) + 1013904223
        ) >>> 0

        return seed / 4294967296 - 0.5
      }
    )

    expect(
      detectPitch(samples, sampleRate)
    ).toBeNull()
  })

  it("calculates sharp and flat pitch offsets", () => {

    expect(centsFrom(440, 440)).toBe(0)

    expect(
      centsFrom(440 * 2 ** (25 / 1200), 440)
    ).toBeCloseTo(25, 5)

    expect(
      centsFrom(440 * 2 ** (-25 / 1200), 440)
    ).toBeCloseTo(-25, 5)
  })

  it("supports adjustable reference pitch", () => {

    expect(midiToFrequency(69, 432)).toBe(432)
    expect(frequencyToMidi(432, 432)).toBe(69)
    expect(noteName(69)).toBe("A4")
  })

  it("recognizes saved tuning names", () => {

    expect(resolveTuning("drop d")).toBe("Drop D")

    expect(resolveTuning("unknown")).toBe("Standard")
  })
})
