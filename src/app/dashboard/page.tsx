import Link from 'next/link'
import { getCurrentUser } from '@/lib/session'
import { db } from '@/lib/db'

// The dashboard reads the session and user data on every request, so it must
// not be statically prerendered.
export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const user = await getCurrentUser()

  if (!user) {
    return <p className="text-slate-600">Please sign in.</p>
  }

  const goals = await db.goal.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: 'desc' },
  })

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-600">Welcome back, {user.name}.</p>
        </div>
        <Link href="/goals/new" className="btn-primary px-5 py-2.5 text-base">
          Create goal
        </Link>
      </div>

      {goals.length === 0 ? (
        <div className="border border-dashed border-slate-300 rounded-xl p-12 text-center">
          <p className="text-slate-500">
            No goals yet. Create your first goal to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {goals.map((goal) => (
            <div key={goal.id} className="border border-slate-200 rounded-lg p-5 flex items-center justify-between">
              <div>
                <Link href={`/goals/${goal.id}`} className="text-lg font-semibold text-slate-900 hover:underline">
                  {goal.title}
                </Link>
                <p className="text-sm text-slate-500">{goal.description ?? 'No description'}</p>
              </div>
              <div className="text-right">
                <span className="text-lg font-medium text-slate-900">
                  {goal.targetAmount.toString()}
                </span>
                <p className="text-xs text-slate-400">Target</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
