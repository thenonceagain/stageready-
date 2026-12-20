// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import SavedRecordings from './SavedRecordings'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const draft = { file: new File(['demo'], 'demo.wav'), title: 'Demo', artist: 'Tommy', songId: 7 }
const props = { active: true, draft, songNames: new Map([[7, 'Song']]) }
const response = json => ({ ok: true, json: async () => json })

it('saves a linked copy, offers a download and confirms removal', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce(response({ id: 5, title: 'Demo', artist: 'Tommy', song_id: 7, size: 40, kind: 'wav' }))
    .mockResolvedValueOnce(response({ message: 'Deleted' }))
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('confirm', vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true))
  render(<SavedRecordings {...props} />)
  fireEvent.click(await screen.findByText(/Save a copy/))
  expect((await screen.findByRole('link')).getAttribute('href')).toBe('/api/recordings/5')
  const upload = fetch.mock.calls[1][1]
  expect(upload.body.get('song_id')).toBe('7')
  expect(upload.body.get('audio').name).toBe('demo.wav')
  expect(upload.headers['X-StageReady-Request']).toBe('1')
  fireEvent.click(screen.getByText('Delete'))
  expect(fetch).toHaveBeenCalledTimes(2)
  fireEvent.click(screen.getByText('Delete'))
  await screen.findByText('No saved recordings yet.')
  expect(fetch.mock.calls[2][1].method).toBe('DELETE')
})

it('shows a retry option when storage is off', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')))
  render(<SavedRecordings {...props} />)
  expect((await screen.findByRole('alert')).textContent).toContain('STAGEREADY_LOCAL_MUSIC')
  expect(screen.queryByText(/Save a copy/)).toBeNull()
})
