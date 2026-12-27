import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getCurrentUser } from '@/lib/session'
import { db } from '@/lib/db'
import { formatRupees, formatPercent } from '@/lib/format'
import { PlanActions } from '@/components/PlanActions'
import { ContributionForm } from '@/components/ContributionForm'

export const dynamic = 'force-dynamic'

type GoalPageParams = { params: Promise<{ id: string }> }

export default async function GoalPage({ params }: GoalPageParams) {
  const user = await getCurrentUser()
  if (!user) {
    return <p className="text-slate-600">Please sign in.</p>
  }

  const { id } = await params
  const goal = await db.goal.findFirst({
    where: { id, userId: user.id },
    include: {
      plans: {
        orderBy: [{ version: 'desc' }],
        take: 1,
        include: { allocations: true },
      },
      contributions: { orderBy: { contributionDate: 'desc' } },
      scenarioRuns: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  })
  if (!goal) return notFound()

  const latestPlan = goal.plans[0]
  const hasPlan = latestPlan ? latestPlan.status === 'ACTIVE' : false
  const proposedPlan = latestPlan ? latestPlan.status === 'PROPOSED' : false

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/dashboard" className="text-sm text-slate-600 hover:underline">
            ← Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{goal.title}</h1>
          <p className="text-slate-600">
            {goal.description ?? 'No description'}
          </p>
        </div>
        <div className="text-right">
          <span className="text-lg font-medium text-slate-900 block">
            {formatRupees(goal.targetAmount)}
          </span>
          <p className="text-xs text-slate-400">Inflation-adjusted target</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-50 rounded-lg p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Current price</p>
          <p className="text-slate-900 font-medium">{formatRupees(goal.currentPrice)}</p>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Horizon</p>
          <p className="text-slate-900 font-medium">
            {goal.horizonMonths} months
          </p>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Risk capacity</p>
          <p className="text-slate-900 font-medium capitalize">
            {goal.riskCapacity}
          </p>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">Allocation plan</h2>
          {!hasPlan && !proposedPlan && (
            <Link
              href={`/goals/${goal.id}/allocate`}
              className="text-sm text-slate-600 hover:underline"
            >
              Create allocation proposal
            </Link>
          )}
        </div>

        {!latestPlan ? (
          <div className="text-slate-500 text-sm py-4 text-center">
            No allocation plan yet. Create one to see your suggested asset mix
            and feasibility.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-3">
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                latestPlan.status === 'ACTIVE'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {latestPlan.status === 'ACTIVE' ? 'Active' : 'Proposed'}
              </span>
              <span className="text-xs text-slate-500">v{latestPlan.version}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <div>
                <p className="text-xs text-slate-500">Projected value</p>
                <p className="text-slate-900 font-medium">
                  {formatRupees(latestPlan.projectedValue)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Shortfall</p>
                <p className="text-slate-900 font-medium">
                  {formatRupees(latestPlan.shortfall)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monthly contribution</p>
                <p className="text-slate-900 font-medium">
                  {formatRupees(latestPlan.monthlyContribution)}
                </p>
              </div>
            </div>
            {latestPlan.allocations.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Allocation
                </p>
                <div className="grid grid-cols-4 gap-2 text-sm">
                  {latestPlan.allocations.map((a) => (
                    <div
                      key={a.id}
                      className="border border-slate-200 rounded p-2 text-center"
                    >
                      <div className="text-xs text-slate-500 capitalize">
                        {a.assetClass.toLowerCase().replace('_', ' ')}
                      </div>
                      <div className="font-medium">{formatPercent(a.weight)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {proposedPlan && (
              <PlanActions planId={latestPlan.id} status={latestPlan.status} />
            )}
          </>
        )}
      </div>

      <div className="border border-slate-200 rounded-lg p-5 mb-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Contributions</h2>
        {goal.contributions.length === 0 ? (
          <p className="text-slate-500 text-sm">No contributions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-2 text-slate-500 font-normal">Date</th>
                  <th className="pb-2 text-slate-500 font-normal text-right">Amount</th>
                  <th className="pb-2 text-slate-500 font-normal">Note</th>
                </tr>
              </thead>
              <tbody>
                {goal.contributions.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100">
                    <td className="py-2">{new Date(c.contributionDate).toISOString().slice(0, 10)}</td>
                    <td className="py-2 text-right font-medium">
                      {formatRupees(c.amount)}
                    </td>
                    <td className="py-2 text-slate-600">{c.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ContributionForm goalId={goal.id} />
      </div>

      <div className="border border-slate-200 rounded-lg p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Scenario runs
        </h2>
        <p className="text-xs text-slate-500 mb-3">
          Simulate market dips, inflation shocks, job loss and more on the{' '}
          <Link
            href={`/goals/${goal.id}/scenarios`}
            className="text-slate-600 hover:underline font-medium"
          >
            scenario simulator
          </Link>
          .
        </p>
        {goal.scenarioRuns.length === 0 ? (
          <p className="text-slate-500 text-sm">No scenarios run yet.</p>
        ) : (
          <ul className="space-y-2">
            {goal.scenarioRuns.map((s) => (
              <li key={s.id} className="text-sm flex items-center justify-between">
                <span className="capitalize">{s.scenarioType.replace('_', ' ')}</span>
                <span className="text-slate-500">
                  {new Date(s.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
