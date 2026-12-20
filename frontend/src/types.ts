
export interface Song {
  id: number
  title: string
  artist: string
  ready: boolean
  musical_key: string
  duration_seconds: number
  tuning: string
  capo: number
  chords: string
  notes: string
}

export type SongUpdate = Partial<Omit<Song, "id">>


export interface SetlistSong extends Song {
  position: number
}

export interface SetlistSummary {
  id: number
  name: string
  target_minutes: number
  created_at: string
  song_count: number
  total_duration: number
}

export interface Setlist extends SetlistSummary {
  songs: SetlistSong[]
}

export type SetlistUpdate = Partial<
  Pick<SetlistSummary, "name" | "target_minutes">
>


export interface PracticeSession {
  id: number
  song_id: number
  title: string
  artist: string
  duration_seconds: number
  notes: string
  practiced_at: string
}


export interface PerformanceInput {
  name: string
  location: string
  performed_on: string
  duration_seconds: number
  earnings_cents: number
  songs_performed: string
  notes: string
}

export interface PerformanceRecord extends PerformanceInput {
  id: number
  created_at: string
}


export interface MessageResponse {
  message: string
}


export type AppView =
  | "repertoire"
  | "setlists"
  | "practice"
  | "history"
  | "tuner"
  | "music"

export type StatusFilter =
  | "all"
  | "ready"
  | "practice"


export interface SongEditData {
  title: string
  artist: string
  musical_key: string
  minutes: string
  seconds: string
  tuning: string
  capo: string
  chords: string
  notes: string
}
