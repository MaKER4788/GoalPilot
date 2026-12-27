'use client'

export default function LoginPage() {
  async function handleDemoLogin() {
    const response = await fetch('/api/auth/demo-login', { method: 'POST' })
    if (!response.ok) {
      alert('Could not start demo session')
      return
    }
    window.location.href = '/dashboard'
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">GoalPilot</h1>
          <p className="text-slate-600">
            Financial goal planning for first-time earners
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={handleDemoLogin}
            className="w-full btn-primary py-3 rounded-lg text-base font-medium"
          >
            Continue with demo account
          </button>
          <p className="text-xs text-slate-500 text-center">
            No credentials needed — a demo user is created for you.
          </p>
        </div>

        <div className="text-center">
          <p className="text-sm text-slate-600">
            GoalPilot is a simulation MVP. No real money is moved.
          </p>
        </div>
      </div>
    </div>
  )
}
