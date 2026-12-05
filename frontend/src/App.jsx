import { useState, useEffect } from 'react'
import Dashboard from './components/Dashboard'
import AddSongForm from './components/AddSongForm'
import SongFilters from './components/SongFilters'
import SongList from './components/SongList'
import './App.css'

function App() {

  // Load saved songs
  const [songs, setSongs] = useState(() => {
    const savedSongs = localStorage.getItem("stageready-songs")

    if (savedSongs) {
      return JSON.parse(savedSongs)
    }

    return [
      { id: 1, title: "Psycho Killer", artist: "Talking Heads", ready: true },
      { id: 2, title: "Heaven", artist: "Talking Heads", ready: true },
      { id: 3, title: "Dreams", artist: "Fleetwood Mac", ready: false }
    ]
  })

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

  // Automatic saving
  useEffect(() => {
    localStorage.setItem("stageready-songs", JSON.stringify(songs))
  }, [songs])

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
  function addSong(event) {
    event.preventDefault()

    if (!newTitle.trim() || !newArtist.trim()) {
      alert("Please enter a song title and artist.")
      return
    }

    const newSong = {
      id: crypto.randomUUID(),
      title: newTitle.trim(),
      artist: newArtist.trim(),
      ready: false
    }

    setSongs(previousSongs => [...previousSongs, newSong])

    setNewTitle("")
    setNewArtist("")
  }

  // Toggle readiness
  function toggleReady(id) {
    setSongs(previousSongs =>
      previousSongs.map(song =>
        song.id === id
          ? { ...song, ready: !song.ready }
          : song
      )
    )
  }

  // Delete song
  function deleteSong(id) {
    setSongs(previousSongs =>
      previousSongs.filter(song => song.id !== id)
    )
  }

  // Start editing
  function startEditing(song) {
    setEditingId(song.id)
    setEditTitle(song.title)
    setEditArtist(song.artist)
  }

  // Save edits
  function saveEdit() {
    if (!editTitle.trim() || !editArtist.trim()) {
      alert("Please enter a song title and artist.")
      return
    }

    setSongs(previousSongs =>
      previousSongs.map(song =>
        song.id === editingId
          ? {
              ...song,
              title: editTitle.trim(),
              artist: editArtist.trim()
            }
          : song
      )
    )

    setEditingId(null)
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
