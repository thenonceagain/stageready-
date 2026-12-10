
import SongCard from './SongCard'


function SongList({
  filteredSongs,
  totalSongs,
  editingId,
  editData,
  updateEditField,
  saveEdit,
  cancelEditing,
  toggleReady,
  startEditing,
  deleteSong
}) {

  return (
    <>

      <p className="results-count">
        Showing {filteredSongs.length} of {totalSongs} songs
      </p>

      {filteredSongs.length === 0 && (
        <div className="empty-state">
          No matching songs found.
        </div>
      )}

      <ul className="song-list">

        {filteredSongs.map(song => (
          <SongCard
            key={song.id}
            song={song}
            editingId={editingId}
            editData={editData}
            updateEditField={updateEditField}
            saveEdit={saveEdit}
            cancelEditing={cancelEditing}
            toggleReady={toggleReady}
            startEditing={startEditing}
            deleteSong={deleteSong}
          />
        ))}

      </ul>

    </>
  )
}

export default SongList
