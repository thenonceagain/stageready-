
import type { FormEvent } from 'react'


interface AddSongFormProps {
  newTitle: string
  newArtist: string
  setNewTitle: (value: string) => void
  setNewArtist: (value: string) => void
  addSong: (
    event: FormEvent<HTMLFormElement>
  ) => void | Promise<void>
}


function AddSongForm({
  newTitle,
  newArtist,
  setNewTitle,
  setNewArtist,
  addSong
}: AddSongFormProps) {

  return (
    <section className="panel">

      <h2>Add a Song</h2>

      <form className="form-row" onSubmit={addSong}>

        <input
          aria-label="Song title"
          placeholder="Song title"
          value={newTitle}
          onChange={event =>
            setNewTitle(event.target.value)
          }
        />

        <input
          aria-label="Artist"
          placeholder="Artist"
          value={newArtist}
          onChange={event =>
            setNewArtist(event.target.value)
          }
        />

        <button className="btn-primary" type="submit">
          + Add Song
        </button>

      </form>

    </section>
  )
}

export default AddSongForm
