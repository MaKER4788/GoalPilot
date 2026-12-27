'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { goalsApi, type GoalCreateInput } from '@/lib/api/client'

const RISK_OPTIONS: { value: GoalCreateInput['riskCapacity']; label: string }[] = [
  { value: 'LOW', label: 'Low — capital preservation' },
  { value: 'MODERATE', label: 'Moderate — balanced growth' },
  { value: 'HIGH', label: 'Higher — growth-focused' },
]

const tomorrowPlusMonths = (months: number) => {
  const d = new Date()
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}

const INITIAL_FORM: GoalCreateInput = {
  title: 'My first goal',
  description: '',
  currentPrice: 120000,
  deadline: tomorrowPlusMonths(24),
  horizonMonths: 24,
  annualInflationRate: 5,
  currentSavings: 40000,
  monthlyContributionCapacity: 3000,
  riskCapacity: 'MODERATE',
}

export default function NewGoalPage() {
  const router = useRouter()
  const [form, setForm] = useState<GoalCreateInput>(INITIAL_FORM)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setField = (key: keyof GoalCreateInput, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const goal = await goalsApi.create(form)
      router.push(`/goals/${goal.id}`)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not create goal. Try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link href="/dashboard" className="text-sm text-slate-600 hover:underline mb-4 inline-block">
        &#8594; Back to dashboard
      </Link>
      <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 mb-2">Create a goal</h1>
        <p className="text-slate-600 mb-6">
          Enter your goal details. The inflation-adjusted target is calculated
          on the server once the goal is saved.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Goal title
              </label>
              <input
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                rows={2}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current price (₹)
              </label>
              <input
                type="number"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={String(form.currentPrice)}
                onChange={(e) => setField('currentPrice', Number(e.target.value) || 0)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Deadline
              </label>
              <input
                type="date"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={form.deadline}
                onChange={(e) => setField('deadline', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Horizon (months)
              </label>
              <input
                type="number"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={String(form.horizonMonths)}
                onChange={(e) => setField('horizonMonths', Number(e.target.value) || 0)}
                required
                min="1"
                max="36"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Annual inflation (%)
              </label>
              <input
                type="number"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={String(form.annualInflationRate)}
                onChange={(e) => setField('annualInflationRate', Number(e.target.value) || 0)}
                required
                min="0"
                max="100"
                step="0.1"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current savings (₹)
              </label>
              <input
                type="number"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={String(form.currentSavings)}
                onChange={(e) => setField('currentSavings', Number(e.target.value) || 0)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Monthly contribution capacity (₹)
              </label>
              <input
                type="number"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={String(form.monthlyContributionCapacity)}
                onChange={(e) => setField('monthlyContributionCapacity', Number(e.target.value) || 0)}
                required
              />
            </div>
            <div className="flex items-end">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Risk capacity
              </label>
              <select
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                value={form.riskCapacity}
                onChange={(e) => setField('riskCapacity', e.target.value as GoalCreateInput['riskCapacity'])}
              >
                {RISK_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? 'Creating…' : 'Create goal'}
            </button>
            <p className="text-xs text-slate-500">
              Pre-filled with the Aarav sample case — change any value.
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
