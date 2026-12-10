
import { useState } from 'react'


function formatDuration(seconds) {
  const total = Number(seconds) || 0

  if (total === 0) {
    return "Not set"
  }

  const minutes = Math.floor(total / 60)
  const remaining = total % 60

  return `${minutes}:${String(remaining).padStart(2, "0")}`
}


function SongCard({
  song,
  editingId,
  editData,
  updateEditField,
  saveEdit,
  cancelEditing,
  toggleReady,
  startEditing,
  deleteSong
}) {

  const [expanded, setExpanded] = useState(false)

  const isEditing = editingId === song.id

  return (
    <li className="song-row">

      {isEditing ? (

        <div className="extended-edit-form">

          <h3>Edit Song Details</h3>

          <div className="song-details-grid">

            <label>
              Song Title
              <input
                value={editData.title}
                onChange={event =>
                  updateEditField("title", event.target.value)
                }
              />
            </label>

            <label>
              Artist
              <input
                value={editData.artist}
                onChange={event =>
                  updateEditField("artist", event.target.value)
                }
              />
            </label>

            <label>
              Musical Key
              <input
                placeholder="Am, C major, E minor..."
                value={editData.musical_key}
                onChange={event =>
                  updateEditField(
                    "musical_key",
                    event.target.value
                  )
                }
              />
            </label>

            <label>
              Guitar Tuning
              <input
                placeholder="Standard, Drop D..."
                value={editData.tuning}
                onChange={event =>
                  updateEditField("tuning", event.target.value)
                }
              />
            </label>

            <label>
              Duration — Minutes
              <input
                type="number"
                min="0"
                max="1440"
                value={editData.minutes}
                onChange={event =>
                  updateEditField("minutes", event.target.value)
                }
              />
            </label>

            <label>
              Duration — Seconds
              <input
                type="number"
                min="0"
                max="59"
                value={editData.seconds}
                onChange={event =>
                  updateEditField("seconds", event.target.value)
                }
              />
            </label>

            <label>
              Capo Fret (0 = No Capo)
              <input
                type="number"
                min="0"
                max="24"
                value={editData.capo}
                onChange={event =>
                  updateEditField("capo", event.target.value)
                }
              />
            </label>

          </div>

          <label>
            Chord Progression

            <textarea
              rows="2"
              placeholder="Am - F - C - G"
              value={editData.chords}
              onChange={event =>
                updateEditField("chords", event.target.value)
              }
            />
          </label>

          <label>
            Performance Notes

            <textarea
              rows="4"
              placeholder="Strumming patterns, vocal cues, effects..."
              value={editData.notes}
              onChange={event =>
                updateEditField("notes", event.target.value)
              }
            />
          </label>

          <div className="song-actions">
            <button
              className="btn-primary"
              onClick={saveEdit}
            >
              Save Details
            </button>

            <button onClick={cancelEditing}>
              Cancel
            </button>
          </div>

        </div>

      ) : (

        <>

          <div className="song-icon">♫</div>

          <div className="song-info">

            <div className="song-title">
              {song.title}
            </div>

            <div className="song-artist">
              {song.artist}
            </div>

            <span
              className={
                song.ready
                  ? "status-ready"
                  : "status-practice"
              }
            >
              {song.ready
                ? "● Ready to Perform"
                : "● Needs Practice"}
            </span>

            <div className="song-metadata">

              {song.musical_key && (
                <span>
                  Key: {song.musical_key}
                </span>
              )}

              {song.duration_seconds > 0 && (
                <span>
                  {formatDuration(song.duration_seconds)}
                </span>
              )}

            </div>

          </div>


          {/* Song actions */}
          <div className="song-actions">

            <button
              onClick={() => toggleReady(song.id)}
            >
              {song.ready ? "Mark Unready" : "Mark Ready"}
            </button>

            <button
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
            >
              {expanded ? "Hide Details" : "Show Details"}
            </button>

            <button onClick={() => startEditing(song)}>
              Edit
            </button>

            <button
              className="btn-danger"
              onClick={() => deleteSong(song.id)}
            >
              Delete
            </button>

          </div>


          {/* Expandable details */}
          {expanded && (
            <div className="expanded-song-details">

              <div className="song-details-grid">

                <div className="detail-item">
                  <span>Musical Key</span>
                  <strong>
                    {song.musical_key || "Not set"}
                  </strong>
                </div>

                <div className="detail-item">
                  <span>Duration</span>
                  <strong>
                    {formatDuration(song.duration_seconds)}
                  </strong>
                </div>

                <div className="detail-item">
                  <span>Guitar Tuning</span>
                  <strong>
                    {song.tuning || "Not set"}
                  </strong>
                </div>

                <div className="detail-item">
                  <span>Capo</span>
                  <strong>
                    {song.capo > 0
                      ? `Fret ${song.capo}`
                      : "No Capo"}
                  </strong>
                </div>

              </div>

              <div className="detail-item">
                <span>Chord Progression</span>

                <p className="chord-text">
                  {song.chords || "No chords added yet."}
                </p>
              </div>

              <div className="detail-item">
                <span>Performance Notes</span>

                <p className="notes-text">
                  {song.notes || "No performance notes yet."}
                </p>
              </div>

            </div>
          )}

        </>

      )}

    </li>
  )
}

export default SongCard
