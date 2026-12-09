export interface ICP {
  industry?: string;
  company_size?: string;
  region?: string;
  product_sold?: string;
}
export interface Source {
  id: string;
  title: string;
  url?: string | null;
  kind: string;
  excerpt: string;
  published_at?: string;
  is_demo?: boolean;
}
export interface Signal {
  headline: string;
  signal_type: string;
  summary?: string;
  source_id?: string;
  source_url?: string;
  date?: string;
}
export interface Quality {
  passed: number;
  total: number;
  source_count: number;
  method: string;
  factuality_verified: boolean;
  checks: { name: string; passed: boolean; detail: string }[];
}
export interface Research {
  id?: number;
  company_name: string;
  summary?: string | null;
  source_mode?: "demo" | "live";
  mode?: string;
  domain?: string;
  industry?: string;
  region?: string;
  employees?: string;
  lead_score?: {
    score: number;
    reasoning: string[];
    recommended_action: string;
    icp_fit?: string | null;
  } | null;
  outreach?: { subject: string; body: string; tone: string } | null;
  sources?: Source[];
  signals?: Signal[];
  quality?: Quality;
  cache_hit?: boolean;
  duration_ms?: number;
  created_at?: string;
  error?: string | null;
  clarify_candidates?: string[];
  tool_trace?: { tool: string; ok: boolean; result: string }[];
}
export interface Prospect {
  company_name: string;
  domain: string;
  industry: string;
  description: string;
  region: string;
  employees: string;
  base_score: number;
  color: string;
}
export interface Capabilities {
  demo: boolean;
  live_research: boolean;
  workspace_locked: boolean;
  news: boolean;
  version: string;
}
export interface Job {
  id: string;
  company_name: string;
  status: string;
  result?: Research;
  error?: string;
}
export type Page = "research" | "library" | "batch" | "quality" | "settings";
