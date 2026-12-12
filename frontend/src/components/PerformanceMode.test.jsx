
// @vitest-environment jsdom

import {
  describe,
  it,
  expect,
  vi,
  afterEach
} from 'vitest'

import {
  render,
  screen,
  fireEvent,
  cleanup
} from '@testing-library/react'

import '@testing-library/jest-dom/vitest'

import PerformanceMode from './PerformanceMode'


afterEach(() => {
  cleanup()
})


const testSetlist = {
  id: 1,
  name: "Test Busking Set",
  target_minutes: 30,

  songs: [
    {
      id: 1,
      title: "Psycho Killer",
      artist: "Talking Heads",
      musical_key: "Am",
      tuning: "Standard",
      capo: 0,
      duration_seconds: 250,
      chords: "Am G F",
      notes: "Practice the bridge"
    },
    {
      id: 2,
      title: "Heaven",
      artist: "Talking Heads",
      musical_key: "A",
      tuning: "Standard",
      capo: 0,
      duration_seconds: 240,
      chords: "A D E",
      notes: ""
    }
  ]
}


describe("Performance Mode", () => {

  it("displays the first song", () => {

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={vi.fn()}
      />
    )

    expect(
      screen.getByRole("heading", {
        name: "Psycho Killer"
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Song 1 of 2")
    ).toBeInTheDocument()

  })


  it("displays the song chords and notes", () => {

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={vi.fn()}
      />
    )

    expect(
      screen.getByText("Am G F")
    ).toBeInTheDocument()

    expect(
      screen.getByText("Practice the bridge")
    ).toBeInTheDocument()

  })


  it("navigates to the next song", () => {

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={vi.fn()}
      />
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /next song/i
      })
    )

    expect(
      screen.getByRole("heading", {
        name: "Heaven"
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Song 2 of 2")
    ).toBeInTheDocument()

  })


  it("navigates back to the previous song", () => {

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={vi.fn()}
      />
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /next song/i
      })
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /previous song/i
      })
    )

    expect(
      screen.getByRole("heading", {
        name: "Psycho Killer"
      })
    ).toBeInTheDocument()

  })


  it("starts and pauses the performance timer", () => {

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={vi.fn()}
      />
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: /start performance/i
      })
    )

    expect(
      screen.getByRole("button", {
        name: /pause timer/i
      })
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", {
        name: /pause timer/i
      })
    )

    expect(
      screen.getByText(/timer stopped/i)
    ).toBeInTheDocument()

  })


  it("handles an empty setlist safely", () => {

    render(
      <PerformanceMode
        setlist={{
          name: "Empty Setlist",
          target_minutes: 30,
          songs: []
        }}
        onExit={vi.fn()}
      />
    )

    expect(
      screen.getByText("No Songs Available")
    ).toBeInTheDocument()

  })


  it("calls the exit function", () => {

    const onExit = vi.fn()

    render(
      <PerformanceMode
        setlist={testSetlist}
        onExit={onExit}
      />
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: "Exit",
        exact: true
      })
    )

    expect(onExit).toHaveBeenCalledTimes(1)

  })

})
