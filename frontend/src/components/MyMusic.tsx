import { useEffect, useState } from 'react'
import type { Song } from '../types'
import './MyMusic.css'
import SavedRecordings from './SavedRecordings'

type Take = { id: number; file: File; title: string; songId: number | null }

function Player({ file }: { file: File }) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <>
    {src && <audio controls preload="metadata" src={src} aria-label={file.name}
      onError={() => setFailed(true)} />}
    {failed && <p role="alert">This file could not play. Try another MP3 or WAV recording.</p>}
  </>
}

export default function MyMusic({ songs, active }: { songs: Song[]; active: boolean }) {
  const [takes, setTakes] = useState<Take[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [artist, setArtist] = useState('Then Once Again')
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState('')
  const current = takes.find(t => t.id === selected)
  if (!active) return null

  function add(file: File) {
    if (!/\.(mp3|wav)$/i.test(file.name) || file.size === 0) {
      setError('Choose a nonempty MP3 or WAV file.')
      return
    }
    const id = (takes[0]?.id ?? 0) + 1
    setTakes([{ id, file, title: file.name.replace(/\.[^.]+$/, ''), songId: null }, ...takes])
    setSelected(id)
    setError('')
  }

  function edit(changes: Partial<Pick<Take, 'title' | 'songId'>>) {
    setTakes(takes.map(t => t.id === selected ? { ...t, ...changes } : t))
  }

  return <section className="music-studio">
    <h2>My Music</h2>
    <p className="subtitle">Drafts disappear on refresh or sign-out. Save a copy to your local StageReady account to keep it. MP3 or WAV up to 50 MiB. Keep your originals.</p>
    {preview && current ? <article className="panel music-preview">
      <p>Single preview · Only you can see this</p>
      <h2>{current.title}</h2>
      <strong>{artist}</strong>
      <Player key={current.id} file={current.file} />
      <button onClick={() => setPreview(false)}>Back to drafts</button>
    </article> : <div className="music-columns">
      <div className="panel">
        <label>Add a recording
          <input type="file" accept=".mp3,.wav" onChange={event => {
            const file = event.target.files?.[0]
            if (file) add(file)
            event.target.value = ''
          }} />
        </label>
        {error && <p role="alert">{error}</p>}
        {takes.map(t => <button key={t.id} aria-pressed={selected === t.id}
          onClick={() => setSelected(t.id)}>{t.title || 'Untitled'}<small>{t.file.name}</small></button>)}
      </div>
      {current ? <div className="panel">
        <label>Artist name<input value={artist} onChange={e => setArtist(e.target.value)} /></label>
        <label>Track title<input value={current.title} onChange={e => edit({ title: e.target.value })} /></label>
        <label>Link to repertoire
          <select value={songs.some(s => s.id === current.songId) ? current.songId! : ''}
            onChange={e => edit({ songId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Unlinked</option>
            {songs.map(s => <option key={s.id} value={s.id}>{s.title} — {s.artist}</option>)}
          </select>
        </label>
        <Player key={current.id} file={current.file} />
        <button className="btn-primary" disabled={!artist.trim() || !current.title.trim()}
          onClick={() => setPreview(true)}>Preview single</button>
        <button className="btn-danger" onClick={() => {
          const remaining = takes.filter(t => t.id !== current.id)
          setTakes(remaining)
          setSelected(remaining[0]?.id ?? null)
        }}>Remove from session</button>
      </div> : <p>Choose an MP3 or WAV to hear it and preview your single.</p>}
    </div>}
    {!preview && <SavedRecordings active={active} songNames={new Map(songs.map(s => [s.id, s.title]))}
      draft={current ? { ...current, artist } : undefined} />}
  </section>
}
