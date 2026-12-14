const NOTE_NAMES = [
  "C", "C#", "D", "D#", "E", "F",
  "F#", "G", "G#", "A", "A#", "B"
]

export const TUNINGS = [
  {
    name: "Standard",
    notes: [40, 45, 50, 55, 59, 64]
  },
  {
    name: "Drop D",
    notes: [38, 45, 50, 55, 59, 64]
  },
  {
    name: "D Standard",
    notes: [38, 43, 48, 53, 57, 62]
  },
  {
    name: "Half-Step Down",
    notes: [39, 44, 49, 54, 58, 63]
  },
  {
    name: "Open G",
    notes: [38, 43, 50, 55, 59, 62]
  },
  {
    name: "Open D",
    notes: [38, 45, 50, 54, 57, 62]
  },
  {
    name: "DADGAD",
    notes: [38, 45, 50, 55, 57, 62]
  }
]

export function frequencyToMidi(
  frequency: number,
  reference = 440
): number {
  return 69 + 12 * Math.log2(frequency / reference)
}

export function midiToFrequency(
  midi: number,
  reference = 440
): number {
  return reference * Math.pow(2, (midi - 69) / 12)
}

export function noteName(midi: number): string {
  const note = Math.round(midi)
  const index = ((note % 12) + 12) % 12
  const octave = Math.floor(note / 12) - 1

  return `${NOTE_NAMES[index]}${octave}`
}

export function centsFrom(
  frequency: number,
  target: number
): number {
  return 1200 * Math.log2(frequency / target)
}

export function resolveTuning(name: string): string {
  return TUNINGS.find(
    tuning =>
      tuning.name.toLowerCase() ===
      name.trim().toLowerCase()
  )?.name ?? "Standard"
}


// YIN-style pitch detection
export function detectPitch(
  samples: Float32Array,
  sampleRate: number
): number | null {

  if (samples.length < 512 || sampleRate <= 0) {
    return null
  }

  let mean = 0

  for (const sample of samples) {
    mean += sample
  }

  mean /= samples.length

  let energy = 0

  for (const sample of samples) {
    energy += (sample - mean) ** 2
  }

  const rms = Math.sqrt(energy / samples.length)

  // Ignore silence and extremely quiet input.
  if (rms < 0.005) return null

  const minLag = Math.max(
    2,
    Math.floor(sampleRate / 1500)
  )

  const maxLag = Math.min(
    Math.floor(sampleRate / 45),
    Math.floor(samples.length / 2)
  )

  if (maxLag <= minLag) return null

  const windowSize = Math.min(
    2048,
    samples.length - maxLag
  )

  const difference = new Float64Array(maxLag + 1)

  // Measure the difference between delayed waveforms.
  for (let lag = 1; lag <= maxLag; lag++) {

    let sum = 0

    for (let i = 0; i < windowSize; i++) {
      const delta = samples[i] - samples[i + lag]
      sum += delta * delta
    }

    difference[lag] = sum
  }

  // Normalize the difference function.
  difference[0] = 1

  let runningSum = 0

  for (let lag = 1; lag <= maxLag; lag++) {

    runningSum += difference[lag]

    difference[lag] = runningSum > 0
      ? difference[lag] * lag / runningSum
      : 1
  }

  // Find the first sufficiently strong periodic match.
  let selected = -1

  for (let lag = minLag; lag < maxLag; lag++) {

    if (difference[lag] < 0.15) {

      while (
        lag < maxLag &&
        difference[lag + 1] < difference[lag]
      ) {
        lag++
      }

      selected = lag
      break
    }
  }

  // Reject signals without a reliable periodic match.
  if (selected < 0) return null

  let refined = selected

  // Parabolic interpolation improves frequency precision.
  if (selected > 0 && selected < maxLag) {

    const left = difference[selected - 1]
    const center = difference[selected]
    const right = difference[selected + 1]

    const denominator =
      2 * (2 * center - left - right)

    if (Math.abs(denominator) > 1e-12) {
      refined += (right - left) / denominator
    }
  }

  const frequency = sampleRate / refined

  return frequency >= 45 && frequency <= 1500
    ? frequency
    : null
}
