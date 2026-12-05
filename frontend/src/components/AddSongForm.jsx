
function AddSongForm({
  newTitle,
  setNewTitle,
  newArtist,
  setNewArtist,
  addSong
}) {
  return (
    <section className="panel">
      <h2>Add a Song</h2>

      <form className="form-row" onSubmit={addSong}>
        <input
          aria-label="Song title"
          placeholder="Song title"
          value={newTitle}
          onChange={event => setNewTitle(event.target.value)}
        />

        <input
          aria-label="Artist"
          placeholder="Artist"
          value={newArtist}
          onChange={event => setNewArtist(event.target.value)}
        />

        <button className="btn-primary" type="submit">
          + Add Song
        </button>
      </form>
    </section>
  )
}

export default AddSongForm
