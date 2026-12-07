const API_URL = "http://localhost:5001/api"

export async function getSongs() {
  const response = await fetch(`${API_URL}/songs`)

  if (!response.ok) {
    throw new Error("Failed to retrieve songs")
  }

  return response.json()
}
export async function createSong(title, artist) {
  const response = await fetch(`${API_URL}/songs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title: title,
      artist: artist
    })
  })

  if (!response.ok) {
    throw new Error("Failed to create song")
  }

  return response.json()
}

export async function updateSong(id, changes) {
  const response = await fetch(`${API_URL}/songs/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(changes)
  })

  if (!response.ok) {
    throw new Error("Failed to update song")
  }

  return response.json()
}

export async function removeSong(id) {
  const response = await fetch(`${API_URL}/songs/${id}`, {
    method: "DELETE"
  })

  if (!response.ok) {
    throw new Error("Failed to delete song")
  }

  return response.json()
}