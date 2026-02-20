import axios from 'axios'
import type { UploadResponse } from '../types'

const api = axios.create({ baseURL: '/api' })

export async function uploadFile(file: File): Promise<UploadResponse> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await api.post<UploadResponse>('/upload', form)
  return data
}

export async function getOverview(sessionId: string) {
  const { data } = await api.get(`/data/${sessionId}/overview`)
  return data
}

export async function getChartData(payload: {
  session_id: string
  chart_type: string
  x?: string
  y?: string
  color_by?: string
  size_by?: string
  names?: string
  values?: string
  bins?: number
}) {
  const { data } = await api.post('/data/chart', payload)
  return data
}

export async function streamAnalysis(
  payload: {
    session_id: string
    analysis_type: string
    custom_prompt?: string
    provider: string
    model: string
    api_key: string
  },
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  try {
    const response = await fetch('/api/analysis/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const err = await response.json()
      onError(err.detail || 'Analysis failed')
      return
    }
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const lines = decoder.decode(value).split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const json = JSON.parse(line.slice(6))
          if (json.type === 'chunk') onChunk(json.content)
          if (json.type === 'done') onDone()
        }
      }
    }
  } catch (e: unknown) {
    onError(String(e))
  }
}

export async function transcribeAudio(audioBlob: Blob, apiKey: string): Promise<string> {
  const form = new FormData()
  form.append('audio', audioBlob, 'recording.webm')
  form.append('api_key', apiKey)
  const { data } = await api.post<{ text: string }>('/speech/transcribe', form)
  return data.text
}

export async function synthesizeSpeech(text: string, apiKey: string): Promise<Blob> {
  const response = await fetch('/api/speech/synthesize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, api_key: apiKey }),
  })
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.detail || 'Speech synthesis failed')
  }
  return response.blob()
}

export async function streamQA(
  payload: {
    session_id: string
    question: string
    provider: string
    model: string
    api_key: string
  },
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  try {
    const response = await fetch('/api/analysis/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const err = await response.json()
      onError(err.detail || 'Request failed')
      return
    }
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const lines = decoder.decode(value).split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const json = JSON.parse(line.slice(6))
          if (json.type === 'chunk') onChunk(json.content)
          if (json.type === 'done') onDone()
        }
      }
    }
  } catch (e: unknown) {
    onError(String(e))
  }
}
