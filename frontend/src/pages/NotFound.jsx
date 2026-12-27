import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.25em] text-blue-400">404</p>
      <h1 className="mt-3 text-4xl font-bold text-white">Page not found</h1>
      <p className="mt-3 max-w-md text-slate-400">
        The workspace page you requested does not exist or has moved.
      </p>
      <div className="mt-8 flex gap-3">
        <Link
          to="/"
          className="rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-900"
        >
          Back Home
        </Link>
        <Link
          to="/dashboard"
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  )
}

export default NotFound
