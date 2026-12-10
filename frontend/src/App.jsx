
import { useState, useEffect } from 'react'
import { getSongs, createSong, updateSong, removeSong } from './api'
import Dashboard from './components/Dashboard'
import AddSongForm from './components/AddSongForm'
import SongFilters from './components/SongFilters'
import SongList from './components/SongList'
import './App.css'

function App() {

  // Song state
  const [songs, setSongs] = useState([])
  const [errorMessage, setErrorMessage] = useState("")

  // Input state
  const [newTitle, setNewTitle] = useState("")
  const [newArtist, setNewArtist] = useState("")

  // Search and filtering
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  // Editing state
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState("")
  const [editArtist, setEditArtist] = useState("")

  // Retrieve songs from Flask
  useEffect(() => {
    async function loadSongs() {
      try {
        const data = await getSongs()
        setSongs(data)
      } catch (error) {
        console.error(error)
      }
    }

    loadSongs()
  }, [])

  // Statistics
  const totalSongs = songs.length
  const readySongs = songs.filter(song => song.ready).length
  const needsPractice = totalSongs - readySongs

  const readinessPercentage = totalSongs > 0
    ? Math.round((readySongs / totalSongs) * 100)
    : 0

  // Search and filter
  const filteredSongs = songs.filter(song => {
    const query = searchQuery.toLowerCase().trim()

    const matchesSearch =
      song.title.toLowerCase().includes(query) ||
      song.artist.toLowerCase().includes(query)

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "ready" && song.ready) ||
      (statusFilter === "practice" && !song.ready)

    return matchesSearch && matchesStatus
  })

  // Add song
async function addSong(event) {
  event.preventDefault()
  setErrorMessage("")

  if (!newTitle.trim() || !newArtist.trim()) {
    setErrorMessage("Please enter a song title and artist.")
    return
  }

  try {
    const newSong = await createSong(
      newTitle.trim(),
      newArtist.trim()
    )

    setSongs(previousSongs => [...previousSongs, newSong])

    setNewTitle("")
    setNewArtist("")
  } catch (error) {
  console.error(error)
  setErrorMessage("Failed to add song.")
}
}

  // Toggle readiness
async function toggleReady(id) {
  const song = songs.find(song => song.id === id)

  if (!song) return

  try {
    const updatedSong = await updateSong(id, {
      ready: !song.ready
    })

    setSongs(previousSongs =>
      previousSongs.map(song =>
        song.id === id ? updatedSong : song
      )
    )
  } catch (error) {
    console.error(error)
    setErrorMessage("Failed to update song.")
  }
}

  // Delete song
async function deleteSong(id) {
  try {
    await removeSong(id)

    setSongs(previousSongs =>
      previousSongs.filter(song => song.id !== id)
    )

  } catch (error) {
    console.error(error)
    setErrorMessage("Failed to delete song.")
  }
}

  // Start editing
  function startEditing(song) {
    setEditingId(song.id)
    setEditTitle(song.title)
    setEditArtist(song.artist)
  }

  // Save edits
async function saveEdit() {
  if (!editTitle.trim() || !editArtist.trim()) {
    setErrorMessage("Failed to save changes.")
    return
  }

  try {
    const updatedSong = await updateSong(editingId, {
      title: editTitle.trim(),
      artist: editArtist.trim()
    })

    setSongs(previousSongs =>
      previousSongs.map(song =>
        song.id === editingId ? updatedSong : song
      )
    )

    setEditingId(null)

    } catch (error) {
    console.error(error)
    setErrorMessage("Please enter a song title and artist.")
  }
}

  return (
    <main className="app-container">

      {/* Header */}
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">♫</div>
          <div>
            <h1>StageReady</h1>
            <p>Practice. Prepare. Perform.</p>
          </div>
        </div>
        <span className="version">v0.1</span>
      </header>
      {errorMessage && (
  <div className="error-banner" role="alert">
    <span>{errorMessage}</span>

    <button onClick={() => setErrorMessage("")}>
      Dismiss
    </button>
  </div>
)}

      {/* Dashboard */}
      <section className="dashboard">
        <h2>Your Dashboard</h2>

        <p className="subtitle">
          Stay prepared for your next performance.
        </p>

        <Dashboard
          totalSongs={totalSongs}
          readySongs={readySongs}
          needsPractice={needsPractice}
        />

        {/* Progress bar */}
        <div className="progress-card">
          <div className="progress-header">
            <span>Performance Readiness</span>
            <strong>{readinessPercentage}%</strong>
          </div>

          <div
            className="progress-track"
            role="progressbar"
            aria-label="Performance readiness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={readinessPercentage}
          >
            <div
              className="progress-fill"
              style={{ width: `${readinessPercentage}%` }}
            />
          </div>

          <p>
            {readySongs} of {totalSongs} songs ready for the stage
          </p>
        </div>
      </section>

      {/* Add song component */}
      <AddSongForm
        newTitle={newTitle}
        setNewTitle={setNewTitle}
        newArtist={newArtist}
        setNewArtist={setNewArtist}
        addSong={addSong}
      />

      {/* Repertoire */}
      <section className="panel">

        <h2>My Repertoire</h2>

        <SongFilters
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />

        <SongList
          filteredSongs={filteredSongs}
          totalSongs={totalSongs}
          editingId={editingId}
          editTitle={editTitle}
          setEditTitle={setEditTitle}
          editArtist={editArtist}
          setEditArtist={setEditArtist}
          saveEdit={saveEdit}
          setEditingId={setEditingId}
          toggleReady={toggleReady}
          startEditing={startEditing}
          deleteSong={deleteSong}
        />

      </section>

      <footer>
        StageReady · Musician Management Platform
      </footer>

    </main>
  )
}

export default App
