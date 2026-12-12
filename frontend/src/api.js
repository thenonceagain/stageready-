
const API_URL = "http://localhost:5001/api"

async function request(endpoint, options = {}) {
  let response

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      }
    })
  } catch {
    throw new Error("Unable to connect to the server.")
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed (${response.status})`
    )
  }

  if (data === null) {
    throw new Error("The server returned an invalid response.")
  }

  return data
}


// SONG OPERATIONS

export function getSongs() {
  return request("/songs")
}

export function createSong(title, artist) {
  return request("/songs", {
    method: "POST",
    body: JSON.stringify({ title, artist })
  })
}

export function updateSong(id, changes) {
  return request(`/songs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  })
}

export function removeSong(id) {
  return request(`/songs/${id}`, {
    method: "DELETE"
  })
}


// SETLIST OPERATIONS

export function getSetlists() {
  return request("/setlists")
}

export function getSetlist(id) {
  return request(`/setlists/${id}`)
}

export function createSetlist(name, targetMinutes) {
  return request("/setlists", {
    method: "POST",
    body: JSON.stringify({
      name,
      target_minutes: targetMinutes
    })
  })
}

export function updateSetlist(id, changes) {
  return request(`/setlists/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  })
}

export function saveSetlistSongs(id, songIds) {
  return request(`/setlists/${id}/songs`, {
    method: "PUT",
    body: JSON.stringify({
      song_ids: songIds
    })
  })
}

export function removeSetlist(id) {
  return request(`/setlists/${id}`, {
    method: "DELETE"
  })
}


// PRACTICE OPERATIONS

export function getPracticeSessions() {
  return request("/practice")
}

export function createPracticeSession(
  songId,
  durationSeconds,
  notes
) {
  return request("/practice", {
    method: "POST",
    body: JSON.stringify({
      song_id: songId,
      duration_seconds: durationSeconds,
      notes
    })
  })
}

export function removePracticeSession(id) {
  return request(`/practice/${id}`, {
    method: "DELETE"
  })
}


// PERFORMANCE HISTORY OPERATIONS

export function getPerformances() {
  return request("/performances")
}


export function createPerformance(data) {
  return request("/performances", {
    method: "POST",
    body: JSON.stringify(data)
  })
}


export function removePerformance(id) {
  return request(`/performances/${id}`, {
    method: "DELETE"
  })
}


