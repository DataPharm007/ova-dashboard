import { createClient } from '@supabase/supabase-js'

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL  || 'https://xvaopyqathvtcgjwttam.supabase.co'
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = createClient(supabaseUrl, supabaseKey)

// ── Pipeline queries ──────────────────────────────────────────

export async function getPipelineStats() {
  const [total, bid, review, submitted, rfi, co, far, docs] = await Promise.all([
    supabase.from('opportunities').select('id', { count: 'exact', head: true }),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).gte('ai_score', 80),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'human_review'),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
    supabase.from('rfi_responses').select('id', { count: 'exact', head: true }),
    supabase.from('co_contacts').select('id', { count: 'exact', head: true }),
    supabase.from('far_watch_log').select('id', { count: 'exact', head: true }).eq('resolved', false),
    supabase.from('proposals').select('id', { count: 'exact', head: true }).eq('status', 'human_review'),
  ])
  return {
    total:     total.count     || 0,
    bid:       bid.count       || 0,
    review:    review.count    || 0,
    submitted: submitted.count || 0,
    rfi:       rfi.count       || 0,
    co:        co.count        || 0,
    far:       far.count       || 0,
    docs:      docs.count      || 0,
  }
}

export async function getTopOpportunities(limit = 10) {
  const { data } = await supabase
    .from('opportunities')
    .select('id,title,agency_name,naics_code,notice_type,set_aside_description,response_deadline,ai_score,score_recommendation,status,estimated_value,sam_url,incumbent_name')
    .not('ai_score', 'is', null)
    .not('status', 'in', '("skip","cancelled")')
    .order('ai_score', { ascending: false })
    .limit(limit)
  return data || []
}

export async function getHumanGateQueue() {
  const { data } = await supabase
    .from('human_gate_queue')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(10)
  return data || []
}

export async function getCOsNeedingOutreach(limit = 8) {
  const today = new Date().toISOString().split('T')[0]
  const { data } = await supabase
    .from('co_contacts')
    .select('id,full_name,title,agency_name,tier,next_contact_due,last_contact_date,pre_sol_signals')
    .lte('next_contact_due', today)
    .order('next_contact_due', { ascending: true })
    .limit(limit)
  return data || []
}

export async function getFARAlerts() {
  const { data } = await supabase
    .from('far_watch_log')
    .select('*')
    .eq('resolved', false)
    .order('detected_at', { ascending: false })
    .limit(5)
  return data || []
}

export async function getAgentRunLog(limit = 9) {
  const { data } = await supabase
    .from('agent_run_log')
    .select('agent_name,status,records_processed,run_summary,started_at,duration_seconds')
    .order('started_at', { ascending: false })
    .limit(limit)
  return data || []
}

export async function getFunnelData() {
  const [total, scored, qualified, approved, inProposal, submitted, awarded] = await Promise.all([
    supabase.from('opportunities').select('id', { count: 'exact', head: true }),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).not('ai_score', 'is', null),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).gte('ai_score', 40),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'bid_approved'),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'proposal_writing'),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
    supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('status', 'awarded'),
  ])
  const totalCount = total.count || 1
  return [
    { label: 'Detected',        count: total.count       || 0 },
    { label: 'Scored',          count: scored.count      || 0 },
    { label: 'Qualified (40+)', count: qualified.count   || 0 },
    { label: 'Bid approved',    count: approved.count    || 0 },
    { label: 'In proposal',     count: inProposal.count  || 0 },
    { label: 'Submitted',       count: submitted.count   || 0 },
    { label: 'Awarded',         count: awarded.count     || 0 },
  ].map(s => ({ ...s, pct: Math.round((s.count / totalCount) * 100) }))
}

export async function getActiveNAICS() {
  const { data } = await supabase
    .from('naics_config')
    .select('code,label,priority')
    .eq('active', true)
    .order('priority')
  return data || []
}

export async function getWinLossRecord() {
  const { data } = await supabase
    .from('win_loss')
    .select('outcome')
  const won  = (data || []).filter(r => r.outcome === 'won').length
  const lost = (data || []).filter(r => r.outcome === 'lost').length
  return { won, lost, rate: won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null }
}
