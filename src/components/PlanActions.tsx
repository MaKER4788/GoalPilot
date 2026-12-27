'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { plansApi } from '@/lib/api/client'

export function PlanActions({
  planId,
  status,
}: {
  planId: string
  status: string
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const action = status === 'PROPOSED' ? 'approve' : 'reject'

  async function handle() {
    setError(null)
    setLoading(true)
    try {
      await plansApi[action as 'approve' | 'reject'](planId)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col sm:flex-row gap-3">
      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}
      <button
        onClick={handle}
        disabled={loading}
        className="btn-primary disabled:opacity-50 disabled:pointer-events-none flex-1"
      >
        {loading ? 'Processing…' : action.charAt(0).toUpperCase() + action.slice(1) + ' plan'}
      </button>
      <a
        href="/dashboard"
        className="text-sm text-slate-600 hover:underline flex-1 text-center"
      >
        Back to dashboard
      </a>
    </div>
  )
}
