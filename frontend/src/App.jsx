
import './App.css'

import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  LayoutDashboard,
  HeartPulse,
  ChartNoAxesCombined,
  Cpu,
  BookOpen,
  Database,
  Menu,
  X,
  ChevronRight,
  Bell,
} from 'lucide-react'

import Performance from './pages/Performance'
import Analyzer from './pages/Analyzer'
import TechnicalDetails from './pages/TechnicalDetails'
import HowToUse from './pages/HowToUse'
import Datasets from './pages/Datasets'

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analyzer', label: 'ECG Analyzer', icon: HeartPulse },
  { id: 'performance', label: 'Model Performance', icon: ChartNoAxesCombined },
  { id: 'technical', label: 'Technical Details', icon: Cpu },
  { id: 'how-to-use', label: 'How to Use', icon: BookOpen },
  { id: 'datasets', label: 'Datasets & References', icon: Database },
]

const VALID_PAGE_IDS = new Set(navigation.map((item) => item.id))

function getPageFromHash() {
  if (typeof window === 'undefined') return 'overview'
  const hash = window.location.hash.replace(/^#/, '')
  return VALID_PAGE_IDS.has(hash) ? hash : 'overview'
}

function Sidebar({ activePage, setActivePage, mobileOpen, setMobileOpen }) {
  return (
    <>
      {mobileOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">
            <Activity size={23} />
          </div>

          <div>
            <h1>RedLine</h1>
            <span>ECG ANALYSIS</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-section-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${activePage === id ? 'active' : ''}`}
              onClick={() => {
                setActivePage(id)
                setMobileOpen(false)
              }}
            >
              <Icon size={19} />
              <span>{label}</span>
              {activePage === id && <ChevronRight size={16} />}
            </button>
          ))}
        </nav>

                  <div className="sidebar-bottom">
          <div className="status-indicator">
            <span className="status-dot" />
            <div>
              <strong>Research project</strong>
              <span>ECG analysis system</span>
            </div>
          </div>

          <p>REDLINE · ECG RESEARCH</p>
        </div>
      </aside>
    </>
  )
}

function Overview() {
  return (
    <div className="page-content">
      <div className="welcome-card">
        <div>
          <span className="eyebrow">ECG ANALYSIS PLATFORM</span>
          <h2>
            Understand the signal.
            <br />
            Identify the anomaly.
          </h2>
          <p>
  RedLine examines ECG signals, reconstructs individual
  heartbeats, and highlights unusual patterns using
  reconstruction error.
</p>
        </div>

        <div className="welcome-graphic">
          <Activity size={82} strokeWidth={1.1} />
        </div>
      </div>

      <div className="section-heading">
        <div>
          <span className="eyebrow">PROJECT SUMMARY</span>
          <h3>System overview</h3>
        </div>

        <span className="prototype-tag">V2 MODEL</span>
      </div>

      <div className="overview-grid">
        <div className="info-card">
          <span className="card-icon teal">
            <HeartPulse size={20} />
          </span>
          <span className="card-label">INPUT</span>
          <h4>ECG Signal</h4>
<p>
  ECG recordings are filtered and divided into individual
  heartbeat segments for analysis.
</p>
        </div>

        <div className="info-card">
          <span className="card-icon crimson">
            <Cpu size={20} />
          </span>
          <span className="card-label">MODEL</span>
          <h4>Convolutional Autoencoder</h4>
<p>
  The model learns patterns in ECG signals and attempts to
  reconstruct each heartbeat.
</p>
        </div>

        <div className="info-card">
          <span className="card-icon teal">
            <ChartNoAxesCombined size={20} />
          </span>
          <span className="card-label">OUTPUT</span>
          <h4>Reconstruction Error</h4>
<p>
  Each reconstructed heartbeat is scored using mean squared
  error and compared against an experimental threshold.
</p>
        </div>
      </div>

      <div className="notice-card">
        <div className="notice-icon">
          <Activity size={20} />
        </div>

        <div>
          <strong>Research prototype</strong>
          <p>
            RedLine is an experimental research project. Its outputs
            are not intended to diagnose or guide clinical decisions.
          </p>
        </div>
      </div>
    </div>
  )
}

function App() {
  const [activePage, setActivePage] = useState(getPageFromHash)
  const [mobileOpen, setMobileOpen] = useState(false)
  const mainAreaRef = useRef(null)

  const navigateTo = (pageId) => {
    const target = VALID_PAGE_IDS.has(pageId) ? pageId : 'overview'
    setActivePage(target)
    if (window.location.hash !== `#${target}`) {
      window.history.pushState(null, '', `#${target}`)
    }
  }

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash())
    }

    window.addEventListener('hashchange', handleHashChange)
    window.addEventListener('popstate', handleHashChange)
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('popstate', handleHashChange)
    }
  }, [])

  useEffect(() => {
    if (mainAreaRef.current) {
      mainAreaRef.current.scrollTo({ top: 0, behavior: 'auto' })
    }
    window.scrollTo(0, 0)
  }, [activePage])

  const activeNavigation =
    navigation.find((item) => item.id === activePage) || navigation[0]

  const pageContent = {
    overview: <Overview />,

    analyzer: <Analyzer />,

    performance: <Performance />,

    technical: <TechnicalDetails />,

    'how-to-use': <HowToUse onNavigate={navigateTo} />,

    datasets: <Datasets />,
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={navigateTo}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <main className="main-area" ref={mainAreaRef}>
        <header className="topbar">
          <button
            className="menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>

          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{activeNavigation.label}</strong>
          </div>

          <div className="topbar-right">

            <button
              className="notification-button"
              aria-label="Notifications"
            >
              <Bell size={19} />
            </button>
          </div>
        </header>

        <div className="page-header">
          <div>
            <span className="eyebrow">
              REDLINE / RESEARCH INTERFACE
            </span>
            <h2>{activeNavigation.label}</h2>
          </div>

          <div className="version-label">VERSION 2.0</div>
        </div>

        {pageContent[activePage]}
      </main>
    </div>
  )
}

export default App
