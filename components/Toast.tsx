'use client'

import { useEffect, useState, useCallback, createContext, useContext, useRef } from 'react'
import { Check, CircleAlert, Info } from '@/components/icones'

type ToastType = 'success' | 'error' | 'info'
type Toast = { id: string; msg: string; type: ToastType }
type ToastCtx = { toast: (msg: string, type?: ToastType) => void }

const ToastContext = createContext<ToastCtx>({ toast: () => {} })

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((msg: string, type: ToastType = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(prev => [...prev, { id, msg, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div role="status" aria-live="polite" style={{ position: 'fixed', left: 16, right: 16, bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, zIndex: 9999, pointerEvents: 'none' }}>
        {toasts.map(t => {
          const I = t.type === 'success' ? Check : t.type === 'error' ? CircleAlert : Info
          return (
            <div key={t.id} style={{
              display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, boxSizing: 'border-box', padding: '10px 18px', borderRadius: 22, maxWidth: 520,
              background: 'rgba(29,29,31,0.94)', color: '#fff', fontSize: 13, fontWeight: 500, boxShadow: '0 14px 40px rgba(0,0,0,0.22)', animation: 'toastIn .25s cubic-bezier(.2,.8,.2,1)',
            }}>
              <I size={17} color={t.type === 'success' ? '#7FD1A3' : t.type === 'error' ? '#F2A19A' : '#A9C0F5'} style={{ flexShrink: 0 }} />
              {t.msg}
            </div>
          )
        })}
      </div>
      <style dangerouslySetInnerHTML={{ __html: `@keyframes toastIn { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }` }} />
    </ToastContext.Provider>
  )
}
