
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
  "/api"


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

  if (!["GET", "HEAD", "OPTIONS"].includes((options.method || "GET").toUpperCase())) {
    headers.set("X-StageReady-Request", "1")
  }

  try {

    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "same-origin",
      headers
    })

  } catch {

    throw new Error("Unable to connect to the server.")

  }

  const data: unknown = await response
    .json()
    .catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && !endpoint.startsWith("/auth/")) {
      window.dispatchEvent(new Event("stageready-session-expired"))
    }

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


// AUTHENTICATION
export interface AuthUser { id: number; username: string }
interface SessionResponse { user: AuthUser | null }
export function getSession() {
  return request<SessionResponse>("/auth/session")
}
export function getChallengeConfig() {
  return request<{site_key: string | null}>("/auth/challenge-config")
}
export function authenticate(mode: "login" | "register", username: string, password: string, turnstile_token?: string | null, launch_acknowledged = false) {
  return request<SessionResponse>(`/auth/${mode}`, {
    method: "POST", body: JSON.stringify({ username, password, turnstile_token, launch_acknowledged })
  })
}
export function logout() {
  return request<MessageResponse>("/auth/logout", { method: "POST" })
}

// ACCOUNT RECOVERY
export function getRecoveryEmail() {
  return request<{email: string | null}>("/auth/recovery-email")
}
export function requestRecoveryEmail(email: string, password: string, turnstile_token?: string | null) {
  return request<MessageResponse>("/auth/recovery-email/request", {method: "POST", body: JSON.stringify({email, password, turnstile_token})})
}
export function confirmRecoveryEmail(code: string) {
  return request<{email: string}>("/auth/recovery-email/confirm", {method: "POST", body: JSON.stringify({code})})
}
export function forgotPassword(username: string, turnstile_token?: string | null) {
  return request<MessageResponse>("/auth/forgot-password", {method: "POST", body: JSON.stringify({username, turnstile_token})})
}
export function resetPassword(username: string, code: string, password: string, turnstile_token?: string | null) {
  return request<MessageResponse>("/auth/reset-password", {method: "POST", body: JSON.stringify({username, code, password, turnstile_token})})
}

// ACCOUNT SETTINGS
export function exportAccount() {
  return request<Record<string, unknown>>("/auth/export")
}
export function changePassword(currentPassword: string, newPassword: string) {
  return request<SessionResponse>("/auth/change-password", {
    method: "POST", body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
  })
}
export function deleteAccount(username: string, password: string) {
  return request<MessageResponse>("/auth/delete-account", {
    method: "POST", body: JSON.stringify({ confirm_username: username, password })
  })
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



