import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import { AppRoutesContent } from '../routes/AppRoutes'
import ScoreRing from '../components/ui/ScoreRing'
import Badge from '../components/ui/Badge'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutesContent />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('DevForge Frontend', () => {
  it('renders the landing page with working #how-it-works anchor target', () => {
    renderAt('/')
    expect(screen.getByText(/Don't just track development/i)).toBeInTheDocument()
    const cta = screen.getByRole('link', { name: /See How It Works/i })
    expect(cta).toHaveAttribute('href', '#how-it-works')
    expect(document.getElementById('how-it-works')).not.toBeNull()
  })

  it('redirects unauthenticated users from /dashboard to /auth/login', async () => {
    localStorage.clear()
    renderAt('/dashboard')
    expect(await screen.findByText(/Welcome back/i)).toBeInTheDocument()
  })

  it('allows selecting a quick demo account on Login page', async () => {
    const user = userEvent.setup()
    renderAt('/auth/login')
    await user.click(screen.getByRole('button', { name: 'Owner' }))
    expect(screen.getByLabelText(/Email/i)).toHaveValue('owner@devforge.dev')
    expect(screen.getByLabelText(/Password/i)).toHaveValue('DevForge123!')
  })

  it('renders 404 NotFound page for unknown routes', () => {
    renderAt('/does-not-exist')
    expect(screen.getByText(/Page not found/i)).toBeInTheDocument()
  })

  it('renders ScoreRing and Badge components cleanly', () => {
    render(
      <div>
        <ScoreRing score={84} label="Managed" />
        <Badge value="IN_PROGRESS" />
      </div>,
    )
    expect(screen.getByText('84')).toBeInTheDocument()
    expect(screen.getByText('Managed')).toBeInTheDocument()
    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument()
  })
})
