import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { renderApp } from './test/render-app'

describe('home page', () => {
  test('explains the service', () => {
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: /запись на звонок/i })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Как это работает' })).toBeInTheDocument()
  })

  test('leads the guest to the booking page', async () => {
    renderApp('/')
    await userEvent.click(screen.getByRole('link', { name: 'Записаться на звонок' }))
    expect(
      screen.getByRole('heading', { level: 1, name: 'Выберите тип встречи' }),
    ).toBeInTheDocument()
  })

  test('links to the owner area', async () => {
    renderApp('/')
    await userEvent.click(screen.getByRole('link', { name: 'Для владельца' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Раздел владельца' })).toBeInTheDocument()
  })
})

test('unknown address shows a not found page with a way home', async () => {
  renderApp('/missing')
  expect(screen.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'На главную' }))
  expect(screen.getByRole('link', { name: 'Записаться на звонок' })).toBeInTheDocument()
})
