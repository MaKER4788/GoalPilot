'use client'

import { PieChart, Pie, Cell, Tooltip, Label } from 'recharts'

const COLORS = ['#0f766e', '#0891b2', '#2563eb', '#a16207']

export type AllocationRow = { assetClass: string; weight: number }

export function AllocationDonut({
  allocations,
  width = 320,
  height = 320,
}: {
  allocations: AllocationRow[]
  width?: number
  height?: number
}) {
  const total = allocations.reduce((sum, a) => sum + a.weight, 0)
  return (
    <div className="flex items-center justify-center">
      <PieChart width={width} height={height}>
        <Tooltip
          formatter={(value) => `${value}%`}
          labelFormatter={(name) => name}
        />
        <Pie
          data={allocations}
          dataKey="weight"
          nameKey="assetClass"
          cx="50%"
          cy="50%"
          innerRadius={70}
          outerRadius={95}
          labelLine={false}
          label
        >
          {allocations.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Label value={`Total ${total}%`} position="center" />
      </PieChart>
    </div>
  )
}
