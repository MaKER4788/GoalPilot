'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { goalsApi } from '@/lib/api/client'

export function ContributionForm({ goalId }: { goalId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await goalsApi.contributions.create(goalId, {
        amount: Number(amount) || 0,
        contributionDate: date,
        note: note || undefined,
      })
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add contribution.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-6 border-t pt-6">
      <h2 className="text-sm font-semibold text-slate-900 mb-3">Add contribution</h2>
      {error && (
        <div className="mb-3 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <input
          type="number"
          placeholder="Amount (₹)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
          className="border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900"
        />
        <input
          placeholder="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-primary disabled:opacity-50 disabled:pointer-events-none"
        >
          {loading ? 'Adding…' : 'Add'}
        </button>
      </form>
    </div>
  )
}
