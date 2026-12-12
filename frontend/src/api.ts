
import type {
  Song,
  SongUpdate,
  Setlist,
  SetlistSummary,
  SetlistUpdate,
  PracticeSession,
  PerformanceInput,
  PerformanceRecord,
  MessageResponse
} from './types'


const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5001/api"


// Generic API request
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {

  let response: Response

  const headers = new Headers(options.headers)

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  try {

    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers
    })

  } catch {

    throw new Error("Unable to connect to the server.")

  }

  const data: unknown = await response
    .json()
    .catch(() => null)

  if (!response.ok) {

    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Request failed (${response.status})`

    throw new Error(message)

  }

  if (data === null) {
    throw new Error(
      "The server returned an invalid response."
    )
  }

  return data as T

}


// SONG OPERATIONS

export function getSongs(): Promise<Song[]> {
  return request<Song[]>("/songs")
}


export function createSong(
  title: string,
  artist: string
): Promise<Song> {

  return request<Song>("/songs", {
    method: "POST",
    body: JSON.stringify({ title, artist })
  })

}


export function updateSong(
  id: number,
  changes: SongUpdate
): Promise<Song> {

  return request<Song>(`/songs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  })

}


export function removeSong(
  id: number
): Promise<MessageResponse> {

  return request<MessageResponse>(`/songs/${id}`, {
    method: "DELETE"
  })

}


// SETLIST OPERATIONS

export function getSetlists(): Promise<SetlistSummary[]> {

  return request<SetlistSummary[]>("/setlists")

}


export function getSetlist(
  id: number
): Promise<Setlist> {

  return request<Setlist>(`/setlists/${id}`)

}


export function createSetlist(
  name: string,
  targetMinutes: number
): Promise<Setlist> {

  return request<Setlist>("/setlists", {
    method: "POST",
    body: JSON.stringify({
      name,
      target_minutes: targetMinutes
    })
  })

}


export function updateSetlist(
  id: number,
  changes: SetlistUpdate
): Promise<Setlist> {

  return request<Setlist>(`/setlists/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  })

}


export function saveSetlistSongs(
  id: number,
  songIds: number[]
): Promise<Setlist> {

  return request<Setlist>(`/setlists/${id}/songs`, {
    method: "PUT",
    body: JSON.stringify({
      song_ids: songIds
    })
  })

}


export function removeSetlist(
  id: number
): Promise<MessageResponse> {

  return request<MessageResponse>(`/setlists/${id}`, {
    method: "DELETE"
  })

}


// PRACTICE OPERATIONS

export function getPracticeSessions():
  Promise<PracticeSession[]> {

  return request<PracticeSession[]>("/practice")

}


export function createPracticeSession(
  songId: number,
  durationSeconds: number,
  notes: string
): Promise<PracticeSession> {

  return request<PracticeSession>("/practice", {
    method: "POST",
    body: JSON.stringify({
      song_id: songId,
      duration_seconds: durationSeconds,
      notes
    })
  })

}


export function removePracticeSession(
  id: number
): Promise<MessageResponse> {

  return request<MessageResponse>(`/practice/${id}`, {
    method: "DELETE"
  })

}


// PERFORMANCE HISTORY OPERATIONS

export function getPerformances():
  Promise<PerformanceRecord[]> {

  return request<PerformanceRecord[]>("/performances")

}


export function createPerformance(
  data: PerformanceInput
): Promise<PerformanceRecord> {

  return request<PerformanceRecord>("/performances", {
    method: "POST",
    body: JSON.stringify(data)
  })

}


export function removePerformance(
  id: number
): Promise<MessageResponse> {

  return request<MessageResponse>(
    `/performances/${id}`,
    { method: "DELETE" }
  )

}



