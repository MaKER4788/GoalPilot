'use client'

import { useState, useCallback, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  goalsApi,
  type ScenarioResult,
  type ScenarioRun,
  type ScenarioType,
} from '@/lib/api/client'

const SCENARIO_OPTIONS: ScenarioType[] = [
  'MARKET_DIP',
  'MARKET_RALLY',
  'INFLATION_SHOCK',
  'REPO_RATE_REDUCTION',
  'INCOME_INCREASE',
  'JOB_LOSS',
]

export default function ScenariosPage() {
  const param = useParams()
  const goalId =
    typeof param.id === 'string' ? param.id : String(param.id ?? '')

  const [running, setRunning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [runs, setRuns] = useState<ScenarioRun[]>([])
  const [latest, setLatest] = useState<ScenarioResult | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const list = await goalsApi.scenarios.list(goalId)
      setRuns(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load scenarios.')
    }
  }, [goalId])

  // Load history on mount.
  useEffect(() => {
    if (!goalId) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load, goalId])

  const handleRun = async (scenarioType: ScenarioType) => {
    setError(null)
    setRunning(scenarioType)
    setLatest(null)
    try {
      const result = await goalsApi.scenarios.run(goalId, scenarioType)
      setLatest(result)
      setRuns((prev) => [
        {
          id: result.scenarioType + '-' + Date.now(),
          goalId,
          scenarioType: result.scenarioType,
          inputSnapshot: null,
          resultSnapshot: null,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not run scenario.')
    } finally {
      setRunning(null)
    }
  }

  if (!goalId) return null

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link href={`/goals/${goalId}`} className="text-sm text-slate-600 hover:underline mb-4 inline-block">
        &#8592; Back to goal
      </Link>
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Scenario simulator</h1>
      <p className="text-slate-600 mb-6">
        Run a hypothetical economic or income scenario and see how it changes
        your projection. Every scenario result requires separate approval.
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm mb-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Run a scenario</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
          {SCENARIO_OPTIONS.map((type) => (
            <button
              key={type}
              onClick={() => handleRun(type)}
              disabled={running === type}
              className={`px-4 py-2 rounded-md text-sm border font-medium ${
                running === type
                  ? 'bg-slate-100 text-slate-900 border-slate-200 animate-pulse'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
              } capitalize`}
            >
              {type.replace('_', ' ')}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          Scenarios are declared one-time assumptions — they model what could
          happen, not what will happen.
        </p>
      </div>

      {latest && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 mb-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">
            Latest result: {latest.scenarioType.replace('_', ' ')}
          </h2>
          <p className="text-sm text-slate-700 mb-3">{latest.explanation}</p>
          {latest.changes.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-semibold text-slate-700 mb-1">Changes</p>
              <ul className="text-sm text-slate-600 space-y-1 list-disc pl-5">
                {latest.changes.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          {latest.proposedAllocation && (
            <div className="mt-3 pt-3 border-t border-amber-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Proposed allocation (needs approval)
              </p>
              <div className="grid grid-cols-4 gap-2 text-xs mb-2">
                {latest.proposedAllocation.weights.map((w) => (
                  <div
                    key={w.assetClass}
                    className="border border-amber-200 rounded p-1 text-center"
                  >
                    <div className="text-[10px] text-amber-500 capitalize">
                      {w.assetClass.toLowerCase().replace('_', ' ')}
                    </div>
                    <div className="font-medium">{w.weight}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-amber-600">
            Apply this allocation from the allocation page, then approve it.
          </p>
        </div>
      )}

      <div className="border border-slate-200 rounded-lg p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Scenario history</h2>
        {runs.length === 0 && (
          <p className="text-slate-500 text-sm">No scenarios run yet.</p>
        )}
        {runs.map((run) => (
            <div
              key={run.id}
              className="border border-slate-200 rounded-lg p-4 mb-3"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold capitalize">
                  {run.scenarioType.replace('_', ' ')}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(run.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
