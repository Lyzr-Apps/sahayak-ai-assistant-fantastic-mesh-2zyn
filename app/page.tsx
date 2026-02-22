'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  FiHome, FiMessageSquare, FiCheckCircle, FiShield, FiUpload,
  FiBarChart2, FiSend, FiMenu, FiX, FiChevronDown, FiAlertTriangle,
  FiFileText, FiArrowRight, FiUser, FiSearch, FiClock, FiAward,
  FiMapPin, FiPlus, FiMinus, FiInfo, FiCheck, FiXCircle,
  FiGlobe, FiPercent, FiTrash2
} from 'react-icons/fi'

/* ───────────── AGENT IDS ───────────── */
const ORCHESTRATOR_AGENT_ID = '699aa9f3475732710b060c05'
const ELIGIBILITY_AGENT_ID = '699aa9dbadf9a88c8206a7a2'
const SCAM_DETECTOR_AGENT_ID = '699aa9dc7984fa1c3c4991b3'
const DOCUMENT_READINESS_AGENT_ID = '699aa9dc6b741ba976f4aa14'
const SCHEME_COMPARISON_AGENT_ID = '699aa9dd6b741ba976f4aa16'

/* ───────────── CONSTANTS ───────────── */
const indianStates = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
  'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
  'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab',
  'Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal','Delhi','Jammu & Kashmir','Ladakh'
]

const trendingSchemes = [
  { name: 'PM Kisan Samman Nidhi', amount: 'Rs. 6,000/year', category: 'Agriculture' },
  { name: 'Ayushman Bharat', amount: 'Rs. 5,00,000/year', category: 'Health' },
  { name: 'PM Awas Yojana', amount: 'Rs. 2,50,000', category: 'Housing' },
  { name: 'Sukanya Samriddhi Yojana', amount: '7.6% interest', category: 'Education' },
  { name: 'MGNREGA', amount: 'Rs. 292/day', category: 'Employment' },
  { name: 'PM Fasal Bima Yojana', amount: 'Crop Insurance', category: 'Agriculture' },
]

const catColor: Record<string, string> = {
  Agriculture: 'bg-green-100 text-green-800',
  Health: 'bg-red-100 text-red-800',
  Housing: 'bg-blue-100 text-blue-800',
  Education: 'bg-purple-100 text-purple-800',
  Employment: 'bg-yellow-100 text-yellow-800',
}

const navItems = [
  { key: 'dashboard', label: 'Dashboard', icon: FiHome },
  { key: 'chat', label: 'Chat', icon: FiMessageSquare },
  { key: 'eligibility', label: 'Check Eligibility', icon: FiCheckCircle },
  { key: 'scam', label: 'Verify Scheme', icon: FiShield },
  { key: 'documents', label: 'Upload Documents', icon: FiUpload },
  { key: 'comparison', label: 'Compare Schemes', icon: FiBarChart2 },
]

const greetings: Record<string, string> = {
  en: 'Welcome to Sahayak',
  hi: 'Sahayak mein aapka swagat hai',
  te: 'Sahayak ki swagatham',
}

const steps = ['Eligible', 'Applied', 'Approved', 'Received']

/* ───────────── TYPES ───────────── */
interface ChatMsg { role: 'user' | 'assistant'; content: string; data?: any; ts: string }

/* ───────────── HELPERS ───────────── */
function parseAgentResponse(result: any) {
  if (!result?.success) return null
  let data = result?.response?.result
  if (!data && result?.raw_response) data = parseLLMJson(result.raw_response)
  if (!data) return null
  if (typeof data === 'string') data = parseLLMJson(data)
  if (data?.response_data && typeof data.response_data === 'string') {
    try { data.parsed_response_data = parseLLMJson(data.response_data) } catch { data.parsed_response_data = null }
  }
  return data
}

/* ───────────── SMALL COMPONENTS ───────────── */
function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-[hsl(var(--muted))] rounded ${className}`} />
}

function CardSkeleton() {
  return (
    <div className="bg-[hsl(var(--card))] rounded-lg shadow-sm border border-[hsl(var(--border))]/20 p-6 space-y-3">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  )
}

function CircularProgress({ pct }: { pct: number }) {
  const r = 50, c = 2 * Math.PI * r
  const off = c - (pct / 100) * c
  const col = pct >= 80 ? '#16a34a' : pct >= 50 ? '#ca8a04' : '#dc2626'
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="130" height="130" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={col} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 60 60)"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      </svg>
      <span className="absolute text-2xl font-bold" style={{ color: col }}>{pct}%</span>
    </div>
  )
}

function ConfBadge({ score }: { score: number }) {
  const bg = score >= 80 ? 'bg-green-100 text-green-800' : score >= 50 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${bg}`}><FiPercent className="w-3 h-3" />{score}%</span>
}

function Spinner() {
  return <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
}

/* ════════════════════════════════════════════════ */
/* ───────────── MAIN APP ───────────── */
/* ════════════════════════════════════════════════ */
export default function SahayakApp() {
  const [section, setSection] = useState('dashboard')
  const [sidebar, setSidebar] = useState(false)
  const [language, setLanguage] = useState('en')

  /* ── Chat ── */
  const [msgs, setMsgs] = useState<ChatMsg[]>([])
  const [chatIn, setChatIn] = useState('')
  const [chatLoad, setChatLoad] = useState(false)
  const chatEnd = useRef<HTMLDivElement>(null)

  /* ── Eligibility ── */
  const [ef, setEf] = useState({ age: '', income: '', gender: '', state: '', occupation: '' })
  const [eLoad, setELoad] = useState(false)
  const [eRes, setERes] = useState<any>(null)
  const [eErr, setEErr] = useState('')
  const [expIdx, setExpIdx] = useState<number | null>(null)

  /* ── Scam ── */
  const [scamIn, setScamIn] = useState('')
  const [scLoad, setScLoad] = useState(false)
  const [scRes, setScRes] = useState<any>(null)
  const [scErr, setScErr] = useState('')

  /* ── Documents ── */
  const [docFiles, setDocFiles] = useState<File[]>([])
  const [docTarget, setDocTarget] = useState('')
  const [docLoad, setDocLoad] = useState(false)
  const [docRes, setDocRes] = useState<any>(null)
  const [docErr, setDocErr] = useState('')
  const [dragOver, setDragOver] = useState(false)

  /* ── Comparison ── */
  const [cmpNames, setCmpNames] = useState(['', ''])
  const [cmpLoad, setCmpLoad] = useState(false)
  const [cmpRes, setCmpRes] = useState<any>(null)
  const [cmpErr, setCmpErr] = useState('')

  const [curStep] = useState(1)

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])
  const go = useCallback((s: string) => { setSection(s); setSidebar(false) }, [])

  /* ── Handlers ── */
  const sendChat = async () => {
    if (!chatIn.trim() || chatLoad) return
    const um: ChatMsg = { role: 'user', content: chatIn.trim(), ts: new Date().toISOString() }
    setMsgs(p => [...p, um])
    const m = chatIn.trim(); setChatIn(''); setChatLoad(true)
    try {
      const r = await callAIAgent(m, ORCHESTRATOR_AGENT_ID)
      const d = parseAgentResponse(r)
      let content = ''
      let pd = null
      if (d) {
        content = d.translated_response || d.summary || ''
        pd = d.parsed_response_data || null
        if (!content && d.response_data) content = typeof d.response_data === 'string' ? d.response_data : JSON.stringify(d.response_data)
      }
      if (!content) content = r?.response?.message || 'I received your query but could not generate a response. Please try again.'
      setMsgs(p => [...p, { role: 'assistant', content, data: pd || d, ts: new Date().toISOString() }])
    } catch {
      setMsgs(p => [...p, { role: 'assistant', content: 'An error occurred. Please try again.', ts: new Date().toISOString() }])
    } finally { setChatLoad(false) }
  }

  const checkElig = async () => {
    if (!ef.age || !ef.income || !ef.gender || !ef.state || !ef.occupation) { setEErr('Please fill in all fields.'); return }
    setEErr(''); setERes(null); setELoad(true)
    const msg = `Check my eligibility for government schemes. Profile: Age: ${ef.age}, Annual Income: Rs. ${ef.income}, Gender: ${ef.gender}, State: ${ef.state}, Occupation: ${ef.occupation}`
    try {
      const r = await callAIAgent(msg, ELIGIBILITY_AGENT_ID)
      const d = parseAgentResponse(r)
      if (d) {
        const sc = Array.isArray(d.eligible_schemes) ? d.eligible_schemes : []
        setERes({ schemes: sc, summary: d.summary || '', total: typeof d.total_eligible === 'number' ? d.total_eligible : sc.length })
      } else setEErr('Could not parse results. Please try again.')
    } catch { setEErr('An error occurred. Please try again.') }
    finally { setELoad(false) }
  }

  const checkScam = async () => {
    if (!scamIn.trim()) { setScErr('Please enter a scheme name.'); return }
    setScErr(''); setScRes(null); setScLoad(true)
    try {
      const r = await callAIAgent(`Verify if this scheme is genuine or fake: ${scamIn.trim()}`, SCAM_DETECTOR_AGENT_ID)
      const d = parseAgentResponse(r)
      if (d) {
        setScRes({
          scheme_name: d.scheme_name || scamIn.trim(),
          classification: d.classification || 'Unknown',
          confidence: typeof d.confidence === 'number' ? d.confidence : 0,
          reasoning: d.reasoning || '',
          red_flags: Array.isArray(d.red_flags) ? d.red_flags : [],
          safety_tips: Array.isArray(d.safety_tips) ? d.safety_tips : [],
          official_scheme_match: d.official_scheme_match || '',
          summary: d.summary || '',
        })
      } else setScErr('Could not verify. Please try again.')
    } catch { setScErr('An error occurred. Please try again.') }
    finally { setScLoad(false) }
  }

  const analyzeDocs = async () => {
    if (docFiles.length === 0) { setDocErr('Please upload at least one document.'); return }
    setDocErr(''); setDocRes(null); setDocLoad(true)
    try {
      const up = await uploadFiles(docFiles)
      const names = docFiles.map(f => f.name).join(', ')
      const msg = `Analyze these documents for government scheme readiness: ${names}. ${docTarget ? `Target scheme: ${docTarget}` : 'Check for all eligible schemes.'}`
      const r = await callAIAgent(msg, DOCUMENT_READINESS_AGENT_ID, { assets: up.success ? up.asset_ids : undefined })
      const d = parseAgentResponse(r)
      if (d) {
        setDocRes({
          readiness_percentage: typeof d.readiness_percentage === 'number' ? d.readiness_percentage : 0,
          detected_documents: Array.isArray(d.detected_documents) ? d.detected_documents : [],
          missing_documents: Array.isArray(d.missing_documents) ? d.missing_documents : [],
          target_scheme: d.target_scheme || '',
          summary: d.summary || '',
        })
      } else setDocErr('Could not analyze documents. Please try again.')
    } catch { setDocErr('An error occurred. Please try again.') }
    finally { setDocLoad(false) }
  }

  const compare = async () => {
    const valid = cmpNames.filter(s => s.trim())
    if (valid.length < 2) { setCmpErr('Enter at least 2 scheme names.'); return }
    setCmpErr(''); setCmpRes(null); setCmpLoad(true)
    try {
      const r = await callAIAgent(`Compare these government schemes: ${valid.join(', ')}`, SCHEME_COMPARISON_AGENT_ID)
      const d = parseAgentResponse(r)
      if (d) {
        setCmpRes({
          schemes: Array.isArray(d.schemes) ? d.schemes : [],
          summary: d.comparison_summary || '',
          recommendation: d.recommendation || '',
        })
      } else setCmpErr('Could not compare. Please try again.')
    } catch { setCmpErr('An error occurred. Please try again.') }
    finally { setCmpLoad(false) }
  }

  /* ── File handlers ── */
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragOver(true) }
  const onDragLeave = () => setDragOver(false)
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); setDragOver(false); setDocFiles(p => [...p, ...Array.from(e.dataTransfer.files)]) }
  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files) setDocFiles(p => [...p, ...Array.from(e.target.files!)]) }
  const rmFile = (i: number) => setDocFiles(p => p.filter((_, idx) => idx !== i))

  /* helper for scam classification colors */
  const isGenuine = (c: string) => c.toLowerCase() === 'genuine'
  const isSuspicious = (c: string) => c.toLowerCase() === 'suspicious'

  // ═══════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════
  return (
    <div className="flex h-screen overflow-hidden bg-[hsl(var(--background))]">
      {/* Overlay */}
      {sidebar && <div className="fixed inset-0 bg-black/30 z-40 md:hidden" onClick={() => setSidebar(false)} />}

      {/* ── SIDEBAR ── */}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))] transform transition-transform duration-300 ${sidebar ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 flex flex-col`}>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[hsl(var(--sidebar-border))]">
          <div className="w-9 h-9 rounded-lg bg-[hsl(var(--sidebar-primary))] flex items-center justify-center">
            <FiShield className="w-5 h-5 text-[hsl(var(--sidebar-primary-foreground))]" />
          </div>
          <span className="text-xl font-bold text-[hsl(var(--sidebar-foreground))] tracking-wide" style={{ fontFamily: 'Georgia, serif' }}>Sahayak</span>
          <button className="ml-auto md:hidden text-[hsl(var(--sidebar-foreground))]" onClick={() => setSidebar(false)}><FiX className="w-5 h-5" /></button>
        </div>
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map(it => {
            const act = section === it.key
            return (
              <button key={it.key} onClick={() => go(it.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${act ? 'bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))] shadow-sm' : 'text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]'}`}>
                <it.icon className="w-[18px] h-[18px] flex-shrink-0" />{it.label}
              </button>
            )
          })}
        </nav>
        <div className="p-4 border-t border-[hsl(var(--sidebar-border))]">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Sahayak v1.0</p>
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Government Scheme Assistant</p>
        </div>
      </aside>

      {/* ── MAIN COLUMN ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[hsl(var(--background))]/95 backdrop-blur border-b border-[hsl(var(--border))]/20 px-4 md:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button className="md:hidden text-[hsl(var(--foreground))]" onClick={() => setSidebar(true)}><FiMenu className="w-5 h-5" /></button>
              <h1 className="text-lg font-bold text-[hsl(var(--foreground))] md:hidden" style={{ fontFamily: 'Georgia, serif' }}>Sahayak</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <select value={language} onChange={e => setLanguage(e.target.value)}
                  className="appearance-none bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] text-sm rounded-lg pl-3 pr-8 py-2 border border-[hsl(var(--border))]/20 focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none cursor-pointer">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="te">Telugu</option>
                </select>
                <FiGlobe className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] pointer-events-none" />
              </div>
              <div className="w-9 h-9 rounded-full bg-[hsl(var(--primary))] flex items-center justify-center">
                <FiUser className="w-4 h-4 text-[hsl(var(--primary-foreground))]" />
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto pb-20 md:pb-4">

          {/* ═══════ DASHBOARD ═══════ */}
          {section === 'dashboard' && (
            <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
              {/* Welcome */}
              <div className="bg-[hsl(var(--primary))] rounded-xl p-6 text-[hsl(var(--primary-foreground))]">
                <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: 'Georgia, serif' }}>{greetings[language] || greetings.en}</h2>
                <p className="opacity-90 text-sm">Your one-stop assistant for discovering government schemes, verifying their authenticity, and tracking your applications.</p>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {([
                  { k: 'eligibility', ic: FiCheckCircle, l: 'Check Eligibility', d: 'Find schemes for you' },
                  { k: 'scam', ic: FiShield, l: 'Verify Scheme', d: 'Check authenticity' },
                  { k: 'documents', ic: FiUpload, l: 'Upload Documents', d: 'Check readiness' },
                  { k: 'comparison', ic: FiBarChart2, l: 'Compare Schemes', d: 'Side-by-side view' },
                ] as const).map(a => (
                  <button key={a.k} onClick={() => go(a.k)} className="bg-[hsl(var(--card))] rounded-xl p-4 border border-[hsl(var(--border))]/20 shadow-sm hover:shadow-md transition-all text-left group">
                    <div className="w-10 h-10 rounded-lg bg-[hsl(var(--primary))]/10 flex items-center justify-center mb-3 group-hover:bg-[hsl(var(--primary))]/20 transition-colors">
                      <a.ic className="w-5 h-5 text-[hsl(var(--primary))]" />
                    </div>
                    <p className="font-semibold text-sm text-[hsl(var(--card-foreground))]">{a.l}</p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{a.d}</p>
                  </button>
                ))}
              </div>

              {/* Progress Tracker */}
              <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm">
                <h3 className="font-bold text-[hsl(var(--card-foreground))] mb-4" style={{ fontFamily: 'Georgia, serif' }}>Your Application Progress</h3>
                <div className="flex items-center justify-between relative">
                  {steps.map((s, i) => (
                    <div key={s} className="flex flex-col items-center z-10 flex-1">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${i <= curStep ? 'bg-[hsl(var(--primary))] border-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'bg-[hsl(var(--muted))] border-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]'}`}>
                        {i < curStep ? <FiCheck className="w-5 h-5" /> : i + 1}
                      </div>
                      <span className={`text-xs mt-2 font-medium ${i <= curStep ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>{s}</span>
                    </div>
                  ))}
                  <div className="absolute top-5 left-[12%] right-[12%] h-0.5 bg-[hsl(var(--muted))]">
                    <div className="h-full bg-[hsl(var(--primary))] transition-all" style={{ width: `${(curStep / (steps.length - 1)) * 100}%` }} />
                  </div>
                </div>
              </div>

              {/* Trending Schemes */}
              <div>
                <h3 className="font-bold text-[hsl(var(--foreground))] mb-3" style={{ fontFamily: 'Georgia, serif' }}>Trending Schemes</h3>
                <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                  {trendingSchemes.map((ts, i) => (
                    <div key={i} className="flex-shrink-0 w-64 bg-[hsl(var(--card))] rounded-xl p-4 border border-[hsl(var(--border))]/20 shadow-sm">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mb-2 ${catColor[ts.category] || 'bg-gray-100 text-gray-800'}`}>{ts.category}</span>
                      <h4 className="font-semibold text-sm text-[hsl(var(--card-foreground))] mb-1">{ts.name}</h4>
                      <p className="text-sm font-bold text-[hsl(var(--primary))] mb-3">{ts.amount}</p>
                      <button onClick={() => go('eligibility')} className="text-xs font-medium text-[hsl(var(--primary))] hover:underline flex items-center gap-1">Check Eligibility <FiArrowRight className="w-3 h-3" /></button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Analytics */}
              <div>
                <h3 className="font-bold text-[hsl(var(--foreground))] mb-3" style={{ fontFamily: 'Georgia, serif' }}>Platform Analytics</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  {[
                    { l: 'Total Users', v: '1,24,500', ic: FiUser, c: 'text-blue-600' },
                    { l: 'Eligible Not Applied', v: '45,230', ic: FiAlertTriangle, c: 'text-amber-600' },
                    { l: 'Schemes Available', v: '350+', ic: FiAward, c: 'text-green-600' },
                  ].map((st, i) => (
                    <div key={i} className="bg-[hsl(var(--card))] rounded-xl p-5 border border-[hsl(var(--border))]/20 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[hsl(var(--secondary))] flex items-center justify-center"><st.ic className={`w-5 h-5 ${st.c}`} /></div>
                        <div><p className="text-2xl font-bold text-[hsl(var(--card-foreground))]">{st.v}</p><p className="text-xs text-[hsl(var(--muted-foreground))]">{st.l}</p></div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-[hsl(var(--card))] rounded-xl p-5 border border-[hsl(var(--border))]/20 shadow-sm">
                  <h4 className="font-semibold text-sm text-[hsl(var(--card-foreground))] mb-4">Scheme Distribution</h4>
                  <div className="space-y-3">
                    {[
                      { l: 'Agriculture', p: 35, c: 'bg-green-500' },
                      { l: 'Education', p: 25, c: 'bg-purple-500' },
                      { l: 'Health', p: 20, c: 'bg-red-500' },
                      { l: 'Housing', p: 12, c: 'bg-blue-500' },
                      { l: 'Other', p: 8, c: 'bg-gray-400' },
                    ].map(it => (
                      <div key={it.l} className="flex items-center gap-3">
                        <span className="text-xs text-[hsl(var(--muted-foreground))] w-20">{it.l}</span>
                        <div className="flex-1 h-3 bg-[hsl(var(--muted))] rounded-full overflow-hidden"><div className={`h-full rounded-full ${it.c}`} style={{ width: `${it.p}%` }} /></div>
                        <span className="text-xs font-medium text-[hsl(var(--card-foreground))] w-10 text-right">{it.p}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════ CHAT ═══════ */}
          {section === 'chat' && (
            <div className="flex flex-col h-full">
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 max-w-4xl mx-auto w-full">
                {msgs.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-20">
                    <div className="w-16 h-16 rounded-2xl bg-[hsl(var(--primary))]/10 flex items-center justify-center mb-4"><FiMessageSquare className="w-8 h-8 text-[hsl(var(--primary))]" /></div>
                    <h3 className="text-lg font-bold text-[hsl(var(--foreground))] mb-2" style={{ fontFamily: 'Georgia, serif' }}>Start a Conversation</h3>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-md">Ask about government schemes, check eligibility, verify a scheme, or get help with your application.</p>
                    <div className="flex flex-wrap gap-2 mt-4 justify-center">
                      {['Am I eligible for PM Kisan?', 'Is PM Awas Yojana real?', 'I just lost my job, what schemes can help?'].map(q => (
                        <button key={q} onClick={() => setChatIn(q)} className="text-xs bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] rounded-full px-3 py-1.5 hover:bg-[hsl(var(--muted))] transition-colors">{q}</button>
                      ))}
                    </div>
                  </div>
                )}
                {msgs.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-br-md' : 'bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))] border border-[hsl(var(--border))]/20 rounded-bl-md shadow-sm'}`}>
                      <div className="whitespace-pre-wrap">{m.content}</div>
                      {m.data && m.role === 'assistant' && (
                        <div className="mt-2 pt-2 border-t border-current/10 text-xs opacity-80">
                          {m.data.intent && <span className="inline-block bg-current/10 rounded px-2 py-0.5 mr-2">Intent: {m.data.intent}</span>}
                          {m.data.routed_to && <span className="inline-block bg-current/10 rounded px-2 py-0.5">Routed to: {m.data.routed_to}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoad && (
                  <div className="flex justify-start">
                    <div className="bg-[hsl(var(--card))] rounded-2xl rounded-bl-md px-4 py-3 border border-[hsl(var(--border))]/20 shadow-sm">
                      <div className="flex gap-1.5">
                        <span className="w-2 h-2 bg-[hsl(var(--muted-foreground))] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-[hsl(var(--muted-foreground))] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-[hsl(var(--muted-foreground))] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEnd} />
              </div>
              <div className="border-t border-[hsl(var(--border))]/20 bg-[hsl(var(--background))]/95 backdrop-blur p-4">
                <div className="max-w-4xl mx-auto flex gap-2">
                  <input type="text" value={chatIn} onChange={e => setChatIn(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChat()}
                    placeholder="Ask about government schemes..."
                    className="flex-1 bg-[hsl(var(--card))] border border-[hsl(var(--input))] rounded-xl px-4 py-3 text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                  <button onClick={sendChat} disabled={chatLoad || !chatIn.trim()}
                    className="bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-xl px-4 py-3 hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                    <FiSend className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═══════ ELIGIBILITY ═══════ */}
          {section === 'eligibility' && (
            <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[hsl(var(--foreground))] mb-1" style={{ fontFamily: 'Georgia, serif' }}>Check Your Eligibility</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">Enter your details to discover government schemes you qualify for.</p>
              </div>
              <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Age</label>
                    <input type="number" value={ef.age} onChange={e => setEf(p => ({ ...p, age: e.target.value }))} placeholder="Enter your age"
                      className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Annual Income (Rs.)</label>
                    <input type="number" value={ef.income} onChange={e => setEf(p => ({ ...p, income: e.target.value }))} placeholder="e.g., 150000"
                      className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Gender</label>
                    <select value={ef.gender} onChange={e => setEf(p => ({ ...p, gender: e.target.value }))}
                      className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none">
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">State</label>
                    <select value={ef.state} onChange={e => setEf(p => ({ ...p, state: e.target.value }))}
                      className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none">
                      <option value="">Select state</option>
                      {indianStates.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Occupation</label>
                    <input type="text" value={ef.occupation} onChange={e => setEf(p => ({ ...p, occupation: e.target.value }))} placeholder="e.g., Farmer, Teacher, Student"
                      className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                  </div>
                </div>
                {eErr && <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg p-3"><FiAlertTriangle className="w-4 h-4 flex-shrink-0" />{eErr}</div>}
                <button onClick={checkElig} disabled={eLoad}
                  className="w-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-lg px-6 py-3 font-medium hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {eLoad ? <><Spinner /> Checking...</> : <><FiSearch className="w-4 h-4" /> Check Now</>}
                </button>
              </div>
              {eLoad && <div className="space-y-3"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>}
              {eRes && !eLoad && (
                <div className="space-y-4">
                  <h3 className="font-bold text-[hsl(var(--foreground))]" style={{ fontFamily: 'Georgia, serif' }}>Eligible Schemes ({eRes.total})</h3>
                  {eRes.summary && <p className="text-sm text-[hsl(var(--muted-foreground))] bg-[hsl(var(--secondary))] rounded-lg p-3">{eRes.summary}</p>}
                  {eRes.schemes.length === 0 ? (
                    <div className="bg-[hsl(var(--card))] rounded-xl p-8 border border-[hsl(var(--border))]/20 shadow-sm text-center">
                      <FiInfo className="w-10 h-10 text-[hsl(var(--muted-foreground))] mx-auto mb-3" />
                      <p className="text-[hsl(var(--muted-foreground))]">No schemes found - try adjusting your profile.</p>
                    </div>
                  ) : eRes.schemes.map((sc: any, i: number) => (
                    <div key={i} className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))]/20 shadow-sm overflow-hidden">
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <h4 className="font-bold text-[hsl(var(--card-foreground))]">{sc.scheme_name}</h4>
                          <ConfBadge score={sc.confidence_score} />
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-sm font-semibold text-[hsl(var(--primary))]">{sc.benefit_amount}</span>
                          {sc.category && <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${catColor[sc.category] || 'bg-gray-100 text-gray-800'}`}>{sc.category}</span>}
                        </div>
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">{sc.eligibility_reason}</p>
                        {Array.isArray(sc.required_documents) && sc.required_documents.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {sc.required_documents.map((d: string, di: number) => (
                              <span key={di} className="text-xs bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] rounded px-2 py-0.5"><FiFileText className="inline w-3 h-3 mr-1" />{d}</span>
                            ))}
                          </div>
                        )}
                        <button onClick={() => setExpIdx(expIdx === i ? null : i)} className="mt-3 text-xs text-[hsl(var(--primary))] font-medium flex items-center gap-1 hover:underline">
                          {expIdx === i ? 'Hide Details' : 'View Application Process'} <FiChevronDown className={`w-3 h-3 transition-transform ${expIdx === i ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                      {expIdx === i && sc.application_process && (
                        <div className="px-5 pb-5"><div className="bg-[hsl(var(--secondary))] rounded-lg p-4 text-sm text-[hsl(var(--secondary-foreground))]"><p className="font-medium mb-1">Application Process:</p><p>{sc.application_process}</p></div></div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══════ SCAM CHECK ═══════ */}
          {section === 'scam' && (
            <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[hsl(var(--foreground))] mb-1" style={{ fontFamily: 'Georgia, serif' }}>Verify Scheme Authenticity</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">Enter a scheme name to check if it is genuine, suspicious, or fake.</p>
              </div>
              <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Scheme Name</label>
                  <input type="text" value={scamIn} onChange={e => setScamIn(e.target.value)} onKeyDown={e => e.key === 'Enter' && checkScam()}
                    placeholder="e.g., PM Kisan Samman Nidhi"
                    className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                </div>
                {scErr && <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg p-3"><FiAlertTriangle className="w-4 h-4 flex-shrink-0" />{scErr}</div>}
                <button onClick={checkScam} disabled={scLoad}
                  className="w-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-lg px-6 py-3 font-medium hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {scLoad ? <><Spinner /> Verifying...</> : <><FiShield className="w-4 h-4" /> Verify Scheme</>}
                </button>
              </div>
              {scLoad && <CardSkeleton />}
              {scRes && !scLoad && (
                <div className="space-y-4">
                  {/* Classification */}
                  <div className={`rounded-xl p-6 text-center ${isGenuine(scRes.classification) ? 'bg-green-50 border border-green-200' : isSuspicious(scRes.classification) ? 'bg-amber-50 border border-amber-200' : 'bg-red-50 border border-red-200'}`}>
                    <div className={`w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center ${isGenuine(scRes.classification) ? 'bg-green-100' : isSuspicious(scRes.classification) ? 'bg-amber-100' : 'bg-red-100'}`}>
                      {isGenuine(scRes.classification) && <FiCheckCircle className="w-8 h-8 text-green-600" />}
                      {isSuspicious(scRes.classification) && <FiAlertTriangle className="w-8 h-8 text-amber-600" />}
                      {!isGenuine(scRes.classification) && !isSuspicious(scRes.classification) && <FiXCircle className="w-8 h-8 text-red-600" />}
                    </div>
                    <h3 className="text-xl font-bold mb-1">{scRes.scheme_name}</h3>
                    <span className={`inline-block px-4 py-1 rounded-full text-sm font-bold ${isGenuine(scRes.classification) ? 'bg-green-200 text-green-800' : isSuspicious(scRes.classification) ? 'bg-amber-200 text-amber-800' : 'bg-red-200 text-red-800'}`}>
                      {scRes.classification.toUpperCase()}
                    </span>
                    <div className="mt-4 max-w-xs mx-auto">
                      <div className="flex justify-between text-xs mb-1"><span className="text-[hsl(var(--muted-foreground))]">Confidence</span><span className="font-medium">{scRes.confidence}%</span></div>
                      <div className="h-2 bg-[hsl(var(--muted))] rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${isGenuine(scRes.classification) ? 'bg-green-500' : isSuspicious(scRes.classification) ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${scRes.confidence}%` }} />
                      </div>
                    </div>
                  </div>
                  {/* Reasoning */}
                  <div className="bg-[hsl(var(--card))] rounded-xl p-5 border border-[hsl(var(--border))]/20 shadow-sm">
                    <h4 className="font-semibold text-sm text-[hsl(var(--card-foreground))] mb-2 flex items-center gap-2"><FiInfo className="w-4 h-4" /> Analysis</h4>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">{scRes.reasoning}</p>
                  </div>
                  {/* Red Flags */}
                  {Array.isArray(scRes.red_flags) && scRes.red_flags.length > 0 && (
                    <div className="bg-red-50 rounded-xl p-5 border border-red-100">
                      <h4 className="font-semibold text-sm text-red-800 mb-2 flex items-center gap-2"><FiAlertTriangle className="w-4 h-4" /> Red Flags</h4>
                      <ul className="space-y-1.5">
                        {scRes.red_flags.map((f: string, i: number) => <li key={i} className="text-sm text-red-700 flex items-start gap-2"><FiXCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{f}</li>)}
                      </ul>
                    </div>
                  )}
                  {/* Safety Tips */}
                  {Array.isArray(scRes.safety_tips) && scRes.safety_tips.length > 0 && (
                    <div className="bg-blue-50 rounded-xl p-5 border border-blue-100">
                      <h4 className="font-semibold text-sm text-blue-800 mb-2 flex items-center gap-2"><FiShield className="w-4 h-4" /> Safety Tips</h4>
                      <ul className="space-y-1.5">
                        {scRes.safety_tips.map((t: string, i: number) => <li key={i} className="text-sm text-blue-700 flex items-start gap-2"><FiCheck className="w-4 h-4 flex-shrink-0 mt-0.5" />{t}</li>)}
                      </ul>
                    </div>
                  )}
                  {scRes.official_scheme_match && (
                    <div className="bg-[hsl(var(--secondary))] rounded-xl p-4 text-sm">
                      <span className="font-medium text-[hsl(var(--secondary-foreground))]">Official Match: </span>
                      <span className="text-[hsl(var(--muted-foreground))]">{scRes.official_scheme_match}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══════ DOCUMENTS ═══════ */}
          {section === 'documents' && (
            <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[hsl(var(--foreground))] mb-1" style={{ fontFamily: 'Georgia, serif' }}>Document Readiness Check</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">Upload your documents to check which ones are ready and what is missing for scheme applications.</p>
              </div>
              <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm space-y-4">
                {/* Dropzone */}
                <div onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} onClick={() => document.getElementById('file-input')?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${dragOver ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/5' : 'border-[hsl(var(--input))] hover:border-[hsl(var(--primary))]/50'}`}>
                  <FiUpload className="w-10 h-10 text-[hsl(var(--muted-foreground))] mx-auto mb-3" />
                  <p className="font-medium text-sm text-[hsl(var(--card-foreground))]">Drag & Drop or Click to Upload</p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">Supports PDF, JPG, PNG</p>
                  <input id="file-input" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={onFileSelect} className="hidden" />
                </div>
                {/* File List */}
                {docFiles.length > 0 && (
                  <div className="space-y-2">
                    {docFiles.map((f, i) => (
                      <div key={i} className="flex items-center justify-between bg-[hsl(var(--secondary))] rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FiFileText className="w-4 h-4 text-[hsl(var(--primary))] flex-shrink-0" />
                          <span className="text-sm text-[hsl(var(--secondary-foreground))] truncate">{f.name}</span>
                          <span className="text-xs text-[hsl(var(--muted-foreground))]">({(f.size / 1024).toFixed(1)} KB)</span>
                        </div>
                        <button onClick={() => rmFile(i)} className="text-[hsl(var(--muted-foreground))] hover:text-red-500 flex-shrink-0"><FiTrash2 className="w-4 h-4" /></button>
                      </div>
                    ))}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--card-foreground))] mb-1.5">Target Scheme (Optional)</label>
                  <input type="text" value={docTarget} onChange={e => setDocTarget(e.target.value)} placeholder="e.g., PM Awas Yojana"
                    className="w-full bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                </div>
                {docErr && <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg p-3"><FiAlertTriangle className="w-4 h-4 flex-shrink-0" />{docErr}</div>}
                <button onClick={analyzeDocs} disabled={docLoad}
                  className="w-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-lg px-6 py-3 font-medium hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {docLoad ? <><Spinner /> Analyzing...</> : <><FiSearch className="w-4 h-4" /> Analyze Documents</>}
                </button>
              </div>
              {docLoad && <div className="space-y-3"><CardSkeleton /><CardSkeleton /></div>}
              {docRes && !docLoad && (
                <div className="space-y-4">
                  <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm flex flex-col md:flex-row items-center gap-6">
                    <CircularProgress pct={docRes.readiness_percentage} />
                    <div className="text-center md:text-left">
                      <h3 className="text-lg font-bold text-[hsl(var(--card-foreground))]" style={{ fontFamily: 'Georgia, serif' }}>Document Readiness</h3>
                      {docRes.target_scheme && <p className="text-sm text-[hsl(var(--primary))] font-medium">For: {docRes.target_scheme}</p>}
                      <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">{docRes.summary}</p>
                    </div>
                  </div>
                  {Array.isArray(docRes.detected_documents) && docRes.detected_documents.length > 0 && (
                    <div className="bg-[hsl(var(--card))] rounded-xl p-5 border border-[hsl(var(--border))]/20 shadow-sm">
                      <h4 className="font-semibold text-sm text-[hsl(var(--card-foreground))] mb-3 flex items-center gap-2"><FiFileText className="w-4 h-4" /> Detected Documents</h4>
                      <div className="space-y-2">
                        {docRes.detected_documents.map((doc: any, i: number) => (
                          <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-[hsl(var(--secondary))]">
                            {(doc.status || '').toLowerCase().includes('available') || (doc.status || '').toLowerCase().includes('detected')
                              ? <FiCheck className="w-5 h-5 text-green-600 flex-shrink-0" />
                              : <FiXCircle className="w-5 h-5 text-red-500 flex-shrink-0" />}
                            <div>
                              <p className="text-sm font-medium text-[hsl(var(--secondary-foreground))]">{doc.document_name}</p>
                              {doc.notes && <p className="text-xs text-[hsl(var(--muted-foreground))]">{doc.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {Array.isArray(docRes.missing_documents) && docRes.missing_documents.length > 0 && (
                    <div className="bg-amber-50 rounded-xl p-5 border border-amber-100">
                      <h4 className="font-semibold text-sm text-amber-800 mb-3 flex items-center gap-2"><FiAlertTriangle className="w-4 h-4" /> Missing Documents</h4>
                      <div className="space-y-3">
                        {docRes.missing_documents.map((doc: any, i: number) => (
                          <div key={i} className="bg-white rounded-lg p-3 border border-amber-100">
                            <p className="font-medium text-sm text-amber-900">{doc.document_name}</p>
                            <p className="text-xs text-amber-700 mt-1">{doc.how_to_obtain}</p>
                            <div className="flex gap-3 mt-2 text-xs text-amber-600">
                              <span className="flex items-center gap-1"><FiClock className="w-3 h-3" /> {doc.estimated_time}</span>
                              <span className="flex items-center gap-1"><FiMapPin className="w-3 h-3" /> {doc.office}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══════ COMPARISON ═══════ */}
          {section === 'comparison' && (
            <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[hsl(var(--foreground))] mb-1" style={{ fontFamily: 'Georgia, serif' }}>Compare Schemes</h2>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">Enter 2-3 scheme names for a detailed side-by-side comparison.</p>
              </div>
              <div className="bg-[hsl(var(--card))] rounded-xl p-6 border border-[hsl(var(--border))]/20 shadow-sm space-y-4">
                {cmpNames.map((sn, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[hsl(var(--card-foreground))] w-20 flex-shrink-0">Scheme {i + 1}</span>
                    <input type="text" value={sn} onChange={e => { const u = [...cmpNames]; u[i] = e.target.value; setCmpNames(u) }}
                      placeholder="e.g., PM Kisan Samman Nidhi"
                      className="flex-1 bg-[hsl(var(--background))] border border-[hsl(var(--input))] rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-[hsl(var(--ring))]/30 outline-none" />
                    {cmpNames.length > 2 && <button onClick={() => setCmpNames(p => p.filter((_, idx) => idx !== i))} className="text-[hsl(var(--muted-foreground))] hover:text-red-500"><FiMinus className="w-5 h-5" /></button>}
                  </div>
                ))}
                {cmpNames.length < 3 && (
                  <button onClick={() => setCmpNames(p => [...p, ''])} className="flex items-center gap-1 text-sm text-[hsl(var(--primary))] font-medium hover:underline"><FiPlus className="w-4 h-4" /> Add Another Scheme</button>
                )}
                {cmpErr && <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg p-3"><FiAlertTriangle className="w-4 h-4 flex-shrink-0" />{cmpErr}</div>}
                <button onClick={compare} disabled={cmpLoad}
                  className="w-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-lg px-6 py-3 font-medium hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {cmpLoad ? <><Spinner /> Comparing...</> : <><FiBarChart2 className="w-4 h-4" /> Compare</>}
                </button>
              </div>
              {cmpLoad && <div className="space-y-3"><CardSkeleton /><CardSkeleton /></div>}
              {cmpRes && !cmpLoad && (
                <div className="space-y-4">
                  {cmpRes.summary && <div className="bg-[hsl(var(--secondary))] rounded-xl p-4 text-sm text-[hsl(var(--secondary-foreground))]">{cmpRes.summary}</div>}
                  {cmpRes.recommendation && (
                    <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                      <h4 className="font-semibold text-sm text-green-800 flex items-center gap-2 mb-1"><FiAward className="w-4 h-4" /> Recommendation</h4>
                      <p className="text-sm text-green-700">{cmpRes.recommendation}</p>
                    </div>
                  )}
                  {Array.isArray(cmpRes.schemes) && cmpRes.schemes.length > 0 && (
                    <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))]/20 shadow-sm overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-[hsl(var(--secondary))]">
                              <th className="text-left px-4 py-3 font-semibold text-[hsl(var(--secondary-foreground))] border-b border-[hsl(var(--border))]/20 min-w-[140px]">Parameter</th>
                              {cmpRes.schemes.map((s: any, i: number) => (
                                <th key={i} className="text-left px-4 py-3 font-semibold text-[hsl(var(--secondary-foreground))] border-b border-[hsl(var(--border))]/20 min-w-[200px]">{s.scheme_name}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              { k: 'benefit_amount', l: 'Benefit Amount' },
                              { k: 'benefit_type', l: 'Benefit Type' },
                              { k: 'eligibility_summary', l: 'Eligibility' },
                              { k: 'difficulty', l: 'Difficulty' },
                              { k: 'duration', l: 'Duration' },
                              { k: 'application_process', l: 'Application Process' },
                            ].map((row, ri) => (
                              <tr key={row.k} className={ri % 2 === 1 ? 'bg-[hsl(var(--secondary))]/40' : ''}>
                                <td className="px-4 py-3 font-medium text-[hsl(var(--card-foreground))] border-b border-[hsl(var(--border))]/10">{row.l}</td>
                                {cmpRes.schemes.map((s: any, i: number) => (
                                  <td key={i} className="px-4 py-3 text-[hsl(var(--muted-foreground))] border-b border-[hsl(var(--border))]/10">
                                    {row.k === 'difficulty' ? (
                                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${s.difficulty === 'Easy' ? 'bg-green-100 text-green-700' : s.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>{s[row.k]}</span>
                                    ) : (s[row.k] || '-')}
                                  </td>
                                ))}
                              </tr>
                            ))}
                            <tr>
                              <td className="px-4 py-3 font-medium text-[hsl(var(--card-foreground))] border-b border-[hsl(var(--border))]/10">Documents Required</td>
                              {cmpRes.schemes.map((s: any, i: number) => (
                                <td key={i} className="px-4 py-3 text-[hsl(var(--muted-foreground))] border-b border-[hsl(var(--border))]/10">
                                  {Array.isArray(s.required_documents) ? <ul className="list-disc list-inside space-y-0.5">{s.required_documents.map((d: string, di: number) => <li key={di} className="text-xs">{d}</li>)}</ul> : '-'}
                                </td>
                              ))}
                            </tr>
                            <tr className="bg-green-50/50">
                              <td className="px-4 py-3 font-medium text-green-800 border-b border-[hsl(var(--border))]/10">Advantages</td>
                              {cmpRes.schemes.map((s: any, i: number) => (
                                <td key={i} className="px-4 py-3 text-green-700 border-b border-[hsl(var(--border))]/10">
                                  {Array.isArray(s.advantages) ? <ul className="space-y-0.5">{s.advantages.map((a: string, ai: number) => <li key={ai} className="text-xs flex items-start gap-1"><FiCheck className="w-3 h-3 mt-0.5 flex-shrink-0" />{a}</li>)}</ul> : '-'}
                                </td>
                              ))}
                            </tr>
                            <tr className="bg-red-50/50">
                              <td className="px-4 py-3 font-medium text-red-800">Limitations</td>
                              {cmpRes.schemes.map((s: any, i: number) => (
                                <td key={i} className="px-4 py-3 text-red-700">
                                  {Array.isArray(s.limitations) ? <ul className="space-y-0.5">{s.limitations.map((l: string, li: number) => <li key={li} className="text-xs flex items-start gap-1"><FiMinus className="w-3 h-3 mt-0.5 flex-shrink-0" />{l}</li>)}</ul> : '-'}
                                </td>
                              ))}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {Array.isArray(cmpRes.schemes) && cmpRes.schemes.length === 0 && (
                    <div className="bg-[hsl(var(--card))] rounded-xl p-8 border border-[hsl(var(--border))]/20 shadow-sm text-center">
                      <FiInfo className="w-10 h-10 text-[hsl(var(--muted-foreground))] mx-auto mb-3" />
                      <p className="text-[hsl(var(--muted-foreground))]">No comparison data available. Please try different scheme names.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* ── Mobile Bottom Nav ── */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[hsl(var(--background))]/95 backdrop-blur border-t border-[hsl(var(--border))]/20 z-30">
          <div className="flex items-center justify-around py-2">
            {[
              { k: 'dashboard', ic: FiHome, l: 'Home' },
              { k: 'chat', ic: FiMessageSquare, l: 'Chat' },
              { k: 'eligibility', ic: FiCheckCircle, l: 'Eligible' },
              { k: 'scam', ic: FiShield, l: 'Verify' },
              { k: 'documents', ic: FiUpload, l: 'Docs' },
            ].map(it => (
              <button key={it.k} onClick={() => go(it.k)}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${section === it.k ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>
                <it.ic className="w-5 h-5" />
                <span className="text-[10px] font-medium">{it.l}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
