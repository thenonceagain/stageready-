import { PerformanceLogForm } from './PerformanceHistory'
import Tuner from './Tuner'
import {
  useState,
  useEffect,
  useRef,
  useCallback
} from 'react'


function formatTime(ms) {
  const total = Math.floor(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60

  const mm = String(minutes).padStart(2, "0")
  const ss = String(seconds).padStart(2, "0")

  return hours > 0
    ? `${hours}:${mm}:${ss}`
    : `${mm}:${ss}`
}


function PerformanceMode({ setlist, onExit }) {

  const songs = setlist?.songs ?? []
  const panelRef = useRef(null)

  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [tunerOpen, setTunerOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState("")

  const [elapsed, setElapsed] = useState(0)
  const [songElapsed, setSongElapsed] = useState(0)

  const lastTick = useRef(null)

  const currentSong = songs[index]
  const nextSong = songs[index + 1]

  const targetTime =
    (setlist?.target_minutes || 30) * 60000

  const remaining = Math.max(0, targetTime - elapsed)
  const overtime = Math.max(0, elapsed - targetTime)

  const progress = Math.min(
    100,
    elapsed / targetTime * 100
  )


  // Account for elapsed time
  const tick = useCallback(() => {
    const now = performance.now()

    if (lastTick.current !== null) {
      const difference = now - lastTick.current

      setElapsed(previous => previous + difference)
      setSongElapsed(previous => previous + difference)
    }

    lastTick.current = now
  }, [])


  // Run timers
  useEffect(() => {
    if (!running || finished) return

    const interval = window.setInterval(tick, 200)

    return () => window.clearInterval(interval)
  }, [running, finished, tick])


  // Start or pause
  const toggleTimer = useCallback(() => {
    if (finished) return

    if (running) {
      tick()
      lastTick.current = null
      setRunning(false)
    } else {
      lastTick.current = performance.now()
      setRunning(true)
    }
  }, [running, finished, tick])


  // Change songs
  const moveSong = useCallback(direction => {
    if (finished) return

    const nextIndex = index + direction

    if (nextIndex < 0 || nextIndex >= songs.length) {
      return
    }

    if (running) tick()

    setIndex(nextIndex)
    setSongElapsed(0)
  }, [index, songs.length, running, finished, tick])


  // Finish performance
  function finishPerformance() {
    if (running) tick()

    lastTick.current = null
    setRunning(false)
    setFinished(true)
  }


  // Fullscreen
  async function toggleFullscreen() {
    setFullscreenError("")

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (panelRef.current?.requestFullscreen) {
        await panelRef.current.requestFullscreen()
      } else {
        setFullscreenError("Fullscreen is not supported.")
      }
    } catch {
      setFullscreenError("Unable to change fullscreen mode.")
    }
  }


  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreen(
        document.fullscreenElement === panelRef.current
      )
    }

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    )

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      )
    }
  }, [])


  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.repeat || finished) return

      if (
        event.target?.closest?.(
          "input, textarea, select, button, a"
        )
      ) {
        return
      }

      if (event.key === "ArrowRight") {
        event.preventDefault()
        moveSong(1)
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault()
        moveSong(-1)
      }

      if (event.code === "Space") {
        event.preventDefault()
        toggleTimer()
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      )
    }
  }, [moveSong, toggleTimer, finished])


  // Exit performance
  async function exitPerformance() {
    if ((running || elapsed > 0) && !finished) {
      const confirmed = window.confirm(
        "Exit performance? Your timers will be lost."
      )

      if (!confirmed) return
    }

    try {
      if (
        document.fullscreenElement === panelRef.current
      ) {
        await document.exitFullscreen()
      }
    } finally {
      onExit()
    }
  }


  // Handle empty setlists
  if (!currentSong) {
    return (
      <section className="panel">
        <h2>No Songs Available</h2>

        <p>Add songs before starting a performance.</p>

        <button onClick={onExit}>
          Back to Setlist
        </button>
      </section>
    )
  }


  return (
    <section className="performance-mode" ref={panelRef}>

      <header className="performance-toolbar">
        <span className="performance-label">
          ● PERFORMANCE MODE
        </span>

        <div className="song-actions">
          {!finished && (
            <button
              onClick={() => setTunerOpen(value => !value)}
            >
              {tunerOpen ? "Close Tuner" : "Tuner"}
            </button>
          )}

          <button onClick={toggleFullscreen}>
            {fullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>

          <button onClick={exitPerformance}>
            Exit
          </button>
        </div>
      </header>

      {fullscreenError && (
        <p className="duration-warning" role="alert">
          {fullscreenError}
        </p>
      )}

      {tunerOpen && !finished && (
        <Tuner
          key={`${currentSong.id}-${index}`}
          initialTuning={currentSong.tuning}
        />
      )}

      {finished ? (

        <div className="performance-summary">

          <span className="performance-label">
            PERFORMANCE COMPLETE
          </span>

          <h1>{setlist.name}</h1>

          <div className="performance-timers">

            <div className="performance-timer">
              <span>Total Performance Time</span>
              <strong>{formatTime(elapsed)}</strong>
            </div>

            <div className="performance-timer">
              <span>Setlist Songs</span>
              <strong>{songs.length}</strong>
            </div>

          </div>
<div className="performance-save-section">

  <h2>Save This Performance</h2>

  <PerformanceLogForm
    initial={{
      name: setlist.name,
      durationSeconds: Math.floor(elapsed / 1000)
    }}
  />

</div>
          <button
            className="btn-primary"
            onClick={exitPerformance}
          >
            Return to Setlist
          </button>

        </div>

      ) : (

        <>

          <div className="performance-set-header">
            <h2>{setlist.name}</h2>

            <span>
              Song {index + 1} of {songs.length}
            </span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${(index + 1) / songs.length * 100}%`
              }}
            />
          </div>


          {/* Timers */}
          <div className="performance-timers">

            <div className="performance-timer">
              <span>Current Song</span>
              <strong>{formatTime(songElapsed)}</strong>
            </div>

            <div className="performance-timer">
              <span>Total Performance</span>
              <strong>{formatTime(elapsed)}</strong>
            </div>

            <div className="performance-timer">
              <span>
                {overtime > 0 ? "Over Target" : "Remaining"}
              </span>

              <strong>
                {formatTime(overtime || remaining)}
              </strong>
            </div>

          </div>


          <div className="performance-timer-controls">

            <button
              className="btn-primary"
              onClick={toggleTimer}
            >
              {running
                ? "Pause Timer"
                : elapsed > 0
                  ? "Resume Timer"
                  : "Start Performance"}
            </button>

            <span className={
              running ? "status-ready" : "status-practice"
            }>
              {running ? "● Running" : "● Timer stopped"}
            </span>

          </div>


          <div className="performance-target">
            <span>
              {setlist.target_minutes}-minute target
            </span>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>


          {/* Current song */}
          <div className="current-performance-song">

            <span>NOW PERFORMING</span>

            <h1>{currentSong.title}</h1>

            <p>{currentSong.artist}</p>

            <div className="performance-song-settings">

              <div>
                <span>Key</span>
                <strong>
                  {currentSong.musical_key || "Not set"}
                </strong>
              </div>

              <div>
                <span>Tuning</span>
                <strong>
                  {currentSong.tuning || "Not set"}
                </strong>
              </div>

              <div>
                <span>Capo</span>
                <strong>
                  {currentSong.capo > 0
                    ? `Fret ${currentSong.capo}`
                    : "None"}
                </strong>
              </div>

              <div>
                <span>Duration</span>
                <strong>
                  {currentSong.duration_seconds
                    ? formatTime(
                        currentSong.duration_seconds * 1000
                      )
                    : "Not set"}
                </strong>
              </div>

            </div>

          </div>


          {/* Chords */}
          <div className="performance-section">

            <span>CHORD PROGRESSION</span>

            <div className="performance-chords">
              {currentSong.chords || "No chords entered"}
            </div>

          </div>


          {/* Notes */}
          <div className="performance-section">

            <span>PERFORMANCE NOTES</span>

            <div className="performance-notes">
              {currentSong.notes || "No notes entered"}
            </div>

          </div>


          {/* Navigation */}
          <div className="performance-navigation">

            <button
              disabled={index === 0}
              onClick={() => moveSong(-1)}
            >
              ← Previous Song
            </button>

            {nextSong ? (

              <button
                className="btn-primary"
                onClick={() => moveSong(1)}
              >
                Next Song →
              </button>

            ) : (

              <button
                className="btn-primary"
                onClick={finishPerformance}
              >
                Finish Performance
              </button>

            )}

          </div>


          <div className="upcoming-song">

            <span>UP NEXT</span>

            <strong>
              {nextSong?.title || "End of setlist"}
            </strong>

            {nextSong && <p>{nextSong.artist}</p>}

          </div>

          <p className="keyboard-hints">
            ← Previous · → Next · Space Start/Pause
          </p>

        </>

      )}

    </section>
  )
}

export default PerformanceMode
