import {
  useState,
  useRef,
  useEffect,
  useCallback
} from 'react'

import {
  TUNINGS,
  detectPitch,
  frequencyToMidi,
  midiToFrequency,
  centsFrom,
  noteName,
  resolveTuning
} from '../audio/pitch'

import './Tuner.css'


interface TunerProps {
  initialTuning?: string
}

interface AudioSession {
  context: AudioContext
  stream: MediaStream | null
  frame: number
}


export default function Tuner({
  initialTuning = "Standard"
}: TunerProps) {

  const [tuning, setTuning] = useState(
    resolveTuning(initialTuning)
  )

  const [reference, setReference] = useState(440)

  const [manualTarget, setManualTarget] =
    useState<number | null>(null)

  const [frequency, setFrequency] =
    useState<number | null>(null)

  const [status, setStatus] = useState<
    "idle" | "starting" | "listening"
  >("idle")

  const [error, setError] = useState("")

  const sessionRef =
    useRef<AudioSession | null>(null)


  // Release microphone and audio processing resources.
  const releaseAudio = useCallback(() => {

    const session = sessionRef.current

    sessionRef.current = null

    if (!session) return

    cancelAnimationFrame(session.frame)

    session.stream?.getTracks().forEach(
      track => track.stop()
    )

    if (session.context.state !== "closed") {
      void session.context.close().catch(() => {})
    }

  }, [])


  // Automatically release microphone when leaving tuner.
  useEffect(() => {
    return releaseAudio
  }, [releaseAudio])


  function stopListening() {
    releaseAudio()
    setFrequency(null)
    setStatus("idle")
  }


  async function startListening() {

    if (sessionRef.current) return

    setError("")

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof AudioContext === "undefined"
    ) {
      setError(
        "Microphone access requires a supported browser, localhost or HTTPS."
      )
      return
    }

    setStatus("starting")

    let session: AudioSession | null = null

    try {

      const context = new AudioContext()

      session = {
        context,
        stream: null,
        frame: 0
      }

      sessionRef.current = session

      await context.resume()

      if (sessionRef.current !== session) return

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          },
          video: false
        })

      // Permission may have arrived after leaving the tuner.
      if (sessionRef.current !== session) {

        stream.getTracks().forEach(
          track => track.stop()
        )

        return
      }

      session.stream = stream

      const analyser = context.createAnalyser()

      analyser.fftSize = 4096

      const source =
        context.createMediaStreamSource(stream)

      source.connect(analyser)

      // Intentionally not connected to audio output.
      // This avoids microphone feedback.

      const buffer = new Float32Array(
        analyser.fftSize
      )

      const history: number[] = []

      let lastAnalysis = -Infinity

      const activeSession = session

      function analyse(now: number) {

        if (
          sessionRef.current !== activeSession
        ) return

        // Limit analysis to approximately 10 times per second.
        if (now - lastAnalysis >= 100) {

          lastAnalysis = now

          analyser.getFloatTimeDomainData(buffer)

          const pitch = detectPitch(
            buffer,
            context.sampleRate
          )

          if (pitch === null) {

            history.length = 0
            setFrequency(null)

          } else {

            history.push(pitch)

            if (history.length > 3) {
              history.shift()
            }

            const sorted = [...history].sort(
              (a, b) => a - b
            )

            setFrequency(
              sorted[Math.floor(sorted.length / 2)]
            )
          }
        }

        activeSession.frame =
          requestAnimationFrame(analyse)
      }

      stream.getAudioTracks().forEach(track => {

        track.addEventListener("ended", () => {

          if (
            sessionRef.current === activeSession
          ) {

            stopListening()
            setError("Microphone disconnected.")
          }
        })
      })

      setStatus("listening")

      session.frame = requestAnimationFrame(analyse)

    } catch (err) {

      if (
        session &&
        sessionRef.current !== session
      ) return

      releaseAudio()

      setStatus("idle")

      setError(
        err instanceof Error
          ? err.message
          : "Unable to access microphone."
      )
    }
  }


  const preset = TUNINGS.find(
    item => item.name === tuning
  )

  const midi = frequency !== null
    ? frequencyToMidi(frequency, reference)
    : null

  const detectedMidi = midi !== null
    ? Math.round(midi)
    : null

  let targetMidi: number | null = null

  if (manualTarget !== null && preset) {

    targetMidi = manualTarget

  } else if (midi !== null) {

    const pitchMidi = midi

    targetMidi = preset
      ? preset.notes.reduce((best, note) =>
          Math.abs(note - pitchMidi) <
          Math.abs(best - pitchMidi)
            ? note
            : best
        )
      : Math.round(pitchMidi)
  }

  const targetFrequency = targetMidi !== null
    ? midiToFrequency(targetMidi, reference)
    : null

  const cents =
    frequency !== null && targetFrequency !== null
      ? centsFrom(frequency, targetFrequency)
      : null

  const inTune =
    cents !== null && Math.abs(cents) <= 5

  const needlePosition =
    Math.max(-50, Math.min(50, cents ?? 0)) + 50

  const message = cents === null
    ? status === "listening"
      ? "Play one string"
      : "Ready to tune"
    : inTune
      ? "In tune"
      : cents < 0
        ? "Flat — tune up"
        : "Sharp — tune down"


  return (

    <section className="panel tuner-panel">

      <header className="tuner-header">

        <div>
          <h2>Instrument Tuner</h2>
          <p>Real-time pitch detection</p>
        </div>

        <span className={
          status === "listening"
            ? "status-ready"
            : "status-practice"
        }>
          {status === "listening"
            ? "● Listening"
            : status === "starting"
              ? "Connecting"
              : "Microphone off"}
        </span>

      </header>


      <div className="tuner-settings">

        <label>
          Tuning

          <select
            value={tuning}
            onChange={event => {
              setTuning(event.target.value)
              setManualTarget(null)
            }}
          >
            <option value="Chromatic">
              Chromatic
            </option>

            {TUNINGS.map(item => (
              <option
                key={item.name}
                value={item.name}
              >
                {item.name}
              </option>
            ))}

          </select>
        </label>

        <label>
          Reference pitch: A{reference}

          <input
            type="range"
            min="415"
            max="466"
            step="1"
            value={reference}
            onChange={event =>
              setReference(Number(event.target.value))
            }
          />
        </label>

      </div>


      <div className="tuner-display">

        <span className="tuner-label">
          Detected note
        </span>

        <div className="tuner-note">
          {detectedMidi !== null
            ? noteName(detectedMidi)
            : "—"}
        </div>

        <p className="tuner-frequency">
          {frequency !== null
            ? `${frequency.toFixed(2)} Hz`
            : "Waiting for signal"}
        </p>

        <p>
          Target: {targetMidi !== null
            ? noteName(targetMidi)
            : "Automatic"}
        </p>

        <div
          className="tuner-meter"
          aria-label="Pitch accuracy meter"
        >

          <div className="tuner-center-zone" />

          {cents !== null && (
            <div
              className={
                inTune
                  ? "tuner-needle in-tune"
                  : "tuner-needle"
              }
              style={{
                left: `${needlePosition}%`
              }}
            />
          )}

        </div>

        <div className="tuner-scale">
          <span>−50</span>
          <span>−25</span>
          <span>0</span>
          <span>+25</span>
          <span>+50</span>
        </div>

        <h3 className={
          inTune
            ? "tuner-result in-tune"
            : "tuner-result"
        }>
          {message}
        </h3>

        <p>
          {cents === null
            ? "—"
            : `${cents > 0 ? "+" : ""}${cents.toFixed(1)} cents`}
        </p>

      </div>


      {preset && (

        <div className="tuner-strings">

          <button
            className={
              manualTarget === null
                ? "btn-primary"
                : ""
            }
            onClick={() => setManualTarget(null)}
          >
            Auto
          </button>

          {preset.notes.map((note, index) => (

            <button
              key={index}
              aria-pressed={manualTarget === note}
              className={
                targetMidi === note
                  ? "tuner-string active"
                  : "tuner-string"
              }
              onClick={() => setManualTarget(note)}
            >
              <strong>{noteName(note)}</strong>
              <small>String {6 - index}</small>
            </button>

          ))}

        </div>

      )}


      <div className="tuner-controls">

        <button
          className="btn-primary"
          onClick={
            status === "idle"
              ? startListening
              : stopListening
          }
        >
          {status === "idle"
            ? "Start Microphone"
            : status === "starting"
              ? "Cancel"
              : "Stop Microphone"}
        </button>

        <button onClick={() => setReference(440)}>
          Reset A440
        </button>

      </div>

      {error && (
        <p role="alert" className="tuner-error">
          {error}
        </p>
      )}

      <p className="tuner-help">
        Play a single string at a time.
        Audio is processed locally and is not recorded.
      </p>

    </section>
  )
}
