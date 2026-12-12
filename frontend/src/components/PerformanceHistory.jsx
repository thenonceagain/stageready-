
import { useState, useEffect } from 'react'

import {
  getPerformances,
  createPerformance,
  removePerformance
} from '../api'


function formatDuration(seconds) {

  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remaining = seconds % 60

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remaining}s`
  }

  return `${minutes}m ${remaining}s`
}


function formatMoney(cents) {

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(cents / 100)

}


function localDate() {

  const now = new Date()

  const year = now.getFullYear()

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0")

  const day = String(
    now.getDate()
  ).padStart(2, "0")

  return `${year}-${month}-${day}`

}


// Reusable performance recording form
export function PerformanceLogForm({
  initial = {},
  onSaved
}) {

  const initialDuration = initial.durationSeconds || 0

  const [form, setForm] = useState({
    name: initial.name || "",
    location: "",
    performed_on: localDate(),
    minutes: String(Math.floor(initialDuration / 60)),
    seconds: String(initialDuration % 60),
    earnings: "0.00",
    songs_performed: "",
    notes: ""
  })

  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState("")


  function updateField(field, value) {

    setForm(previous => ({
      ...previous,
      [field]: value
    }))

  }


  async function handleSave(event) {

    event.preventDefault()

    if (busy || saved) return

    setError("")

    if (!form.name.trim()) {
      setError("Enter a performance name.")
      return
    }

    const minutes = Number(form.minutes)
    const seconds = Number(form.seconds)

    if (
      !Number.isInteger(minutes) ||
      !Number.isInteger(seconds) ||
      minutes < 0 ||
      seconds < 0 ||
      seconds > 59
    ) {
      setError("Enter a valid performance duration.")
      return
    }

    const duration = minutes * 60 + seconds

    if (duration < 1 || duration > 86400) {
      setError(
        "Duration must be between 1 second and 24 hours."
      )
      return
    }

    const earnings = form.earnings.trim() || "0"

    if (!/^\d+(\.\d{1,2})?$/.test(earnings)) {
      setError("Enter a valid earnings amount.")
      return
    }

    const earningsCents = Math.round(
      Number(earnings) * 100
    )

    if (
      !Number.isSafeInteger(earningsCents) ||
      earningsCents > 100000000
    ) {
      setError("Invalid earnings amount.")
      return
    }

    setBusy(true)

    try {

      const created = await createPerformance({
        name: form.name.trim(),
        location: form.location.trim(),
        performed_on: form.performed_on,
        duration_seconds: duration,
        earnings_cents: earningsCents,
        songs_performed: form.songs_performed.trim(),
        notes: form.notes.trim()
      })

      setSaved(true)

      if (onSaved) {
        onSaved(created)
      }

    } catch (error) {

      setError(error.message)

    } finally {

      setBusy(false)

    }

  }


  if (saved) {
    return (
      <div className="practice-notice" role="status">
        Performance saved to your history.
      </div>
    )
  }


  return (
    <form
      className="practice-form performance-log-form"
      onSubmit={handleSave}
    >

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <div className="song-details-grid">

        <label>
          Performance Name

          <input
            value={form.name}
            maxLength="120"
            placeholder="Saturday Busking"
            disabled={busy}
            onChange={event =>
              updateField("name", event.target.value)
            }
          />
        </label>


        <label>
          Location

          <input
            value={form.location}
            maxLength="200"
            placeholder="Market & Powell"
            disabled={busy}
            onChange={event =>
              updateField("location", event.target.value)
            }
          />
        </label>


        <label>
          Performance Date

          <input
            type="date"
            value={form.performed_on}
            disabled={busy}
            required
            onChange={event =>
              updateField("performed_on", event.target.value)
            }
          />
        </label>


        <label>
          Earnings ($)

          <input
            type="number"
            min="0"
            step="0.01"
            value={form.earnings}
            disabled={busy}
            onChange={event =>
              updateField("earnings", event.target.value)
            }
          />
        </label>


        <label>
          Duration - Minutes

          <input
            type="number"
            min="0"
            max="1440"
            value={form.minutes}
            disabled={busy}
            onChange={event =>
              updateField("minutes", event.target.value)
            }
          />
        </label>


        <label>
          Duration - Seconds

          <input
            type="number"
            min="0"
            max="59"
            value={form.seconds}
            disabled={busy}
            onChange={event =>
              updateField("seconds", event.target.value)
            }
          />
        </label>

      </div>


      <label>
        Songs Actually Performed

        <textarea
          rows="4"
          maxLength="10000"
          placeholder="Enter the songs you performed..."
          value={form.songs_performed}
          disabled={busy}
          onChange={event =>
            updateField(
              "songs_performed",
              event.target.value
            )
          }
        />
      </label>


      <label>
        Performance Notes

        <textarea
          rows="4"
          maxLength="10000"
          placeholder="Audience response, equipment, lessons learned..."
          value={form.notes}
          disabled={busy}
          onChange={event =>
            updateField("notes", event.target.value)
          }
        />
      </label>


      <button
        type="submit"
        className="btn-primary"
        disabled={busy}
      >
        {busy ? "Saving..." : "Save Performance"}
      </button>

    </form>
  )

}


// Main performance history dashboard
function PerformanceHistory() {

  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [formKey, setFormKey] = useState(0)


  async function loadHistory() {

    setLoading(true)
    setError("")

    try {

      const data = await getPerformances()

      setRecords(data)

    } catch (error) {

      setError(error.message)

    } finally {

      setLoading(false)

    }

  }


  useEffect(() => {
    loadHistory()
  }, [])


  function handleSaved(record) {

    setRecords(previous => [
      record,
      ...previous
    ])

    setFormKey(previous => previous + 1)

    setNotice("Performance saved successfully.")

  }


  async function handleDelete(id) {

    if (busy) return

    const confirmed = window.confirm(
      "Delete this performance record?"
    )

    if (!confirmed) return

    setBusy(true)
    setError("")
    setNotice("")

    try {

      await removePerformance(id)

      setRecords(previous =>
        previous.filter(record => record.id !== id)
      )

    } catch (error) {

      setError(error.message)

    } finally {

      setBusy(false)

    }

  }


  // Calculate lifetime statistics
  const totalDuration = records.reduce(
    (total, record) =>
      total + record.duration_seconds,
    0
  )

  const totalEarnings = records.reduce(
    (total, record) =>
      total + record.earnings_cents,
    0
  )

  const hourlyEarnings = totalDuration > 0
    ? Math.round(totalEarnings / (totalDuration / 3600))
    : 0


  const sortedRecords = [...records].sort(
    (a, b) =>
      b.performed_on.localeCompare(a.performed_on) ||
      b.id - a.id
  )


  return (
    <section className="performance-history">

      <h2>Performance History</h2>

      <p className="subtitle">
        Track your performances, earnings and progress.
      </p>


      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>

          <button
            onClick={loadHistory}
            disabled={loading || busy}
          >
            Retry
          </button>
        </div>
      )}


      {notice && (
        <div className="practice-notice" role="status">
          {notice}
        </div>
      )}


      {/* Performance statistics */}
      <div className="practice-stats">

        <div className="stat-card">
          <p>Performances</p>
          <h3>{records.length}</h3>
        </div>

        <div className="stat-card">
          <p>Total Earnings</p>
          <h3>{formatMoney(totalEarnings)}</h3>
        </div>

        <div className="stat-card">
          <p>Total Playing Time</p>
          <h3>{formatDuration(totalDuration)}</h3>
        </div>

        <div className="stat-card">
          <p>Earnings per Playing Hour</p>
          <h3>{formatMoney(hourlyEarnings)}</h3>
        </div>

      </div>


      {/* Manual recording */}
      <section className="panel">

        <h2>Record a Performance</h2>

        {!loading && (
          <PerformanceLogForm
            key={formKey}
            onSaved={handleSaved}
          />
        )}

      </section>


      {/* History records */}
      <section className="panel">

        <div className="progress-header">

          <h2>Past Performances</h2>

          <button
            onClick={loadHistory}
            disabled={loading || busy}
          >
            Reload
          </button>

        </div>

        {loading && (
          <p>Loading performance history...</p>
        )}

        {!loading && records.length === 0 && (
          <p className="subtitle">
            No performances recorded yet.
          </p>
        )}


        {sortedRecords.map(record => (

          <article
            className="performance-record"
            key={record.id}
          >

            <div className="performance-record-header">

              <div className="song-info">

                <div className="song-title">
                  {record.name}
                </div>

                <div className="song-artist">
                  {record.location || "Location not recorded"}
                </div>

                <span className="subtitle">
                  {record.performed_on}
                </span>

              </div>


              <div className="record-earnings">

                <strong>
                  {formatMoney(record.earnings_cents)}
                </strong>

                <span>
                  {formatDuration(record.duration_seconds)}
                </span>

              </div>

            </div>


            {record.songs_performed && (

              <div className="detail-item">

                <span>Songs Performed</span>

                <p className="notes-text">
                  {record.songs_performed}
                </p>

              </div>

            )}


            {record.notes && (

              <div className="detail-item">

                <span>Performance Notes</span>

                <p className="notes-text">
                  {record.notes}
                </p>

              </div>

            )}


            <button
              className="btn-danger"
              onClick={() => handleDelete(record.id)}
              disabled={busy}
            >
              Delete Record
            </button>

          </article>

        ))}

      </section>

    </section>
  )

}

export default PerformanceHistory
