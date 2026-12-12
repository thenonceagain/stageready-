
import { useState, useEffect } from 'react'

import {
  getSongs,
  createSong,
  updateSong,
  removeSong
} from './api'

import Dashboard from './components/Dashboard'
import AddSongForm from './components/AddSongForm'
import SongFilters from './components/SongFilters'
import SetlistBuilder from './components/SetlistBuilder'
import SongList from './components/SongList'
import PracticeTracker from './components/PracticeTracker'
import PerformanceHistory from './components/PerformanceHistory'
import './App.css'


// Format seconds as minutes and seconds
function formatDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(total / 60)
  const remaining = total % 60

  return `${minutes}:${String(remaining).padStart(2, "0")}`
}


function App() {

  // Application state
  const [songs, setSongs] = useState([])
  const [activeView, setActiveView] = useState("repertoire")
  const [errorMessage, setErrorMessage] = useState("")
  const [loading, setLoading] = useState(true)

  // Input state
  const [newTitle, setNewTitle] = useState("")
  const [newArtist, setNewArtist] = useState("")

  // Search and filtering
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  // Editing state
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState({})


  // Load songs
  async function loadSongs() {
    setLoading(true)
    setErrorMessage("")

    try {
      const data = await getSongs()
      setSongs(data)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSongs()
  }, [])


  // Statistics
  const totalSongs = songs.length

  const readySongs = songs.filter(
    song => song.ready
  ).length

  const needsPractice = totalSongs - readySongs

  const readinessPercentage = totalSongs > 0
    ? Math.round((readySongs / totalSongs) * 100)
    : 0

  const totalDuration = songs.reduce(
    (total, song) =>
      total + (Number(song.duration_seconds) || 0),
    0
  )

  const readyDuration = songs
    .filter(song => song.ready)
    .reduce(
      (total, song) =>
        total + (Number(song.duration_seconds) || 0),
      0
    )


  // Search and filter
  const filteredSongs = songs.filter(song => {
    const query = searchQuery.toLowerCase().trim()

    const matchesSearch =
      song.title.toLowerCase().includes(query) ||
      song.artist.toLowerCase().includes(query) ||
      (song.musical_key || "").toLowerCase().includes(query)

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "ready" && song.ready) ||
      (statusFilter === "practice" && !song.ready)

    return matchesSearch && matchesStatus
  })


  // Add a song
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

      setSongs(previousSongs => [
        ...previousSongs,
        newSong
      ])

      setNewTitle("")
      setNewArtist("")

    } catch (error) {
      setErrorMessage(error.message)
    }
  }


  // Toggle readiness
  async function toggleReady(id) {
    setErrorMessage("")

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
      setErrorMessage(error.message)
    }
  }


  // Delete a song
  async function deleteSong(id) {
    setErrorMessage("")

    try {
      await removeSong(id)

      setSongs(previousSongs =>
        previousSongs.filter(song => song.id !== id)
      )

      if (editingId === id) {
        setEditingId(null)
      }

    } catch (error) {
      setErrorMessage(error.message)
    }
  }


  // Start editing a song
  function startEditing(song) {
    setErrorMessage("")
    setEditingId(song.id)

    const duration = Number(song.duration_seconds) || 0

    setEditData({
      title: song.title,
      artist: song.artist,
      musical_key: song.musical_key || "",
      minutes: String(Math.floor(duration / 60)),
      seconds: String(duration % 60),
      tuning: song.tuning || "Standard",
      capo: String(song.capo ?? 0),
      chords: song.chords || "",
      notes: song.notes || ""
    })
  }


  // Update an individual editing field
  function updateEditField(field, value) {
    setEditData(previousData => ({
      ...previousData,
      [field]: value
    }))
  }


  // Cancel editing
  function cancelEditing() {
    setEditingId(null)
    setEditData({})
  }


  // Save all edited song details
  async function saveEdit() {
    setErrorMessage("")

    if (!editData.title.trim() || !editData.artist.trim()) {
      setErrorMessage("Please enter a song title and artist.")
      return
    }

    const minutes = Number(editData.minutes)
    const seconds = Number(editData.seconds)
    const capo = Number(editData.capo)

    if (
      !Number.isInteger(minutes) ||
      minutes < 0 ||
      !Number.isInteger(seconds) ||
      seconds < 0 ||
      seconds > 59 ||
      minutes * 60 + seconds > 86400
    ) {
      setErrorMessage("Please enter a valid song duration.")
      return
    }

    if (
      !Number.isInteger(capo) ||
      capo < 0 ||
      capo > 24
    ) {
      setErrorMessage("Capo must be between 0 and 24.")
      return
    }

    try {
      const updatedSong = await updateSong(editingId, {
        title: editData.title.trim(),
        artist: editData.artist.trim(),
        musical_key: editData.musical_key.trim(),
        duration_seconds: minutes * 60 + seconds,
        tuning: editData.tuning.trim(),
        capo: capo,
        chords: editData.chords.trim(),
        notes: editData.notes.trim()
      })

      setSongs(previousSongs =>
        previousSongs.map(song =>
          song.id === editingId ? updatedSong : song
        )
      )

      cancelEditing()

    } catch (error) {
      setErrorMessage(error.message)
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

        <span className="version">v0.6</span>
      </header>

      <nav className="app-navigation">

  <button
    className={
      activeView === "repertoire"
        ? "nav-active"
        : ""
    }
    onClick={() => setActiveView("repertoire")}
  >
    My Repertoire
  </button>

  <button
    className={
      activeView === "setlists"
        ? "nav-active"
        : ""
    }
    onClick={() => setActiveView("setlists")}
  >
    My Setlists
  </button>

  <button
  className={
    activeView === "practice"
      ? "nav-active"
      : ""
  }
  onClick={() => setActiveView("practice")}
>
  My Practice
</button>

<button
  className={
    activeView === "history"
      ? "nav-active"
      : ""
  }
  onClick={() => setActiveView("history")}
>
  My History
</button>

</nav>


      {/* Error banner */}
      {errorMessage && (
        <div className="error-banner" role="alert">
          <span>{errorMessage}</span>

          <div className="error-actions">
            <button
              onClick={loadSongs}
              disabled={loading}
            >
              Reload Songs
            </button>

            <button onClick={() => setErrorMessage("")}>
              Dismiss
            </button>
          </div>
        </div>
      )}


      {/* Loading state */}
      {loading ? (
  <div className="loading-state" role="status">
    Loading your repertoire...
  </div>
) : activeView === "setlists" ? (
  <SetlistBuilder songs={songs} />
) : activeView === "practice" ? (
  <PracticeTracker songs={songs} />
) : activeView === "history" ? (
  <PerformanceHistory />
) : (
  <>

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

            <div className="progress-card">
              <div className="progress-header">
                <span>Performance Readiness</span>

                <strong>
                  {readinessPercentage}%
                </strong>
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
                  style={{
                    width: `${readinessPercentage}%`
                  }}
                />
              </div>

              <p>
                {readySongs} of {totalSongs} songs ready
                for the stage
              </p>
            </div>


            {/* Duration statistics */}
            <div className="duration-grid">
              <div className="duration-card">
                <span>Total Repertoire Time</span>

                <strong>
                  {formatDuration(totalDuration)}
                </strong>
              </div>

              <div className="duration-card">
                <span>Performance-Ready Time</span>

                <strong>
                  {formatDuration(readyDuration)}
                </strong>
              </div>
            </div>

            <p className="duration-hint">
              Totals include songs with entered durations.
            </p>
          </section>


          {/* Add song */}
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
              editData={editData}
              updateEditField={updateEditField}
              saveEdit={saveEdit}
              cancelEditing={cancelEditing}
              toggleReady={toggleReady}
              startEditing={startEditing}
              deleteSong={deleteSong}
            />
          </section>

        </>
      )}

      <footer>
        StageReady · Musician Management Platform
      </footer>

    </main>
  )
}

export default App
