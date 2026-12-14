
import { useState, useEffect } from 'react'

import {
  getPracticeSessions,
  createPracticeSession,
  removePracticeSession
} from '../api'


function formatDuration(seconds) {
  const total = Math.floor(seconds || 0)

  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remaining = total % 60

  const mm = String(minutes).padStart(2, "0")
  const ss = String(remaining).padStart(2, "0")

  return hours > 0
    ? `${hours}:${mm}:${ss}`
    : `${mm}:${ss}`
}


function readGoal(userId) {
  try {
    return localStorage.getItem(`stageready-practice-goal-${userId}`)
      || "30"
  } catch {
    return "30"
  }
}


function PracticeTracker({ songs, userId }) {

  // Practice history
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  // Practice settings
  const [songId, setSongId] = useState("")
  const [notes, setNotes] = useState("")
  const [mode, setMode] = useState("timer")
  const [goal, setGoal] = useState(() => readGoal(userId))

  // Manual duration
  const [manualMinutes, setManualMinutes] = useState("0")
  const [manualSeconds, setManualSeconds] = useState("0")

  // Timer state
  const [elapsedMs, setElapsedMs] = useState(0)
  const [startedAt, setStartedAt] = useState(null)
  const [now, setNow] = useState(
    () => performance.now()
  )

  const running = startedAt !== null

  const activeTime = running
    ? Math.max(0, now - startedAt)
    : 0

  const timerSeconds = Math.floor(
    (elapsedMs + activeTime) / 1000
  )


  // Load practice history
  async function loadSessions() {
    setLoading(true)
    setError("")

    try {
      const data = await getPracticeSessions()
      setSessions(data)

    } catch (error) {
      setError(error.message)

    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
  }, [])


  // Keep the daily goal on this browser
  useEffect(() => {
    const value = Number(goal)

    if (
      Number.isInteger(value) &&
      value >= 1 &&
      value <= 1440
    ) {
      try {
        localStorage.setItem(
          `stageready-practice-goal-${userId}`,
          goal
        )
      } catch {
        // Continue if browser storage is unavailable
      }
    }
  }, [goal, userId])


  // Update timer
  useEffect(() => {

    if (!running) return

    const interval = window.setInterval(() => {
      setNow(performance.now())
    }, 200)

    return () => window.clearInterval(interval)

  }, [running])


  // Start or pause timer
  function toggleTimer() {

    setError("")
    setNotice("")

    if (!songId) {
      setError("Choose a song before practicing.")
      return
    }

    const time = performance.now()

    setNow(time)

    if (running) {

      setElapsedMs(previous =>
        previous + Math.max(0, time - startedAt)
      )

      setStartedAt(null)

    } else {

      setStartedAt(time)

    }
  }


  // Reset timer
  function resetTimer() {
    setStartedAt(null)
    setElapsedMs(0)
  }


  // Save practice session
  async function handleSave(event) {

    event.preventDefault()
    setError("")
    setNotice("")

    if (running || busy || loading) return

    if (!songId) {
      setError("Please select a song.")
      return
    }

    let duration = timerSeconds

    if (mode === "manual") {

      const minutes = Number(manualMinutes)
      const seconds = Number(manualSeconds)

      if (
        !Number.isInteger(minutes) ||
        !Number.isInteger(seconds) ||
        minutes < 0 ||
        seconds < 0 ||
        seconds > 59
      ) {
        setError("Enter a valid practice duration.")
        return
      }

      duration = minutes * 60 + seconds
    }

    if (duration < 1 || duration > 86400) {
      setError(
        "Practice duration must be between 1 second and 24 hours."
      )
      return
    }

    setBusy(true)

    try {

      const created = await createPracticeSession(
        Number(songId),
        duration,
        notes.trim()
      )

      setSessions(previous => [
        created,
        ...previous
      ])

      resetTimer()
      setManualMinutes("0")
      setManualSeconds("0")
      setNotes("")
      setNotice("Practice session saved successfully.")

    } catch (error) {

      setError(error.message)

    } finally {

      setBusy(false)

    }
  }


  // Delete a recorded session
  async function handleDelete(id) {

    if (busy) return

    const confirmed = window.confirm(
      "Delete this practice session?"
    )

    if (!confirmed) return

    setBusy(true)
    setError("")
    setNotice("")

    try {

      await removePracticeSession(id)

      setSessions(previous =>
        previous.filter(session => session.id !== id)
      )

    } catch (error) {

      setError(error.message)

    } finally {

      setBusy(false)

    }
  }


  // Calculate date boundaries
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const weekStart = new Date(today)
  weekStart.setDate(weekStart.getDate() - 6)


  // Daily and weekly statistics
  const todaySeconds = sessions
    .filter(session =>
      new Date(session.practiced_at) >= today
    )
    .reduce(
      (total, session) =>
        total + session.duration_seconds,
      0
    )

  const weekSeconds = sessions
    .filter(session =>
      new Date(session.practiced_at) >= weekStart
    )
    .reduce(
      (total, session) =>
        total + session.duration_seconds,
      0
    )

  const lifetimeSeconds = sessions.reduce(
    (total, session) =>
      total + session.duration_seconds,
    0
  )


  // Daily practice goal
  const goalMinutes =
    Number.isInteger(Number(goal)) &&
    Number(goal) >= 1 &&
    Number(goal) <= 1440
      ? Number(goal)
      : 30

  const goalSeconds = goalMinutes * 60

  const goalProgress = Math.min(
    100,
    Math.round(todaySeconds / goalSeconds * 100)
  )


  // Calculate practice statistics by song
  const songStatistics = songs.map(song => {

    const history = sessions.filter(
      session => session.song_id === song.id
    )

    const total = history.reduce(
      (sum, session) =>
        sum + session.duration_seconds,
      0
    )

    const lastPracticed = history.length > 0
      ? history.reduce((latest, session) =>
          new Date(session.practiced_at) > new Date(latest)
            ? session.practiced_at
            : latest,
          history[0].practiced_at
        )
      : null

    return {
      ...song,
      practiceSeconds: total,
      practiceCount: history.length,
      lastPracticed
    }

  })


  // Songs not practiced in the last seven calendar days
  const neglectedSongs = songStatistics
    .filter(song =>
      !song.lastPracticed ||
      new Date(song.lastPracticed) < weekStart
    )
    .sort((a, b) =>
      (a.lastPracticed
        ? new Date(a.lastPracticed).getTime()
        : 0) -
      (b.lastPracticed
        ? new Date(b.lastPracticed).getTime()
        : 0)
    )


  return (
    <section className="practice-tracker">

      <h2>Practice Dashboard</h2>

      <p className="subtitle">
        Build consistency. Track your progress.
      </p>


      {/* Messages */}
      {error && (
        <div className="error-banner" role="alert">

          <span>{error}</span>

          <button onClick={() => setError("")}>
            Dismiss
          </button>

        </div>
      )}

      {notice && (
        <div className="practice-notice" role="status">
          {notice}
        </div>
      )}

      {loading && (
        <p role="status">Loading practice history...</p>
      )}


      {/* Statistics */}
      <div className="practice-stats">

        <div className="stat-card">
          <p>Today</p>
          <h3>{formatDuration(todaySeconds)}</h3>
        </div>

        <div className="stat-card">
          <p>Last 7 Days</p>
          <h3>{formatDuration(weekSeconds)}</h3>
        </div>

        <div className="stat-card">
          <p>Total Practice</p>
          <h3>{formatDuration(lifetimeSeconds)}</h3>
        </div>

        <div className="stat-card">
          <p>Sessions</p>
          <h3>{sessions.length}</h3>
        </div>

      </div>


      {/* Daily goal */}
      <section className="panel">

        <div className="progress-header">

          <h2>Daily Practice Goal</h2>

          <strong>{goalProgress}%</strong>

        </div>

        <label className="practice-goal-input">

          Daily goal in minutes

          <input
            type="number"
            min="1"
            max="1440"
            value={goal}
            onChange={event =>
              setGoal(event.target.value)
            }
          />

        </label>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Daily practice goal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goalProgress}
        >
          <div
            className="progress-fill"
            style={{ width: `${goalProgress}%` }}
          />
        </div>

        <p className="subtitle">
          {formatDuration(todaySeconds)}
          {" / "}
          {formatDuration(goalSeconds)}
          {" practiced today"}
        </p>

        {goalProgress === 100 && (
          <p className="status-ready">
            Daily practice goal achieved!
          </p>
        )}

      </section>


      {/* Practice session editor */}
      <section className="panel">

        <h2>Record Practice</h2>

        <form
          className="practice-form"
          onSubmit={handleSave}
        >

          <label>

            Choose a Song

            <select
              value={songId}
              disabled={
                busy ||
                running ||
                elapsedMs > 0
              }
              onChange={event =>
                setSongId(event.target.value)
              }
            >

              <option value="">
                Select a song...
              </option>

              {songs.map(song => (
                <option
                  key={song.id}
                  value={song.id}
                >
                  {song.title} - {song.artist}
                </option>
              ))}

            </select>

          </label>


          {/* Practice mode */}
          <div className="practice-mode-buttons">

            <button
              type="button"
              className={
                mode === "timer" ? "nav-active" : ""
              }
              disabled={running || busy}
              onClick={() => setMode("timer")}
            >
              Live Timer
            </button>

            <button
              type="button"
              className={
                mode === "manual" ? "nav-active" : ""
              }
              disabled={
                running || busy || elapsedMs > 0
              }
              onClick={() => setMode("manual")}
            >
              Manual Entry
            </button>

          </div>


          {/* Live practice timer */}
          {mode === "timer" ? (

            <div className="practice-timer">

              <span>Practice Duration</span>

              <div className="practice-clock">
                {formatDuration(timerSeconds)}
              </div>

              <div className="practice-mode-buttons">

                <button
                  type="button"
                  className="btn-primary"
                  disabled={!songId || busy}
                  onClick={toggleTimer}
                >
                  {running
                    ? "Pause"
                    : elapsedMs > 0
                      ? "Resume"
                      : "Start Practice"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={resetTimer}
                >
                  Reset
                </button>

              </div>

            </div>

          ) : (

            <div className="manual-duration">

              <label>
                Minutes

                <input
                  type="number"
                  min="0"
                  max="1440"
                  value={manualMinutes}
                  onChange={event =>
                    setManualMinutes(event.target.value)
                  }
                  disabled={busy}
                />
              </label>

              <label>
                Seconds

                <input
                  type="number"
                  min="0"
                  max="59"
                  value={manualSeconds}
                  onChange={event =>
                    setManualSeconds(event.target.value)
                  }
                  disabled={busy}
                />
              </label>

            </div>

          )}


          {/* Practice notes */}
          <label>

            Practice Notes

            <textarea
              rows="4"
              maxLength="2000"
              placeholder="What improved? What needs more work?"
              value={notes}
              disabled={busy}
              onChange={event =>
                setNotes(event.target.value)
              }
            />

          </label>

          <button
            type="submit"
            className="btn-primary"
            disabled={
              busy ||
              running ||
              loading ||
              !songId
            }
          >
            {busy ? "Saving..." : "Save Practice Session"}
          </button>

        </form>

        <p className="subtitle">
          Pause the timer before saving your session.
        </p>

      </section>


      {/* Song practice statistics */}
      <section className="panel">

        <h2>Practice by Song</h2>

        {songStatistics.length === 0 && (
          <p className="subtitle">
            Add songs to your repertoire first.
          </p>
        )}

        {songStatistics.map(song => (

          <div
            className="practice-history-row"
            key={song.id}
          >

            <div className="song-info">

              <div className="song-title">
                {song.title}
              </div>

              <div className="song-artist">
                {song.artist}
              </div>

              <span className="subtitle">
                {song.practiceCount} sessions
                {" · Last practiced: "}
                {song.lastPracticed
                  ? new Date(
                      song.lastPracticed
                    ).toLocaleDateString()
                  : "Never recorded"}
              </span>

            </div>

            <strong className="practice-duration">
              {formatDuration(song.practiceSeconds)}
            </strong>

          </div>

        ))}

      </section>


      {/* Neglected songs */}
      <section className="panel">

        <h2>Songs Needing Attention</h2>

        <p className="subtitle">
          Songs with no recorded practice in the last 7 days.
        </p>

        {neglectedSongs.length === 0 && (
          <p className="status-ready">
            No neglected songs!
          </p>
        )}

        {neglectedSongs.map(song => (

          <div
            className="practice-history-row"
            key={song.id}
          >

            <div className="song-info">

              <div className="song-title">
                {song.title}
              </div>

              <div className="song-artist">
                {song.artist}
              </div>

            </div>

            <span className="status-practice">
              {song.lastPracticed
                ? new Date(
                    song.lastPracticed
                  ).toLocaleDateString()
                : "Never recorded"}
            </span>

          </div>

        ))}

      </section>


      {/* Practice history */}
      <section className="panel">

        <div className="progress-header">

          <h2>Practice History</h2>

          <button
            type="button"
            onClick={loadSessions}
            disabled={loading || busy}
          >
            Reload
          </button>

        </div>

        {sessions.length === 0 && (
          <p className="subtitle">
            No practice sessions recorded yet.
          </p>
        )}

        {sessions.map(session => (

          <div
            className="practice-history-row"
            key={session.id}
          >

            <div className="song-info">

              <div className="song-title">
                {session.title}
              </div>

              <div className="song-artist">
                {new Date(
                  session.practiced_at
                ).toLocaleString()}
              </div>

              {session.notes && (
                <p className="practice-notes">
                  {session.notes}
                </p>
              )}

            </div>

            <strong className="practice-duration">
              {formatDuration(session.duration_seconds)}
            </strong>

            <button
              className="btn-danger"
              disabled={busy}
              onClick={() => handleDelete(session.id)}
            >
              Delete
            </button>

          </div>

        ))}

      </section>

    </section>
  )
}

export default PracticeTracker
