/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { buildMagpieURL } from '../../../lib/magpie'
import { MagpieDialog } from '../magpie-dialog'

let queryClient: QueryClient

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
})

afterEach(() => {
  queryClient.clear()
})

describe('buildMagpieURL', () => {
  it('constructs magpie://import with all models omitted by default', () => {
    const url = buildMagpieURL({
      name: 'ApiProxyFarm',
      serverAddress: 'https://apifarm.mouow.asia/',
      apiKey: 'sk-test-key-123',
    })

    const parsed = new URL(url)
    expect(parsed.protocol).toBe('magpie:')
    expect(parsed.hostname).toBe('import')
    expect(parsed.searchParams.get('name')).toBe('ApiProxyFarm')
    expect(parsed.searchParams.get('chat')).toBe('https://apifarm.mouow.asia/v1')
    expect(parsed.searchParams.get('responses')).toBe('https://apifarm.mouow.asia/v1')
    expect(parsed.searchParams.get('anthropic')).toBe('https://apifarm.mouow.asia')
    expect(parsed.searchParams.get('key')).toBe('sk-test-key-123')
    expect(parsed.searchParams.has('models')).toBe(false)
  })

  it('prepends sk- if key lacks it and includes models parameter when provided', () => {
    const url = buildMagpieURL({
      name: 'CustomRelay',
      serverAddress: 'http://localhost:18700',
      apiKey: 'rawkey456',
      models: ['claude-opus-4-6', 'gemini-3.8-flash'],
    })

    const parsed = new URL(url)
    expect(parsed.searchParams.get('name')).toBe('CustomRelay')
    expect(parsed.searchParams.get('key')).toBe('sk-rawkey456')
    expect(parsed.searchParams.get('chat')).toBe('http://localhost:18700/v1')
    expect(parsed.searchParams.get('anthropic')).toBe('http://localhost:18700')
    expect(parsed.searchParams.get('models')).toBe('claude-opus-4-6,gemini-3.8-flash')
  })
})

function renderDialog(models = ['gpt-5.4', 'claude-sonnet-4-6']) {
  queryClient.setQueryData(['user-models-magpie'], {
    success: true,
    data: models,
  })
  const onOpenChange = vi.fn()
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MagpieDialog
        open
        onOpenChange={onOpenChange}
        tokenKey='test-token-key'
        defaultName='MyKeyName'
      />
    </QueryClientProvider>
  )
  return { ...result, onOpenChange }
}

describe('MagpieDialog UI', () => {
  it('renders default name and opens Magpie URL via window.open', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const { onOpenChange } = renderDialog()
    const user = userEvent.setup()

    const nameInput = screen.getByRole('textbox', { name: 'Provider Name' })
    expect(nameInput).toHaveValue('MyKeyName')

    const openBtn = screen.getByRole('button', { name: 'Open Magpie' })
    await user.click(openBtn)

    expect(openSpy).toHaveBeenCalledTimes(1)
    const calledUrl = openSpy.mock.calls[0][0] as string
    expect(calledUrl).toContain('magpie://import?')
    expect(calledUrl).toContain('name=MyKeyName')
    expect(calledUrl).toContain('key=sk-test-token-key')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    openSpy.mockRestore()
  })

  it('allows switching to specific models and selecting a model', async () => {
    renderDialog()
    const user = userEvent.setup()

    const specificRadio = screen.getByRole('radio', { name: 'Custom model' })
    await user.click(specificRadio)

    const modelInput = screen.getByRole('combobox', { name: 'Select Model' })
    await user.click(modelInput)

    const option = await screen.findByRole('option', { name: 'gpt-5.4' })
    await user.click(option)

    await waitFor(() => expect(modelInput).toHaveValue('gpt-5.4'))
  })
})
