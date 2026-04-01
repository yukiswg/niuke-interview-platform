import { useState } from 'react'
import type { TabId } from './types'
import Dashboard from './pages/Dashboard'
import QuestionBank from './pages/QuestionBank'
import PremiumBank from './pages/PremiumBank'
import ExperienceWall from './pages/ExperienceWall'
import LeetCodeHub from './pages/LeetCodeHub'
import StudyGuide from './pages/StudyGuide'

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: 'dashboard', label: '驾驶舱', icon: '📊' },
  { id: 'questions', label: '题库', icon: '📝' },
  { id: 'premium', label: '精选76', icon: '💎' },
  { id: 'experience', label: '面经墙', icon: '🏢' },
  { id: 'leetcode', label: 'LeetCode', icon: '⌨️' },
  { id: 'guide', label: '宝典', icon: '📖' },
]

function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <nav className="w-64 fixed h-screen bg-bg-card border-r border-border flex flex-col z-50">
        <div className="p-6 border-b border-border">
          <h1 className="text-xl font-bold gradient-text">Offer 收割机</h1>
          <p className="text-xs text-text-muted mt-1">1493 道真实面经 · 找工作必备</p>
        </div>
        <div className="flex-1 py-4 space-y-1 px-3">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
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
      <main className="flex-1 ml-64 p-8 min-h-screen">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'questions' && <QuestionBank />}
        {activeTab === 'premium' && <PremiumBank />}
        {activeTab === 'experience' && <ExperienceWall />}
        {activeTab === 'leetcode' && <LeetCodeHub />}
        {activeTab === 'guide' && <StudyGuide />}
      </main>
    </div>
  )
}

export default App
