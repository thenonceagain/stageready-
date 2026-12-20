// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MyMusic from './MyMusic'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
vi.mock('./SavedRecordings', () => ({ default: () => null }))
const songs = [{ id: 7, title: 'Singing for Silver', artist: 'Then Once Again' }]
function choose(name) {
  fireEvent.change(screen.getByLabelText('Add a recording'), {
    target: { files: [new File(['sample'], name)] }
  })
}
it('previews a local take, retains edits across tabs and releases playback URLs', () => {
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:local', revokeObjectURL })
  const view = render(<MyMusic active songs={songs} />)
  choose('demo.wav')
  fireEvent.change(screen.getByLabelText('Track title'), { target: { value: songs[0].title } })
  fireEvent.change(screen.getByLabelText('Link to repertoire'), { target: { value: '7' } })
  view.rerender(<MyMusic active={false} songs={songs} />)
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:local')
  view.rerender(<MyMusic active songs={songs} />)
  expect(screen.getByRole('combobox').value).toBe('7')
  fireEvent.click(screen.getByText('Preview single'))
  expect(screen.getByRole('heading', { name: songs[0].title })).toBeTruthy()
  expect(screen.getByText('Then Once Again')).toBeTruthy()
  fireEvent.click(screen.getByText('Back to drafts'))
  fireEvent.click(screen.getByText('Remove from session'))
  expect(screen.queryByLabelText('Track title')).toBeNull()
})
it('rejects unsupported file extensions', () => {
  render(<MyMusic active songs={[]} />)
  choose('demo.txt')
  expect(screen.getByRole('alert').textContent).toContain('MP3 or WAV')
})
