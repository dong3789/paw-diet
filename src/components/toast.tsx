import { useEffect, useState } from 'react'

type Listener = (msg: string, id: number) => void
const listeners = new Set<Listener>()
let seq = 0

export function toast(message: string) {
  seq += 1
  listeners.forEach((l) => l(message, seq))
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([])

  useEffect(() => {
    const listener: Listener = (msg, id) => {
      setItems((prev) => [...prev.slice(-2), { id, msg }])
      window.setTimeout(() => {
        setItems((prev) => prev.filter((it) => it.id !== id))
      }, 2200)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  return (
    <div className="toaster" aria-live="polite">
      {items.map((it) => (
        <div className="toast" key={it.id}>
          {it.msg}
        </div>
      ))}
    </div>
  )
}
