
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
  cleanup,
  waitFor
} from '@testing-library/react'

import '@testing-library/jest-dom/vitest'

import { PerformanceLogForm } from './PerformanceHistory'

import { createPerformance } from '../api'


vi.mock('../api', () => ({
  getPerformances: vi.fn(),
  createPerformance: vi.fn(),
  removePerformance: vi.fn()
}))


afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})


describe("Performance Recording", () => {

  it("prefills the performance name and duration", () => {

    render(
      <PerformanceLogForm
        initial={{
          name: "Saturday Busking",
          durationSeconds: 3665
        }}
      />
    )

    expect(
      screen.getByLabelText("Performance Name")
    ).toHaveValue("Saturday Busking")

    expect(
      screen.getByLabelText("Duration - Minutes")
    ).toHaveValue(61)

    expect(
      screen.getByLabelText("Duration - Seconds")
    ).toHaveValue(5)

  })


  it("rejects an empty performance name", () => {

    render(<PerformanceLogForm />)

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save Performance"
      })
    )

    expect(
      screen.getByText("Enter a performance name.")
    ).toBeInTheDocument()

    expect(createPerformance).not.toHaveBeenCalled()

  })


  it("converts dollar earnings to integer cents", async () => {

    createPerformance.mockResolvedValue({
      id: 1,
      name: "Test Busking",
      earnings_cents: 4250
    })

    const onSaved = vi.fn()

    render(
      <PerformanceLogForm
        initial={{
          name: "Test Busking",
          durationSeconds: 3600
        }}
        onSaved={onSaved}
      />
    )

    fireEvent.change(
      screen.getByLabelText("Earnings ($)"),
      {
        target: {
          value: "42.50"
        }
      }
    )

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save Performance"
      })
    )

    await waitFor(() => {

      expect(createPerformance).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Test Busking",
          duration_seconds: 3600,
          earnings_cents: 4250
        })
      )

      expect(onSaved).toHaveBeenCalledTimes(1)

    })

  })

})
