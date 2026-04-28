import { useState, useEffect, useCallback } from 'react'
import {
  getPipelineStats, getTopOpportunities, getHumanGateQueue,
  getCOsNeedingOutreach, getFARAlerts, getAgentRunLog,
  getFunnelData, getActiveNAICS, getWinLossRecord
} from './lib/supabase'

// ── Helpers ───────────────────────────────────────────────────
const sc  = s => s >= 80 ? '#3B6D11' : s >= 50 ? '#854F0B' : '#A32D2D'
const sbg = s => s >= 80 ? '#EAF3DE' : s >= 50 ? '#FAEEDA' : '#FCEBEB'
const sl  = s => s >= 80 ? 'Bid' : s >= 50 ? 'Review' : 'Skip'

const daysSince = d => {
  if (!d) return null
  const diff = Math.floor((Date.now() - new Date(d)) / 86400000)
  return diff
}

const dueLabel = d => {
  if (!d) return { label: 'Not set', color: '#999' }
  const days = Math.floor((new Date(d) - Date.now()) / 86400000)
  if (days < 0)  return { label: `${Math.abs(days)}d overdue`, color: '#A32D2D' }
  if (days === 0) return { label: 'Due today',   color: '#854F0B' }
  if (days <= 7)  return { label: `Due in ${days}d`, color: '#BA7517' }
  return { label: `Due ${new Date(d).toLocaleDateString('en-US', {month:'short',day:'numeric'})}`, color: '#3B6D11' }
}

// ── Styles ────────────────────────────────────────────────────
const S = {
  wrap:      { fontFamily: 'var(--font-sans)', padding: '0 0 32px', minHeight: '100vh', background: 'var(--color-background-primary)' },
  hdr:       { background: '#0D1B3E', padding: '14px 20px', borderRadius: 'var(--border-radius-lg)', marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  hdrTitle:  { color: '#fff', fontSize: 15, fontWeight: 500 },
  hdrSub:    { color: '#8DA8CC', fontSize: 11, marginTop: 2 },
  hdrTime:   { color: '#C9A84C', fontSize: 11, fontWeight: 500 },
  kpiGrid:   { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 },
  kpi:       { background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 'var(--border-radius-lg)', padding: '12px 14px', position: 'relative', overflow: 'hidden', cursor: 'pointer' },
  kpiAccent: (c) => ({ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: c }),
  kpiLbl:    { fontSize: 10, color: 'var(--color-text-secondary)', fontWeight: 500, letterSpacing: '.03em', marginBottom: 6 },
  kpiVal:    (c) => ({ fontSize: 26, fontWeight: 500, color: c || 'var(--color-text-primary)', lineHeight: 1 }),
  kpiSub:    { fontSize: 10, color: 'var(--color-text-secondary)', marginTop: 4 },
  grid2:     { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 },
  grid3:     { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 },
  panel:     { background: 'var(--color-background-secondary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 'var(--border-radius-lg)', padding: '12px 14px' },
  panelHdr:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  panelTitle:{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-primary)' },
  panelLink: { fontSize: 11, color: '#185FA5', cursor: 'pointer', background: 'none', border: 'none', padding: 0 },
  tbl:       { width: '100%', borderCollapse: 'collapse' },
  th:        { fontSize: 10, fontWeight: 500, color: 'var(--color-text-secondary)', textAlign: 'left', padding: '6px 8px', borderBottom: '0.5px solid var(--color-border-tertiary)', whiteSpace: 'nowrap' },
  td:        { fontSize: 11, color: 'var(--color-text-primary)', padding: '8px 8px', borderBottom: '0.5px solid var(--color-border-tertiary)', verticalAlign: 'middle' },
  tag:       (bg, tc) => ({ fontSize: 10, fontWeight: 500, padding: '2px 7px', borderRadius: 20, background: bg, color: tc, display: 'inline-block', whiteSpace: 'nowrap' }),
  pill:      (s) => ({ fontSize: 11, fontWeight: 500, padding: '2px 9px', borderRadius: 20, background: sbg(s), color: sc(s), display: 'inline-block' }),
  funnelRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' },
  funnelLbl: { fontSize: 11, color: 'var(--color-text-primary)', width: 130, flexShrink: 0 },
  funnelWrap:{ flex: 1, background: 'var(--color-border-tertiary)', borderRadius: 4, height: 16, overflow: 'hidden' },
  funnelBar: (w, c) => ({ width: `${w}%`, minWidth: w > 0 ? 20 : 0, height: 16, background: c, borderRadius: 4, display: 'flex', alignItems: 'center', paddingLeft: 6, transition: 'width .5s' }),
  funnelPct: { fontSize: 10, color: 'var(--color-text-secondary)', width: 38, textAlign: 'right', flexShrink: 0 },
  agentCard: { background: 'var(--color-background-primary)', border: '0.5px solid var(--color-border-tertiary)', borderRadius: 'var(--border-radius-md)', padding: '9px 11px' },
  agentName: { fontSize: 11, fontWeight: 500, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 },
  agentMeta: { fontSize: 10, color: 'var(--color-text-secondary)' },
  progWrap:  { background: 'var(--color-border-tertiary)', borderRadius: 4, height: 3, marginTop: 5, overflow: 'hidden' },
  progBar:   (c) => ({ height: 3, borderRadius: 4, background: c, width: '100%' }),
  coRow:     { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', borderBottom: '0.5px solid var(--color-border-tertiary)', cursor: 'pointer' },
  coInit:    (bg, tc) => ({ width: 28, height: 28, borderRadius: '50%', background: bg, color: tc, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 500, flexShrink: 0 }),
  farRow:    { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '7px 0', borderBottom: '0.5px solid var(--color-border-tertiary)', cursor: 'pointer' },
  refreshBtn:{ fontSize: 11, padding: '5px 12px', borderRadius: 'var(--border-radius-md)', border: '0.5px solid var(--color-border-secondary)', background: 'var(--color-background-primary)', color: 'var(--color-text-primary)', cursor: 'pointer' },
  loading:   { textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-secondary)', fontSize: 13 },
}

const FUNNEL_COLORS = ['#185FA5','#534AB7','#1D9E75','#BA7517','#D85A30','#C9A84C','#3B6D11']

export default function App() {
  const [stats,    setStats]    = useState(null)
  const [opps,     setOpps]     = useState([])
  const [gate,     setGate]     = useState([])
  const [cos,      setCos]      = useState([])
  const [far,      setFar]      = useState([])
  const [agents,   setAgents]   = useState([])
  const [funnel,   setFunnel]   = useState([])
  const [naics,    setNaics]    = useState([])
  const [winloss,  setWinloss]  = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [lastRefresh, setLastRefresh] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, o, g, c, f, a, fn, n, wl] = await Promise.all([
        getPipelineStats(), getTopOpportunities(8), getHumanGateQueue(),
        getCOsNeedingOutreach(5), getFARAlerts(), getAgentRunLog(9),
        getFunnelData(), getActiveNAICS(), getWinLossRecord()
      ])
      setStats(s); setOpps(o); setGate(g); setCos(c)
      setFar(f); setAgents(a); setFunnel(fn); setNaics(n); setWinloss(wl)
      setLastRefresh(new Date())
    } catch(e) {
      console.error('Dashboard load error:', e)
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 5 minutes
  useEffect(() => {
    const interval = setInterval(load, 300000)
    return () => clearInterval(interval)
  }, [load])

  if (loading && !stats) return (
    <div style={S.wrap}>
      <div style={S.hdr}><div><div style={S.hdrTitle}>OVA Services — Command Center</div><div style={S.hdrSub}>Loading live data from Supabase...</div></div></div>
      <div style={S.loading}>Connecting to pipeline database...</div>
    </div>
  )

  return (
    <div style={S.wrap}>

      {/* Header */}
      <div style={S.hdr}>
        <div>
          <div style={S.hdrTitle}>OVA Services Intl. Inc. — Command Center</div>
          <div style={S.hdrSub}>Richmond TX · {naics.length} NAICS codes · Live data</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {lastRefresh && <div style={S.hdrTime}>Updated {lastRefresh.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</div>}
          <button style={S.refreshBtn} onClick={load}>Refresh</button>
        </div>
      </div>

      {/* KPI Row 1 */}
      <div style={S.kpiGrid}>
        {[
          ['Pipeline opps',   stats?.total,     '#185FA5', 'Total in system'],
          ['Bid it (80+)',     stats?.bid,       '#3B6D11', 'Auto-approved'],
          ['Pending review',  stats?.review,    '#854F0B', 'Need your decision'],
          ['Submitted bids',  stats?.submitted, '#534AB7', 'Awaiting decision'],
        ].map(([label, val, color, sub]) => (
          <div key={label} style={S.kpi}>
            <div style={S.kpiAccent(color)} />
            <div style={S.kpiLbl}>{label}</div>
            <div style={S.kpiVal(color)}>{val ?? '—'}</div>
            <div style={S.kpiSub}>{sub}</div>
          </div>
        ))}
      </div>

      {/* KPI Row 2 */}
      <div style={S.kpiGrid}>
        {[
          ['RFI responses',   stats?.rfi,  '#1D9E75', 'Submitted this month'],
          ['CO contacts',     stats?.co,   '#7F77DD', 'Across target agencies'],
          ['FAR alerts',      stats?.far,  '#D85A30', 'Unresolved'],
          ['Win rate',        winloss?.rate != null ? `${winloss.rate}%` : '—', '#C9A84C', winloss?.won > 0 ? `${winloss.won}W / ${winloss.lost}L` : 'No awards yet'],
        ].map(([label, val, color, sub]) => (
          <div key={label} style={S.kpi}>
            <div style={S.kpiAccent(color)} />
            <div style={S.kpiLbl}>{label}</div>
            <div style={S.kpiVal(color)}>{val ?? '—'}</div>
            <div style={S.kpiSub}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Pipeline table + Funnel */}
      <div style={S.grid2}>
        <div style={S.panel}>
          <div style={S.panelHdr}>
            <div style={S.panelTitle}>Active pipeline — top opportunities</div>
          </div>
          <table style={S.tbl}>
            <thead>
              <tr>
                <th style={S.th}>Opportunity</th>
                <th style={S.th}>Score</th>
                <th style={S.th}>Due</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {opps.length === 0 ? (
                <tr><td colSpan={4} style={{ ...S.td, color: 'var(--color-text-secondary)', textAlign: 'center', padding: '20px' }}>No opportunities yet — daily sweep will populate this</td></tr>
              ) : opps.map(o => (
                <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => o.sam_url && window.open(o.sam_url, '_blank')}>
                  <td style={S.td}>
                    <div style={{ fontWeight: 500, lineHeight: 1.3 }}>{(o.title||'').slice(0,45)}{o.title?.length > 45 ? '…' : ''}</div>
                    <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', marginTop: 2 }}>{(o.agency_name||'').slice(0,35)} · {o.naics_code}</div>
                  </td>
                  <td style={S.td}>{o.ai_score != null ? <span style={S.pill(o.ai_score)}>{o.ai_score}</span> : <span style={{ color: 'var(--color-text-tertiary)' }}>—</span>}</td>
                  <td style={{ ...S.td, whiteSpace: 'nowrap' }}>
                    {o.response_deadline ? (() => { const d = dueLabel(o.response_deadline); return <span style={{ fontSize: 10, color: d.color, fontWeight: 500 }}>{d.label}</span> })() : '—'}
                  </td>
                  <td style={S.td}><span style={S.tag(o.status === 'bid_approved' ? '#EAF3DE' : o.status === 'human_review' ? '#FAEEDA' : '#E6F1FB', o.status === 'bid_approved' ? '#27500A' : o.status === 'human_review' ? '#633806' : '#0C447C')}>{(o.status||'new').replace('_',' ')}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={S.panel}>
          <div style={S.panelHdr}><div style={S.panelTitle}>Opportunity funnel</div></div>
          {funnel.map((f, i) => (
            <div key={f.label} style={S.funnelRow}>
              <div style={S.funnelLbl}>{f.label}</div>
              <div style={S.funnelWrap}>
                <div style={S.funnelBar(f.pct, FUNNEL_COLORS[i])}>
                  {f.count > 0 && <span style={{ fontSize: 10, fontWeight: 500, color: '#fff' }}>{f.count}</span>}
                </div>
              </div>
              <div style={S.funnelPct}>{f.pct}%</div>
            </div>
          ))}
          {funnel.length === 0 && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', padding: '20px 0' }}>Funnel data loads after first pipeline run</div>}
        </div>
      </div>

      {/* CO Outreach + FAR Alerts */}
      <div style={S.grid2}>
        <div style={S.panel}>
          <div style={S.panelHdr}>
            <div style={S.panelTitle}>CO outreach — action required</div>
            <span style={{ ...S.tag('#FAEEDA', '#633806'), fontSize: 10 }}>{cos.filter(c => daysSince(c.next_contact_due) > 0).length} overdue</span>
          </div>
          {cos.length === 0
            ? <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>No COs tracked yet — add contacts to co_contacts table</div>
            : cos.map(c => {
              const d = dueLabel(c.next_contact_due)
              const initials = (c.full_name||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()
              const tierColors = [['#E6F1FB','#0C447C'], ['#EAF3DE','#27500A'], ['#FAEEDA','#633806']]
              const tc = tierColors[(c.tier||3) - 1] || tierColors[2]
              return (
                <div key={c.id} style={S.coRow}>
                  <div style={S.coInit(tc[0], tc[1])}>{initials}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 500 }}>{c.full_name}</div>
                    <div style={{ fontSize: 10, color: 'var(--color-text-secondary)' }}>{c.agency_name} · Tier {c.tier}</div>
                    {c.pre_sol_signals > 0 && <span style={{ fontSize: 9, color: '#A32D2D', fontWeight: 500 }}>🔥 {c.pre_sol_signals} signals</span>}
                  </div>
                  <div style={{ fontSize: 10, color: d.color, fontWeight: 500, flexShrink: 0 }}>{d.label}</div>
                </div>
              )
            })
          }
        </div>

        <div style={S.panel}>
          <div style={S.panelHdr}><div style={S.panelTitle}>FAR watch — active alerts</div></div>
          {far.length === 0
            ? <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>No active FAR alerts — system monitoring weekly</div>
            : far.map(f => (
              <div key={f.id} style={S.farRow}>
                <span style={S.tag(f.impact_level === 'high' ? '#FCEBEB' : '#FAEEDA', f.impact_level === 'high' ? '#A32D2D' : '#633806')}>{f.impact_level?.toUpperCase()}</span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500 }}>{(f.change_summary||'').slice(0,80)}</div>
                  <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    {f.parts_affected?.join(', ')} · {new Date(f.detected_at).toLocaleDateString()}
                  </div>
                  {f.action_required && <div style={{ fontSize: 10, color: '#A32D2D', marginTop: 2, fontWeight: 500 }}>Action: {f.action_required.slice(0,80)}</div>}
                </div>
              </div>
            ))
          }
        </div>
      </div>

      {/* Agent Status */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ ...S.panelHdr, marginBottom: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-primary)' }}>Agent system status</div>
        </div>
        <div style={S.grid3}>
          {agents.length === 0
            ? <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', gridColumn: '1/-1' }}>No agent runs yet — agents log here after first execution</div>
            : agents.map(a => {
              const ok = a.status === 'success'
              const colors = {
                sam_monitor: '#185FA5', usaspending_enricher: '#1D9E75', bid_scorer: '#534AB7',
                far_watch: '#D85A30', co_cadence: '#7F77DD', forecast_scanner: '#BA7517',
                rfi_workflow: '#1D9E75', naics_discovery: '#3B6D11', proposal_writer: '#C9A84C',
              }
              const c = colors[a.agent_name] || '#185FA5'
              return (
                <div key={a.agent_name} style={S.agentCard}>
                  <div style={S.agentName}>
                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: ok ? '#3B6D11' : '#BA7517', flexShrink: 0 }} />
                    {(a.agent_name||'').replace(/_/g,' ')}
                  </div>
                  <div style={S.agentMeta}>{a.started_at ? new Date(a.started_at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '—'}</div>
                  <div style={{ ...S.agentMeta, color: ok ? 'var(--color-text-secondary)' : '#BA7517', marginTop: 2 }}>{(a.run_summary||'').slice(0,60)}</div>
                  <div style={S.progWrap}><div style={S.progBar(c)} /></div>
                </div>
              )
            })
          }
        </div>
      </div>

      {/* NAICS + Human Gate Queue */}
      <div style={S.grid2}>
        <div style={S.panel}>
          <div style={S.panelHdr}><div style={S.panelTitle}>Active NAICS codes — {naics.length} monitored</div></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {naics.map(n => (
              <span key={n.code} style={{ ...S.tag('#E6F1FB', '#0C447C'), margin: '2px 0' }}>{n.code} · {n.label.slice(0,22)}</span>
            ))}
          </div>
          <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', marginTop: 10 }}>
            Edit global_config.json to add or remove codes · Changes take effect on next daily run
          </div>
        </div>

        <div style={S.panel}>
          <div style={S.panelHdr}>
            <div style={S.panelTitle}>Human gate queue</div>
            {gate.length > 0 && <span style={S.tag('#FCEBEB', '#A32D2D')}>{gate.length} pending</span>}
          </div>
          {gate.length === 0
            ? <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>No items pending — check your email for approve/watch/skip buttons</div>
            : gate.slice(0, 4).map(g => (
              <div key={g.id} style={{ padding: '7px 0', borderBottom: '0.5px solid var(--color-border-tertiary)' }}>
                <div style={{ fontSize: 11, fontWeight: 500 }}>Gate {g.gate_number}: {g.gate_name}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', marginTop: 2 }}>{(g.summary||'').slice(0,80)}</div>
                {g.approve_webhook && (
                  <div style={{ marginTop: 5, display: 'flex', gap: 5 }}>
                    <a href={g.approve_webhook} style={{ ...S.tag('#EAF3DE', '#27500A'), textDecoration: 'none' }}>Approve</a>
                    {g.watch_webhook && <a href={g.watch_webhook} style={{ ...S.tag('#FAEEDA', '#633806'), textDecoration: 'none' }}>Watch</a>}
                    {g.reject_webhook && <a href={g.reject_webhook} style={{ ...S.tag('#FCEBEB', '#A32D2D'), textDecoration: 'none' }}>Skip</a>}
                  </div>
                )}
              </div>
            ))
          }
        </div>
      </div>

      <div style={{ fontSize: 10, color: 'var(--color-text-tertiary)', textAlign: 'center', marginTop: 8 }}>
        OVA Services AIOS · Live data from Supabase · Auto-refreshes every 5 minutes · Houston TX
      </div>

    </div>
  )
}
