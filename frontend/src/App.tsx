import { useState } from 'react'
import type { TabId } from './types'
import Dashboard from './pages/Dashboard'
import QuestionBank from './pages/QuestionBank'
import PremiumBank from './pages/PremiumBank'
import ExperienceWall from './pages/ExperienceWall'
import LeetCodeHub from './pages/LeetCodeHub'
import StudyGuide from './pages/StudyGuide'
import CompanyMap from './pages/CompanyMap'
import KnowledgeBank from './pages/KnowledgeBank'

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: 'dashboard', label: '驾驶舱', icon: '📊' },
  { id: 'questions', label: '题库', icon: '📝' },
  { id: 'premium', label: '精选76', icon: '💎' },
  { id: 'experience', label: '面经墙', icon: '🏢' },
  { id: 'companymap', label: '公司地图', icon: '🗺️' },
  { id: 'leetcode', label: 'LeetCode', icon: '⌨️' },
  { id: 'guide', label: '宝典', icon: '📖' },
  { id: 'knowledge', label: '知识库', icon: '🧠' },
]

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')
  const [selectedCompany, setSelectedCompany] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleTabClick = (id: TabId) => {
    setActiveTab(id)
    setSidebarOpen(false)
  }

  return (
    <div className="min-h-screen flex">
      {/* Mobile top bar */}
      <div className="fixed top-0 left-0 right-0 h-14 bg-bg-card border-b border-border flex items-center px-4 z-40 md:hidden">
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-2 -ml-2 text-text-muted hover:text-text transition-colors"
          aria-label="打开菜单"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <h1 className="ml-3 text-lg font-bold gradient-text">Offer 收割机</h1>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <nav className={`w-64 fixed h-screen bg-bg-card border-r border-border flex flex-col z-50
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        md:translate-x-0`}
      >
        <div className="p-6 border-b border-border">
          <h1 className="text-xl font-bold gradient-text">Offer 收割机</h1>
          <p className="text-xs text-text-muted mt-1">真实面经题库 · 找工作必备</p>
        </div>
        <div className="flex-1 py-4 space-y-1 px-3">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-3
                ${activeTab === tab.id
                  ? 'bg-primary/20 text-primary-light shadow-lg shadow-primary/10'
                  : 'text-text-muted hover:text-text hover:bg-surface/50'
                }`}
            >
              <span className="text-lg">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-border">
          <div className="glass rounded-xl p-3 text-center">
            <p className="text-xs text-text-muted">数据来源</p>
            <p className="text-xs text-primary-light font-medium mt-1">牛客网 · LeetCode · 真实面经</p>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 ml-0 md:ml-64 p-4 md:p-8 min-h-screen pt-18 md:pt-8">
        {activeTab === 'dashboard' && <Dashboard onNavigateToCompany={(company: string) => { setSelectedCompany(company); setActiveTab('companymap') }} onNavigateToQuestions={() => setActiveTab('questions')} />}
        {activeTab === 'questions' && <QuestionBank />}
        {activeTab === 'premium' && <PremiumBank />}
        {activeTab === 'experience' && <ExperienceWall />}
        {activeTab === 'companymap' && <CompanyMap initialCompany={selectedCompany} onCompanyChanged={setSelectedCompany} />}
        {activeTab === 'leetcode' && <LeetCodeHub />}
        {activeTab === 'guide' && <StudyGuide />}
        {activeTab === 'knowledge' && <KnowledgeBank />}
      </main>
    </div>
  )
}

export default App
