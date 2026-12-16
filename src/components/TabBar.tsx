export type TabId = 'village' | 'merge' | 'today' | 'log'

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'village', label: '마을', icon: '🏡' },
  { id: 'merge', label: 'merge', icon: '🧩' },
  { id: 'today', label: '오늘', icon: '☀️' },
  { id: 'log', label: '기록', icon: '📈' },
]

export function TabBar({ tab, onChange }: { tab: TabId; onChange: (t: TabId) => void }) {
  return (
    <nav className="tabbar" aria-label="주요 화면">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`tab ${tab === t.id ? 'tab-on' : ''}`}
          onClick={() => onChange(t.id)}
          aria-current={tab === t.id ? 'page' : undefined}
          data-testid={`tab-${t.id}`}
        >
          <span className="tab-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span className="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
