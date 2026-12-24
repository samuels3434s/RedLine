
import './App.css'

import { useState } from 'react'
import {
  Activity,
  LayoutDashboard,
  HeartPulse,
  ChartNoAxesCombined,
  Cpu,
  Menu,
  X,
  ChevronRight,
  Bell,
} from 'lucide-react'

import Performance from './pages/Performance'
import Analyzer from './pages/Analyzer'

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analyzer', label: 'ECG Analyzer', icon: HeartPulse },
  { id: 'performance', label: 'Model Performance', icon: ChartNoAxesCombined },
  { id: 'technical', label: 'Technical Details', icon: Cpu },
]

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
            <span>ECG INTELLIGENCE</span>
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
              <strong>Research prototype</strong>
              <span>Local environment</span>
            </div>
          </div>

          <p>REDLINE · PROOF OF CONCEPT</p>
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
            An experimental ECG anomaly detection system using a
            convolutional autoencoder and reconstruction error.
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
            Filtered ECG segments, processed into fixed-length
            heartbeat windows.
          </p>
        </div>

        <div className="info-card">
          <span className="card-icon crimson">
            <Cpu size={20} />
          </span>
          <span className="card-label">MODEL</span>
          <h4>Convolutional Autoencoder</h4>
          <p>
            A compressed representation reconstructs the expected
            ECG waveform.
          </p>
        </div>

        <div className="info-card">
          <span className="card-icon teal">
            <ChartNoAxesCombined size={20} />
          </span>
          <span className="card-label">OUTPUT</span>
          <h4>Reconstruction Error</h4>
          <p>
            Mean squared error is compared with an experimental
            threshold.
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

function PlaceholderPage({ title, description }) {
  return (
    <div className="page-content">
      <div className="section-heading">
        <div>
          <span className="eyebrow">REDLINE WORKSPACE</span>
          <h3>{title}</h3>
        </div>

        <span className="prototype-tag">IN DEVELOPMENT</span>
      </div>

      <div className="placeholder-card">
        <Activity size={38} />
        <h4>{title}</h4>
        <p>{description}</p>
        <span>Module setup pending</span>
      </div>
    </div>
  )
}

function App() {
  const [activePage, setActivePage] = useState('overview')
  const [mobileOpen, setMobileOpen] = useState(false)

  const activeNavigation = navigation.find(
    (item) => item.id === activePage
  )

  const pageContent = {
    overview: <Overview />,

    analyzer: <Analyzer />,

    performance: <Performance />,

    technical: (
      <PlaceholderPage
        title="Technical Details"
        description="Explore preprocessing, model architecture, datasets and training configuration."
      />
    ),
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <main className="main-area">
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
            <span className="environment-label">
              LOCAL ENVIRONMENT
            </span>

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
