/**
 * api/client.ts — typed fetch wrapper for the GoalPilot API.
 *
 * All route handlers respond with { data } on success or
 * { error: { message, details } } on failure. This wrapper throws ApiError
 * on non-ok responses so UI layers can catch and render one message.
 */
export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ApiError';
  }
}

async function request(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let details: unknown;
    try {
      const body = (await res.json()) as { error?: { message?: string; details?: unknown } };
      message = body.error?.message ?? message;
      details = body.error?.details;
    } catch {
      // Not JSON — fall back to the status text.
      message = res.statusText || message;
    }
    throw new ApiError(message, res.status, details);
  }

  return res;
}

export async function get<T>(input: RequestInfo | URL): Promise<T> {
  const res = await request(input);
  if (res.status === 204) return undefined as T;
  const body = (await res.json()) as { data?: T };
  return body.data as T;
}

export async function post<T>(
  input: RequestInfo | URL,
  body: unknown,
): Promise<T> {
  const res = await request(input, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const json = (await res.json()) as { data?: T };
  return json.data as T;
}

export async function del(input: RequestInfo | URL): Promise<void> {
  await request(input, { method: 'DELETE' });
}

/* ------------------------------------------------------------------ */
/* Domain types                                                       */
/* ------------------------------------------------------------------ */

export type RiskCapacity = 'LOW' | 'MODERATE' | 'HIGH';

export type AssetClass = 'SAVINGS' | 'DEBT' | 'EQUITY' | 'GOLD';

export type ScenarioType =
  | 'MARKET_DIP'
  | 'MARKET_RALLY'
  | 'INFLATION_SHOCK'
  | 'REPO_RATE_REDUCTION'
  | 'INCOME_INCREASE'
  | 'JOB_LOSS';

export type Goal = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  currentPrice: number;
  targetAmount: number;
  deadline: string;
  horizonMonths: number;
  annualInflationRate: number;
  currentSavings: number;
  monthlyContributionCapacity: number;
  riskCapacity: RiskCapacity;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type Allocation = {
  id: string;
  planId: string;
  assetClass: AssetClass;
  weight: number;
};

export type AllocationRow = { assetClass: string; weight: number };

export type Plan = {
  id: string;
  goalId: string;
  version: number;
  monthlyContribution: number;
  projectedValue: number;
  shortfall: number;
  assumptions: unknown;
  status: string;
  createdAt: string;
  allocations: Allocation[];
};

export type Contribution = {
  id: string;
  goalId: string;
  userId: string;
  amount: number;
  contributionDate: string;
  note: string | null;
  createdAt: string;
};

export type ScenarioRun = {
  id: string;
  goalId: string;
  scenarioType: ScenarioType;
  inputSnapshot: unknown;
  resultSnapshot: unknown;
  createdAt: string;
};

export type ScenarioResult = {
  scenarioType: ScenarioType;
  explanation: string;
  changes: string[];
  proposedAllocation?: {
    weights: AllocationRow[];
  };
};

export type GoalCreateInput = {
  title: string;
  description?: string;
  currentPrice: number;
  deadline: string;
  horizonMonths: number;
  annualInflationRate: number;
  currentSavings: number;
  monthlyContributionCapacity: number;
  riskCapacity: RiskCapacity;
};

export type ContributionCreateInput = {
  amount: number;
  contributionDate: string;
  note?: string;
};

/* ------------------------------------------------------------------ */
/* Endpoints                                                          */
/* ------------------------------------------------------------------ */

const API = '/api';

export const goalsApi = {
  list: (): Promise<Goal[]> => get(`${API}/goals`),
  get: (id: string): Promise<Goal> => get(`${API}/goals/${id}`),
  create: (body: GoalCreateInput): Promise<Goal> =>
    post(`${API}/goals`, body),
  patch: (id: string, body: Partial<GoalCreateInput>): Promise<Goal> =>
    request(`${API}/goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }).then((r) => r.json().then((b: { data?: Goal }) => b.data as Goal)),
  remove: (id: string): Promise<void> => del(`${API}/goals/${id}`),
  calculate: (id: string): Promise<{ goalId: string; target: unknown }> =>
    post(`${API}/goals/${id}/calculate`, {}),
  allocate: (id: string): Promise<{
    plan: Plan;
    proposal: unknown;
    target: unknown;
    projection: unknown;
    feasibility: unknown;
  }> => post(`${API}/goals/${id}/allocate`, {}),
  scenarios: {
    list: (id: string): Promise<ScenarioRun[]> =>
      get(`${API}/goals/${id}/scenarios`),
    run: (id: string, scenarioType: ScenarioType): Promise<ScenarioResult> =>
      post(`${API}/goals/${id}/scenarios`, { scenarioType }),
  },
  contributions: {
    list: (id: string): Promise<Contribution[]> =>
      get(`${API}/goals/${id}/contributions`),
    create: (id: string, body: ContributionCreateInput): Promise<Contribution> =>
      post(`${API}/goals/${id}/contributions`, body),
  },
};

export const plansApi = {
  approve: (id: string): Promise<Plan> =>
    post(`${API}/plans/${id}/approve`, {}),
  reject: (id: string): Promise<Plan> =>
    post(`${API}/plans/${id}/reject`, {}),
};
