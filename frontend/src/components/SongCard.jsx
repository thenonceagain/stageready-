
function SongCard({
  song,
  editingId,
  editTitle,
  setEditTitle,
  editArtist,
  setEditArtist,
  saveEdit,
  setEditingId,
  toggleReady,
  startEditing,
  deleteSong
}) {
  return (
    <li className="song-row">

      {editingId === song.id ? (
        <div className="edit-form">

          <input
            aria-label="Edit song title"
            placeholder="Song title"
            value={editTitle}
            onChange={event => setEditTitle(event.target.value)}
          />

          <input
            aria-label="Edit artist"
            placeholder="Artist"
            value={editArtist}
            onChange={event => setEditArtist(event.target.value)}
          />

          <button
            className="btn-primary"
            onClick={saveEdit}
          >
            Save
          </button>

          <button onClick={() => setEditingId(null)}>
            Cancel
          </button>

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

          </div>

          <div className="song-actions">

            <button onClick={() => toggleReady(song.id)}>
              {song.ready ? "Mark Unready" : "Mark Ready"}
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
        </>
      )}

    </li>
  )
}

export default SongCard
