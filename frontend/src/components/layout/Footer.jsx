import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 px-6 py-12 text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <Link to="/" className="text-xl font-bold tracking-tight text-white">
            Dev<span className="text-blue-500">Forge</span>
          </Link>
          <p className="mt-2 text-sm text-slate-500">
            AI-powered software engineering workspace for the full SDLC.
          </p>
        </div>

        <div className="flex flex-wrap gap-6 text-sm">
          <a href="#how-it-works" className="transition hover:text-white">
            ForgePath
          </a>
          <Link to="/auth/login" className="transition hover:text-white">
            Sign in
          </Link>
          <Link to="/auth/register" className="transition hover:text-white">
            Create Workspace
          </Link>
        </div>
      </div>
    </footer>
  )
}

export default Footer
