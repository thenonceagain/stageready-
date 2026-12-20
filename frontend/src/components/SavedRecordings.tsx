import { useEffect, useState } from 'react'

type Recording = {
  id: number; title: string; artist: string; song_id: number | null
  kind: 'mp3' | 'wav'; size: number; created_at: string
}
type Draft = { file: File; title: string; artist: string; songId: number | null }
const endpoint = '/api/recordings'

async function localRequest<T>(path = '', options: RequestInit = {}): Promise<T> {
  const response = await fetch(endpoint + path, {
    ...options, headers: { 'X-StageReady-Request': '1' }, credentials: 'same-origin'
  })
  if (response.status === 401) window.dispatchEvent(new Event('stageready-session-expired'))
  if (response.status === 413) throw new Error('Maximum recording size is 50 MiB.')
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || 'Local recording storage is unavailable.')
  return data
}

export default function SavedRecordings({ draft, active, songNames }: {
  draft?: Draft; active: boolean; songNames: Map<number, string>
}) {
  const [rows, setRows] = useState<Recording[]>([])
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [playing, setPlaying] = useState<number | null>(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let cancelled = false
    localRequest<Recording[]>().then(items => {
      if (!cancelled) { setRows(items); setLoaded(true); setError('') }
    }).catch(() => {
      if (!cancelled) setError('Saving is off. Start local Flask with STAGEREADY_LOCAL_MUSIC=1 and SQLite.')
    })
    return () => { cancelled = true }
  }, [retry])

  async function run(task: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try { await task() }
    catch (err) { setError(err instanceof Error ? err.message : 'Please try again.') }
    finally { setBusy(false) }
  }

  function save(item: Draft) {
    void run(async () => {
      if (item.file.size > 50 * 1024 * 1024) throw new Error('Maximum recording size is 50 MiB.')
      const body = new FormData()
      body.append('audio', item.file)
      body.append('title', item.title)
      body.append('artist', item.artist)
      if (item.songId !== null) body.append('song_id', String(item.songId))
      const saved = await localRequest<Recording>('', { method: 'POST', body })
      setRows(old => [saved, ...old])
      setMessage('Saved “' + saved.title + '” to your local library.')
    })
  }

  function remove(item: Recording) {
    if (!window.confirm('Delete “' + item.title + '” from your local library?')) return
    void run(async () => {
      await localRequest('/' + item.id, { method: 'DELETE' })
      setRows(old => old.filter(row => row.id !== item.id))
      setMessage('Deleted “' + item.title + '”.')
    })
  }

  return <section className="panel saved-recordings">
    <h3>Saved recordings</h3>
    {draft && loaded && <button className="btn-primary"
      disabled={busy || !draft.title.trim() || !draft.artist.trim()}
      onClick={() => save(draft)}>Save a copy of “{draft.title}”</button>}
    {error && <p role="alert">{error}</p>}
    {!loaded && error && <button onClick={() => setRetry(n => n + 1)}>Retry</button>}
    {message && <p role="status">{message}</p>}
    {loaded && !rows.length && <p>No saved recordings yet.</p>}
    {rows.map(item => <article key={item.id}>
      <strong>{item.title}</strong>
      <small>{item.artist} · {item.kind.toUpperCase()} · {(item.size / 1048576).toFixed(1)} MiB
        {item.song_id && songNames.has(item.song_id) ? ' · ' + songNames.get(item.song_id) : ''}</small>
      <div className="saved-actions">
        <button onClick={() => setPlaying(playing === item.id ? null : item.id)}>
          {playing === item.id ? 'Close player' : 'Play recording'}</button>
        <a href={endpoint + '/' + item.id} download={'recording-' + item.id + '.' + item.kind}>Download</a>
        <button className="btn-danger" disabled={busy} onClick={() => remove(item)}>Delete</button>
      </div>
      {active && playing === item.id && <audio controls autoPlay src={endpoint + '/' + item.id}
        onError={() => setError('Playback failed. Check your session or try downloading the recording.')} />}
    </article>)}
  </section>
}
