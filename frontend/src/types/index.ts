export interface UploadResponse {
  session_id: string
  filename: string
  file_type: string
  rows: number
  columns: number
  column_names: string[]
  dtypes: Record<string, string>
  sample: Record<string, string>[]
  stats: Record<string, Record<string, number | null>>
  missing: Record<string, number>
  numeric_cols: string[]
  categorical_cols: string[]
}

export interface ProviderConfig {
  provider: string
  model: string
  api_key: string
}

export const PROVIDERS: Record<string, { models: string[]; needsKey: boolean }> = {
  'Google Gemini': {
    models: ['gemini/gemini-2.5-flash', 'gemini/gemini-1.5-pro', 'gemini/gemini-1.5-flash'],
    needsKey: true,
  },
  OpenAI: {
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
    needsKey: true,
  },
  'Anthropic Claude': {
    models: [
      'anthropic/claude-sonnet-4-6',
      'anthropic/claude-opus-4-6',
      'anthropic/claude-haiku-4-5-20251001',
    ],
    needsKey: true,
  },
  'Ollama (Local)': {
    models: ['ollama/llama3', 'ollama/mistral', 'ollama/codellama'],
    needsKey: false,
  },
}

export const ANALYSIS_TYPES = [
  'Quick Summary',
  'Trend Analysis',
  'Anomaly Detection',
  'Predictive Insights',
  'Custom Analysis',
]

export const FILE_ACCEPT = {
  'text/csv': ['.csv'],
  'text/tab-separated-values': ['.tsv'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'application/json': ['.json'],
  'application/pdf': ['.pdf'],
  'application/octet-stream': ['.parquet'],
}
