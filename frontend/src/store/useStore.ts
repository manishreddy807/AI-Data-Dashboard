import { create } from 'zustand'
import type { UploadResponse, ProviderConfig } from '../types'

interface Store {
  // Data session
  session: UploadResponse | null
  setSession: (s: UploadResponse | null) => void

  // AI provider config
  providerConfig: ProviderConfig
  setProviderConfig: (cfg: Partial<ProviderConfig>) => void

  // Active tab
  activeTab: 'overview' | 'charts' | 'analysis' | 'qa'
  setActiveTab: (t: Store['activeTab']) => void
}

export const useStore = create<Store>((set) => ({
  session: null,
  setSession: (session) => set({ session }),

  providerConfig: {
    provider: 'Google Gemini',
    model: 'gemini/gemini-2.5-flash',
    api_key: '',
  },
  setProviderConfig: (cfg) =>
    set((s) => ({ providerConfig: { ...s.providerConfig, ...cfg } })),

  activeTab: 'overview',
  setActiveTab: (activeTab) => set({ activeTab }),
}))
