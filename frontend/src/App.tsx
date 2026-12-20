
import { useState, useEffect } from 'react'
import type { FormEvent } from 'react'

import type {
  Song,
  SongEditData,
  AppView,
  StatusFilter
} from './types'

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
import Tuner from './components/Tuner'

import './App.css'
import { lazy, Suspense } from 'react'

const MyMusic = import.meta.env.DEV ? lazy(() => import('./components/MyMusic')) : null


const EMPTY_EDIT: SongEditData = {
  title: "",
  artist: "",
  musical_key: "",
  minutes: "0",
  seconds: "0",
  tuning: "Standard",
  capo: "0",
  chords: "",
  notes: ""
}


const navigation: {
  view: AppView
  label: string
}[] = [
  { view: "repertoire", label: "My Repertoire" },
  { view: "setlists", label: "My Setlists" },
  { view: "practice", label: "My Practice" },
  { view: "history", label: "My History" },
  { view: "tuner", label: "My Tuner" }
]


if (MyMusic) navigation.push({ view: "music", label: "My Music" })

function formatDuration(seconds: number): string {

  const total = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(total / 60)
  const remaining = total % 60

  return `${minutes}:${String(remaining).padStart(2, "0")}`

}


function getErrorMessage(error: unknown): string {

  return error instanceof Error
    ? error.message
    : "An unexpected error occurred."

}


function App({ user, onLogout, loggingOut, onAccount }: {
  user: { id: number; username: string }
  onLogout: () => void
  loggingOut: boolean
  onAccount: () => void
}) {

  // Typed application state
  const [songs, setSongs] = useState<Song[]>([])

  const [activeView, setActiveView] =
    useState<AppView>("repertoire")

  const [errorMessage, setErrorMessage] = useState("")
  const [loading, setLoading] = useState(true)

  // Input state
  const [newTitle, setNewTitle] = useState("")
  const [newArtist, setNewArtist] = useState("")

  // Search and filtering
  const [searchQuery, setSearchQuery] = useState("")

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all")

  // Song editing
  const [editingId, setEditingId] =
    useState<number | null>(null)

  const [editData, setEditData] =
    useState<SongEditData>(EMPTY_EDIT)


  async function loadSongs() {

    setLoading(true)
    setErrorMessage("")

    try {
      const data = await getSongs()
      setSongs(data)

    } catch (error) {
      setErrorMessage(getErrorMessage(error))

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
    ? Math.round(readySongs / totalSongs * 100)
    : 0

  const totalDuration = songs.reduce(
    (total, song) =>
      total + song.duration_seconds,
    0
  )

  const readyDuration = songs
    .filter(song => song.ready)
    .reduce(
      (total, song) =>
        total + song.duration_seconds,
      0
    )


  // Search and filter
  const filteredSongs = songs.filter(song => {

    const query = searchQuery.toLowerCase().trim()

    const matchesSearch =
      song.title.toLowerCase().includes(query) ||
      song.artist.toLowerCase().includes(query) ||
      song.musical_key.toLowerCase().includes(query)

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "ready" && song.ready) ||
      (statusFilter === "practice" && !song.ready)

    return matchesSearch && matchesStatus

  })


  // Create song
  async function addSong(
    event: FormEvent<HTMLFormElement>
  ) {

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

      setSongs(previous => [...previous, newSong])

      setNewTitle("")
      setNewArtist("")

    } catch (error) {

      setErrorMessage(getErrorMessage(error))

    }

  }


  // Toggle readiness
  async function toggleReady(id: number) {

    setErrorMessage("")

    const song = songs.find(song => song.id === id)

    if (!song) return

    try {

      const updated = await updateSong(id, {
        ready: !song.ready
      })

      setSongs(previous =>
        previous.map(song =>
          song.id === id ? updated : song
        )
      )

    } catch (error) {

      setErrorMessage(getErrorMessage(error))

    }

  }


  // Delete song
  async function deleteSong(id: number) {

    setErrorMessage("")

    try {

      await removeSong(id)

      setSongs(previous =>
        previous.filter(song => song.id !== id)
      )

      if (editingId === id) {
        cancelEditing()
      }

    } catch (error) {

      setErrorMessage(getErrorMessage(error))

    }

  }


  // Begin editing
  function startEditing(song: Song) {

    setErrorMessage("")
    setEditingId(song.id)

    const duration = song.duration_seconds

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


  // Only allow valid editing field names
  function updateEditField(
    field: keyof SongEditData,
    value: string
  ) {

    setEditData(previous => ({
      ...previous,
      [field]: value
    }))

  }


  function cancelEditing() {
    setEditingId(null)
    setEditData(EMPTY_EDIT)
  }


  // Save edited song
  async function saveEdit() {

    setErrorMessage("")

    if (editingId === null) return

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

      const updated = await updateSong(editingId, {
        title: editData.title.trim(),
        artist: editData.artist.trim(),
        musical_key: editData.musical_key.trim(),
        duration_seconds: minutes * 60 + seconds,
        tuning: editData.tuning.trim(),
        capo,
        chords: editData.chords.trim(),
        notes: editData.notes.trim()
      })

      setSongs(previous =>
        previous.map(song =>
          song.id === editingId ? updated : song
        )
      )

      cancelEditing()

    } catch (error) {

      setErrorMessage(getErrorMessage(error))

    }

  }


  return (
    <main className="app-container">

      <header className="app-header">

        <div className="brand">

          <div className="brand-icon">♫</div>

          <div>
            <h1>StageReady</h1>
            <p>Practice. Prepare. Perform.</p>
          </div>

        </div>

        <div className="account-toolbar">
          <span className="version">v1.0.1 · {user.username}</span>
          <button onClick={onAccount} disabled={loggingOut}>Account</button>
          <button onClick={onLogout} disabled={loggingOut}>
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>

      </header>


      {/* Navigation */}
      <nav className="app-navigation">

        {navigation.map(item => (

          <button
            key={item.view}
            className={
              activeView === item.view
                ? "nav-active"
                : ""
            }
            onClick={() => setActiveView(item.view)}
          >
            {item.label}
          </button>

        ))}

      </nav>


      {/* Error message */}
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


      {/* Keep local takes while switching between practice and music. */}
      {MyMusic && <Suspense fallback={activeView === "music" ? <p>Loading My Music…</p> : null}>
        <MyMusic songs={songs} active={activeView === "music"} />
      </Suspense>}

      {/* Main application views */}
      {activeView === "music" ? null : activeView === "tuner" ? (
        <Tuner />
      ) : loading ? (

        <div className="loading-state" role="status">
          Loading your repertoire...
        </div>

      ) : activeView === "setlists" ? (

        <SetlistBuilder songs={songs} />

      ) : activeView === "practice" ? (

        <PracticeTracker songs={songs} userId={user.id} />

      ) : activeView === "history" ? (

        <PerformanceHistory />

      ) : (

        <>

          {/* Repertoire dashboard */}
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


          <AddSongForm
            newTitle={newTitle}
            setNewTitle={setNewTitle}
            newArtist={newArtist}
            setNewArtist={setNewArtist}
            addSong={addSong}
          />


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
