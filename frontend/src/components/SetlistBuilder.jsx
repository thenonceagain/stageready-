import PerformanceMode from './PerformanceMode'
import { useState, useEffect } from 'react'

import {
  getSetlists,
  getSetlist,
  createSetlist,
  updateSetlist,
  saveSetlistSongs,
  removeSetlist
} from '../api'


function formatDuration(seconds) {
  const total = Number(seconds) || 0
  const minutes = Math.floor(total / 60)
  const remaining = total % 60

  return `${minutes}:${String(remaining).padStart(2, "0")}`
}


function SetlistBuilder({ songs }) {

  const [setlists, setSetlists] = useState([])
  const [selected, setSelected] = useState(null)

  const [newName, setNewName] = useState("")
  const [newTarget, setNewTarget] = useState("30")

  const [editName, setEditName] = useState("")
  const [editTarget, setEditTarget] = useState("30")

  const [selectedSongId, setSelectedSongId] = useState("")
  const [readyOnly, setReadyOnly] = useState(false)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [performing, setPerforming] = useState(false)

  // Load saved setlists
  async function loadSetlists() {
    setLoading(true)
    setError("")

    try {
      const data = await getSetlists()
      setSetlists(data)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSetlists()
  }, [])


  // Open a setlist
  async function openSetlist(id) {
    setBusy(true)
    setError("")

    try {
      const data = await getSetlist(id)

      setSelected(data)
      setEditName(data.name)
      setEditTarget(String(data.target_minutes))
      setSelectedSongId("")

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }


  // Update the selected setlist and sidebar
  function applyUpdatedSetlist(updated) {
    setSelected(updated)

    setSetlists(previous =>
      previous.map(setlist =>
        setlist.id === updated.id
          ? updated
          : setlist
      )
    )
  }


  // Create a new setlist
  async function handleCreate(event) {
    event.preventDefault()

    setError("")

    if (!newName.trim()) {
      setError("Please enter a setlist name.")
      return
    }

    setBusy(true)

    try {
      const created = await createSetlist(
        newName.trim(),
        Number(newTarget)
      )

      setSetlists(previous => [
        created,
        ...previous
      ])

      setSelected(created)
      setEditName(created.name)
      setEditTarget(String(created.target_minutes))
      setSelectedSongId("")
      setNewName("")

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }


  // Save setlist name and target
  async function handleSaveSettings() {
    if (!selected) return

    setError("")

    if (!editName.trim()) {
      setError("Please enter a setlist name.")
      return
    }

    const target = Number(editTarget)

    if (
      !Number.isInteger(target) ||
      target < 1 ||
      target > 1440
    ) {
      setError("Please enter a valid target duration.")
      return
    }

    setBusy(true)

    try {
      const updated = await updateSetlist(selected.id, {
        name: editName.trim(),
        target_minutes: target
      })

      applyUpdatedSetlist(updated)
      setEditName(updated.name)

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }


  // Save ordered song IDs to Flask
  async function saveSongOrder(songIds) {
    if (!selected || busy) return

    setBusy(true)
    setError("")

    try {
      const updated = await saveSetlistSongs(
        selected.id,
        songIds
      )

      applyUpdatedSetlist(updated)
      return true

    } catch (error) {
      setError(error.message)
      return false

    } finally {
      setBusy(false)
    }
  }


  // Add a song to the setlist
  async function addSongToSetlist() {
    if (!selected || !selectedSongId) return

    const songIds = selected.songs.map(
      song => song.id
    )

    songIds.push(Number(selectedSongId))

    const saved = await saveSongOrder(songIds)

    if (saved) {
      setSelectedSongId("")
    }
  }


  // Remove a song from the setlist
  async function removeSongFromSetlist(index) {
    if (!selected) return

    const songIds = selected.songs
      .filter((song, position) => position !== index)
      .map(song => song.id)

    await saveSongOrder(songIds)
  }


  // Move a song up or down
  async function moveSong(index, direction) {
    if (!selected) return

    const newIndex = index + direction

    if (
      newIndex < 0 ||
      newIndex >= selected.songs.length
    ) {
      return
    }

    const songIds = selected.songs.map(
      song => song.id
    )

    const temporary = songIds[index]

    songIds[index] = songIds[newIndex]
    songIds[newIndex] = temporary

    await saveSongOrder(songIds)
  }


  // Delete a setlist
  async function handleDelete() {
    if (!selected) return

    const confirmed = window.confirm(
      `Delete "${selected.name}"? Your repertoire will not be affected.`
    )

    if (!confirmed) return

    setBusy(true)
    setError("")

    try {
      await removeSetlist(selected.id)

      setSetlists(previous =>
        previous.filter(
          setlist => setlist.id !== selected.id
        )
      )

      setSelected(null)

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }


  // Available repertoire
  const availableSongs = readyOnly
    ? songs.filter(song => song.ready)
    : songs


  // Duration calculations
  const totalDuration = selected?.total_duration || 0

  const targetDuration =
    (selected?.target_minutes || 30) * 60

  const remaining = Math.max(
    0,
    targetDuration - totalDuration
  )

  const overtime = Math.max(
    0,
    totalDuration - targetDuration
  )

  const progress = Math.min(
    100,
    Math.round(totalDuration / targetDuration * 100)
  )

  const missingDurations = selected?.songs.filter(
    song => !song.duration_seconds
  ).length || 0
  // Launch performance mode
function launchPerformance() {
  if (!selected || selected.songs.length === 0) {
    setError("Add songs before starting a performance.")
    return
  }

  setPerforming(true)
}

// Display performance mode
if (performing && selected) {
  return (
    <PerformanceMode
      setlist={selected}
      onExit={() => setPerforming(false)}
    />
  )
}


  return (
    <section className="setlist-manager">

      <h2>Setlist Builder</h2>

      <p className="subtitle">
        Plan your next performance.
      </p>


      {/* Error message */}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>

          <button onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}


      {/* Create setlist */}
      <section className="panel">

        <h2>Create a Setlist</h2>

        <form
          className="form-row"
          onSubmit={handleCreate}
        >
          <input
            aria-label="Setlist name"
            placeholder="Saturday Busking Set"
            value={newName}
            onChange={event =>
              setNewName(event.target.value)
            }
            disabled={busy || loading}
          />

          <select
            aria-label="Target duration"
            value={newTarget}
            onChange={event =>
              setNewTarget(event.target.value)
            }
            disabled={busy || loading}
          >
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="45">45 minutes</option>
            <option value="60">1 hour</option>
            <option value="90">90 minutes</option>
            <option value="120">2 hours</option>
            <option value="180">3 hours</option>
          </select>

          <button
            className="btn-primary"
            type="submit"
            disabled={busy || loading}
          >
            + Create Setlist
          </button>

        </form>

      </section>


      {/* Saved setlists */}
      <section className="panel">

        <h2>Saved Setlists</h2>

        {loading && <p>Loading setlists...</p>}

        {!loading && setlists.length === 0 && (
          <p className="subtitle">
            No setlists available yet.
          </p>
        )}

        <div className="saved-setlists">

          {setlists.map(setlist => (
            <button
              key={setlist.id}
              className={
                selected?.id === setlist.id
                  ? "setlist-option active"
                  : "setlist-option"
              }
              onClick={() => openSetlist(setlist.id)}
              disabled={busy || loading}
            >
              <strong>{setlist.name}</strong>

              <span>
                {setlist.song_count} songs
                {" · "}
                {formatDuration(setlist.total_duration)}
              </span>

              <span>
                Target: {setlist.target_minutes} min
              </span>

            </button>
          ))}

        </div>

      </section>


      {/* Selected setlist */}
      {selected && (

        <section className="panel">

          <div className="setlist-heading">

  <h2>{selected.name}</h2>

  <button
    className="btn-launch-performance"
    onClick={launchPerformance}
    disabled={busy || selected.songs.length === 0}
  >
    ▶ Launch Performance
  </button>

</div>


          {/* Setlist settings */}
          <div className="setlist-settings">

            <label>
              Setlist Name

              <input
                value={editName}
                onChange={event =>
                  setEditName(event.target.value)
                }
                disabled={busy}
              />
            </label>

            <label>
              Target Minutes

              <input
                type="number"
                min="1"
                max="1440"
                value={editTarget}
                onChange={event =>
                  setEditTarget(event.target.value)
                }
                disabled={busy}
              />
            </label>

            <button
              onClick={handleSaveSettings}
              disabled={busy}
            >
              Save Settings
            </button>

          </div>


          {/* Performance duration */}
          <div className="setlist-duration">

            <span>Performance Duration</span>

            <div className="setlist-time">
              {formatDuration(totalDuration)}

              <small>
                {" / "}
                {formatDuration(targetDuration)}
              </small>
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Setlist duration target"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            {remaining > 0 ? (
              <p>
                {formatDuration(remaining)} remaining
              </p>
            ) : overtime > 0 ? (
              <p>
                {formatDuration(overtime)} over target
              </p>
            ) : (
              <p>Target duration reached!</p>
            )}

            {missingDurations > 0 && (
              <p className="duration-warning">
                {missingDurations} song(s) have no
                duration entered.
              </p>
            )}

          </div>


          {/* Add songs */}
          <h3>Add Songs</h3>

          <label className="ready-filter">
            <input
              type="checkbox"
              checked={readyOnly}
              disabled={busy}
              onChange={event => {
                setReadyOnly(event.target.checked)
                setSelectedSongId("")
              }}
            />

            Performance-ready songs only
          </label>

          <div className="form-row">

            <select
              aria-label="Choose a song"
              value={selectedSongId}
              onChange={event =>
                setSelectedSongId(event.target.value)
              }
              disabled={busy}
            >
              <option value="">
                Select a song...
              </option>

              {availableSongs.map(song => (
                <option
                  key={song.id}
                  value={song.id}
                >
                  {song.title} - {song.artist}
                  {song.duration_seconds > 0
                    ? ` (${formatDuration(song.duration_seconds)})`
                    : ""}
                </option>
              ))}

            </select>

            <button
              className="btn-primary"
              onClick={addSongToSetlist}
              disabled={busy || !selectedSongId}
            >
              + Add to Setlist
            </button>

          </div>


          {/* Ordered song list */}
          <h3>Performance Order</h3>

          {selected.songs.length === 0 && (
            <div className="empty-state">
              Add songs from your repertoire
              to build this setlist.
            </div>
          )}

          <ol className="setlist-song-list">

            {selected.songs.map((song, index) => (
              <li
                className="setlist-song-row"
                key={`${song.id}-${index}`}
              >

                <span className="setlist-position">
                  {index + 1}
                </span>

                <div className="song-info">

                  <div className="song-title">
                    {song.title}
                  </div>

                  <div className="song-artist">
                    {song.artist}
                  </div>

                  <span className={
                    song.ready
                      ? "status-ready"
                      : "status-practice"
                  }>
                    {song.ready
                      ? "Ready to Perform"
                      : "Needs Practice"}
                  </span>

                </div>

                <span className="setlist-song-duration">
                  {song.duration_seconds
                    ? formatDuration(song.duration_seconds)
                    : "Not set"}
                </span>

                <div className="song-actions">

                  <button
                    aria-label={`Move ${song.title} up`}
                    disabled={busy || index === 0}
                    onClick={() => moveSong(index, -1)}
                  >
                    ↑
                  </button>

                  <button
                    aria-label={`Move ${song.title} down`}
                    disabled={
                      busy ||
                      index === selected.songs.length - 1
                    }
                    onClick={() => moveSong(index, 1)}
                  >
                    ↓
                  </button>

                  <button
                    className="btn-danger"
                    onClick={() =>
                      removeSongFromSetlist(index)
                    }
                    disabled={busy}
                  >
                    Remove
                  </button>

                </div>

              </li>
            ))}

          </ol>

          <p className="subtitle">
            {busy
              ? "Saving or loading..."
              : "Song order changes are saved automatically."}
          </p>

          <button
            className="btn-danger"
            onClick={handleDelete}
            disabled={busy}
          >
            Delete Setlist
          </button>

        </section>

      )}

    </section>
  )
}

export default SetlistBuilder
