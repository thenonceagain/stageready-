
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
  } catch (error) {
    throw new Error(
      "Unable to connect to the server. Please try again."
    )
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

// Retrieve all songs
export function getSongs() {
  return request("/songs")
}

// Create a new song
export function createSong(title, artist) {
  return request("/songs", {
    method: "POST",
    body: JSON.stringify({ title, artist })
  })
}

// Update an existing song
export function updateSong(id, changes) {
  return request(`/songs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes)
  })
}

// Delete an existing song
export function removeSong(id) {
  return request(`/songs/${id}`, {
    method: "DELETE"
  })
}
