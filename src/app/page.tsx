import Link from 'next/link'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-slate-900">
            GoalPilot
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="btn-primary">
              Sign in / Demo
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <h1 className="text-3xl font-bold text-slate-900 mb-4">
          Plan your first financial goals
        </h1>
        <p className="text-lg text-slate-600 mb-8">
          Create a goal, see the inflation-adjusted target, test scenarios, and
          approve a savings plan — all before committing a single rupee.
        </p>
        <Link
          href="/login"
          className="btn-primary text-base px-8 py-3"
        >
          Get started with demo
        </Link>
      </div>

      <footer className="border-t border-slate-200 mt-12 py-6 text-center">
        <p className="text-sm text-slate-500">
          GoalPilot MVP — financial planning simulation. Not investment advice.
        </p>
      </footer>
    </div>
  )
}
