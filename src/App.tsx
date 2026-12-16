import { useState } from 'react'
import { Header } from './components/Header'
import { TabBar, type TabId } from './components/TabBar'
import { Toaster } from './components/toast'
import { useGame } from './game/store'
import { Log } from './screens/Log'
import { Merge } from './screens/Merge'
import { Onboarding } from './screens/Onboarding'
import { Today } from './screens/Today'
import { Village } from './screens/Village'

export default function App() {
  const { state } = useGame()
  const [tab, setTab] = useState<TabId>('village')

  if (!state.pet) {
    return (
      <div className="app">
        <Onboarding />
        <Toaster />
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      <main className="screen">
        {tab === 'village' ? <Village /> : null}
        {tab === 'merge' ? <Merge /> : null}
        {tab === 'today' ? <Today /> : null}
        {tab === 'log' ? <Log /> : null}
      </main>
      <TabBar tab={tab} onChange={setTab} />
      <Toaster />
    </div>
  )
}
