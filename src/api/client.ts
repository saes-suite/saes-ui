import axios, { AxiosInstance } from 'axios'

declare const __SAES_API_URL__: string | undefined
declare const __SAES_AI_URL__: string | undefined
import {
  AnalysisResponse,
  BayesianCorrelatedTResult,
  BundledDatasetItem,
  BundledParetoCollectionInfo,
  CSVInspectionResponse,
  CSVRepairRequest,
  CSVRepairResponse,
  ChatArtifact,
  ChatRequest,
  ChatResponse,
  ChatStatusResponse,
  DataExplorationQueryParams,
  DataExplorationResponse,
  DatasetDetail,
  DatasetItem,
  EffectSizeForestResult,
  HealthResponse,
  ParetoCollectionListItem,
  ParetoCollectionSummary,
  ParetoCoverageResponse,
  ParetoExportPlotRequest,
  ParetoPlotRequest,
  ParetoPlotResponse,
  ParetoToDatasetRequest,
  ParetoToDatasetResponse,
  PerformanceProfilesResponse,
  PlotExportFormat,
  PluginRegistryResponse,
  PostHocResult,
  PowerAnalysisResponse,
  ProviderProbeResponse,
  RankingAnalysisResponse,
  ReproducibilityResponse,
  StatisticalTableQueryParams,
  StatisticalTableResponse,
  TOSTResult,
  TableExportFormat,
  UIAction,
  ValidationResponse,
} from './types'

export const DEFAULT_LOCAL_API_URL = 'http://127.0.0.1:8060'
export const DEFAULT_LOCAL_AI_URL = 'http://127.0.0.1:8070'

/**
 * Determine whether cookies should be attached for the given API base URL.
 * Same-origin relative paths (e.g. `/api`, `/ai`) or matching browser origins
 * send `HttpOnly` session cookies automatically without triggering cross-origin
 * wildcard CORS conflicts in local/desktop development.
 */
export function shouldSendCredentials(baseUrl: string, currentOrigin?: string): boolean {
  const trimmed = (baseUrl || '').trim()
  if (!trimmed || trimmed.startsWith('/')) {
    return true
  }
  const origin =
    currentOrigin ??
    (typeof window !== 'undefined' && window.location ? window.location.origin : undefined)
  if (!origin) return false
  try {
    return new URL(trimmed).origin === origin
  } catch {
    return false
  }
}

/**
 * Resolve default core and AI API base URLs.
 * Build-time relative proxy paths (e.g. `/api`, `/ai`) take precedence over
 * stale `localStorage` localhost overrides in single-origin web deployments.
 */
export function resolveDefaultApiUrls(options?: {
  envApiUrl?: string
  envAiUrl?: string
  storedApiUrl?: string | null
  storedAiUrl?: string | null
}): { apiUrl: string; aiUrl: string } {
  const envApi = (options?.envApiUrl || '').trim()
  const envAi = (options?.envAiUrl || '').trim()
  const storedApi = (options?.storedApiUrl || '').trim()
  const storedAi = (options?.storedAiUrl || '').trim()

  const apiUrl = envApi.startsWith('/') ? envApi : storedApi || envApi || DEFAULT_LOCAL_API_URL
  const aiUrl = envAi.startsWith('/') ? envAi : storedAi || envAi || DEFAULT_LOCAL_AI_URL

  return { apiUrl, aiUrl }
}

export class SaesApiClient {
  private client: AxiosInstance
  private aiClient: AxiosInstance
  private baseUrl: string
  private aiBaseUrl: string
  private defaultAiBaseUrl: string

  constructor(baseUrl: string = DEFAULT_LOCAL_API_URL, aiBaseUrl: string = DEFAULT_LOCAL_AI_URL) {
    this.baseUrl = baseUrl
    this.aiBaseUrl = aiBaseUrl
    this.defaultAiBaseUrl = aiBaseUrl
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      withCredentials: shouldSendCredentials(this.baseUrl),
    })
    this.aiClient = axios.create({
      baseURL: this.aiBaseUrl,
      timeout: 30000,
      withCredentials: shouldSendCredentials(this.aiBaseUrl),
    })
  }

  public setBaseUrl(newUrl: string): void {
    this.baseUrl = newUrl
    this.client.defaults.baseURL = newUrl
    this.client.defaults.withCredentials = shouldSendCredentials(newUrl)
  }

  public getBaseUrl(): string {
    return this.baseUrl
  }

  public setAiBaseUrl(newUrl: string): void {
    this.aiBaseUrl = newUrl
    this.aiClient.defaults.baseURL = newUrl
    this.aiClient.defaults.withCredentials = shouldSendCredentials(newUrl)
  }

  public resetAiBaseUrl(): void {
    this.aiBaseUrl = this.defaultAiBaseUrl || DEFAULT_LOCAL_AI_URL
    this.aiClient.defaults.baseURL = this.aiBaseUrl
    this.aiClient.defaults.withCredentials = shouldSendCredentials(this.aiBaseUrl)
  }

  public getAiBaseUrl(): string {
    return this.aiBaseUrl
  }

  /**
   * Check API health status
   */
  public async getHealth(): Promise<HealthResponse> {
    const res = await this.client.get<HealthResponse>('/health')
    return res.data
  }

  /**
   * Check SAES-AI API health status
   */
  public async getAiHealth(): Promise<HealthResponse> {
    const res = await this.aiClient.get<HealthResponse>('/health')
    return res.data
  }

  /**
   * Query SAES-AI chatbot capability & deployment policy status
   */
  public async getChatStatus(): Promise<ChatStatusResponse> {
    const res = await this.aiClient.get<ChatStatusResponse>('/api/v1/chat/status', {
      timeout: 4000,
    })
    return res.data
  }

  /**
   * List saved datasets in the backend storage directory
   */
  public async listDatasets(): Promise<DatasetItem[]> {
    const res = await this.client.get<DatasetItem[]>('/api/v1/datasets')
    return res.data
  }

  /**
   * List curated benchmark datasets bundled with the `saes` Python package
   */
  public async listBundledDatasets(): Promise<BundledDatasetItem[]> {
    const res = await this.client.get<BundledDatasetItem[]>('/api/v1/datasets/bundled')
    return res.data
  }

  /**
   * Inspect raw CSV schema, column mappings, and row-level issues on the Python backend
   */
  public async inspectCsv(content: string): Promise<CSVInspectionResponse> {
    const res = await this.client.post<CSVInspectionResponse>('/api/v1/datasets/inspect', {
      content,
    })
    return res.data
  }

  /**
   * Apply column remapping, cell edits, and invalid-row cleanup on the Python backend
   */
  public async repairCsv(payload: CSVRepairRequest): Promise<CSVRepairResponse> {
    const res = await this.client.post<CSVRepairResponse>('/api/v1/datasets/repair', payload)
    return res.data
  }

  /**
   * Upload and save a CSV dataset file into backend storage
   */
  public async uploadDataset(
    fileOrContent: File | Blob | string,
    filename: string = 'benchmark.csv'
  ): Promise<DatasetItem> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }

    const res = await this.client.post<DatasetItem>('/api/v1/datasets/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  /**
   * Get full details and CSV content of a saved dataset
   */
  public async getDataset(filename: string): Promise<DatasetDetail> {
    const res = await this.client.get<DatasetDetail>(
      `/api/v1/datasets/${encodeURIComponent(filename)}`
    )
    return res.data
  }

  /**
   * Save / update CSV content of a dataset in backend storage
   */
  public async saveDataset(filename: string, content: string): Promise<DatasetDetail> {
    const res = await this.client.put<DatasetDetail>(
      `/api/v1/datasets/${encodeURIComponent(filename)}`,
      { content }
    )
    return res.data
  }

  /**
   * Validate a saved dataset directly from its backend path
   */
  public async validateDatasetFromPath(filename: string): Promise<ValidationResponse> {
    const res = await this.client.post<ValidationResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/validate`
    )
    return res.data
  }

  /**
   * Execute statistical analysis on a saved dataset directly from its backend path
   */
  public async analyzeDatasetFromPath(
    filename: string,
    alpha: number = 0.05,
    paired: boolean = false
  ): Promise<AnalysisResponse> {
    const formData = new FormData()
    formData.append('alpha', alpha.toString())
    formData.append('paired', paired ? 'true' : 'false')

    const res = await this.client.post<AnalysisResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/analyze`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    )
    return res.data
  }

  /**
   * Delete a dataset from backend storage
   */
  public async deleteDataset(filename: string): Promise<void> {
    await this.client.delete(`/api/v1/datasets/${encodeURIComponent(filename)}`)
  }

  /**
   * Validate CSV benchmark file via POST /api/v1/validate
   */
  public async validateCsv(
    fileOrContent: File | Blob | string,
    filename: string = 'data.csv'
  ): Promise<ValidationResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }

    const res = await this.client.post<ValidationResponse>('/api/v1/validate', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  /**
   * Execute full automated statistical analysis via POST /api/v1/analyze
   */
  public async analyzeCsv(
    fileOrContent: File | Blob | string,
    alpha: number = 0.05,
    filename: string = 'data.csv',
    paired: boolean = false
  ): Promise<AnalysisResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    formData.append('alpha', alpha.toString())
    formData.append('paired', paired ? 'true' : 'false')

    const res = await this.client.post<AnalysisResponse>('/api/v1/analyze', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  /**
   * Compute Friedman + Nemenyi Critical Distance and Bayesian Simplex ROPE test on a saved dataset
   */
  public async getRankingFromPath(
    filename: string,
    metric: string,
    alpha: number = 0.05,
    scope: string = 'all-instances',
    instance?: string,
    ropePercent: number = 1.0,
    algoA?: string,
    algoB?: string,
    bayesianMethod: 'sign' | 'signed-rank' = 'signed-rank',
    rope?: number,
    priorStrength?: number
  ): Promise<RankingAnalysisResponse> {
    const formData = new FormData()
    formData.append('metric', metric)
    formData.append('alpha', alpha.toString())
    formData.append('scope', scope)
    if (instance) {
      formData.append('instance', instance)
    }
    formData.append('rope_percent', ropePercent.toString())
    if (rope !== undefined) {
      formData.append('rope', rope.toString())
    }
    if (priorStrength !== undefined) {
      formData.append('prior_strength', priorStrength.toString())
    }
    if (algoA) {
      formData.append('algo_a', algoA)
    }
    if (algoB) {
      formData.append('algo_b', algoB)
    }
    formData.append('bayesian_method', bayesianMethod)

    const res = await this.client.post<RankingAnalysisResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/ranking`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    )
    return res.data
  }

  /**
   * Compute Friedman + Nemenyi Critical Distance and Bayesian Simplex ROPE test on raw CSV
   */
  public async getRankingFromCsv(
    fileOrContent: File | Blob | string,
    metric: string,
    alpha: number = 0.05,
    scope: string = 'all-instances',
    instance?: string,
    ropePercent: number = 1.0,
    algoA?: string,
    algoB?: string,
    filename: string = 'data.csv',
    bayesianMethod: 'sign' | 'signed-rank' = 'signed-rank',
    rope?: number,
    priorStrength?: number
  ): Promise<RankingAnalysisResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    formData.append('metric', metric)
    formData.append('alpha', alpha.toString())
    formData.append('scope', scope)
    if (instance) {
      formData.append('instance', instance)
    }
    formData.append('rope_percent', ropePercent.toString())
    if (rope !== undefined) {
      formData.append('rope', rope.toString())
    }
    if (priorStrength !== undefined) {
      formData.append('prior_strength', priorStrength.toString())
    }
    if (algoA) {
      formData.append('algo_a', algoA)
    }
    if (algoB) {
      formData.append('algo_b', algoB)
    }
    formData.append('bayesian_method', bayesianMethod)

    const res = await this.client.post<RankingAnalysisResponse>('/api/v1/ranking', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  private appendTableParams(formData: FormData, params: StatisticalTableQueryParams): void {
    if (params.metric) formData.append('metric', params.metric)
    if (params.table_type) formData.append('table_type', params.table_type)
    if (params.test_type) formData.append('test_type', params.test_type)
    if (params.posthoc_correction) formData.append('posthoc_correction', params.posthoc_correction)
    if (params.summary_stat) formData.append('summary_stat', params.summary_stat)
    if (params.reference_algorithm) {
      formData.append('reference_algorithm', params.reference_algorithm)
    }
    if (params.scope) formData.append('scope', params.scope)
    if (params.selected_instance) formData.append('selected_instance', params.selected_instance)
    if (params.algorithms_filter && params.algorithms_filter.length > 0) {
      formData.append('algorithms_filter', params.algorithms_filter.join(','))
    }
    if (params.instances_filter && params.instances_filter.length > 0) {
      formData.append('instances_filter', params.instances_filter.join(','))
    }
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.precision !== undefined) formData.append('precision', params.precision.toString())
    if (params.latex_document_mode)
      formData.append('latex_document_mode', params.latex_document_mode)
    if (params.latex_notation) formData.append('latex_notation', params.latex_notation)
    if (params.paired !== undefined) formData.append('paired', params.paired ? 'true' : 'false')
    if (params.pdf_title) formData.append('pdf_title', params.pdf_title)
    if (params.pdf_caption) formData.append('pdf_caption', params.pdf_caption)
    if (params.pdf_theme) formData.append('pdf_theme', params.pdf_theme)
    if (params.pdf_orientation) formData.append('pdf_orientation', params.pdf_orientation)
    if (params.pdf_font_size !== undefined)
      formData.append('pdf_font_size', params.pdf_font_size.toString())
    if (params.pdf_highlight_best !== undefined)
      formData.append('pdf_highlight_best', params.pdf_highlight_best ? 'true' : 'false')
    if (params.pdf_show_zebra !== undefined)
      formData.append('pdf_show_zebra', params.pdf_show_zebra ? 'true' : 'false')
    if (params.pdf_grid_style) formData.append('pdf_grid_style', params.pdf_grid_style)
  }

  private buildTableQueryRecord(
    params: StatisticalTableQueryParams
  ): Record<string, string | number> {
    const q: Record<string, string | number> = {}
    if (params.metric) q.metric = params.metric
    if (params.table_type) q.table_type = params.table_type
    if (params.test_type) q.test_type = params.test_type
    if (params.posthoc_correction) q.posthoc_correction = params.posthoc_correction
    if (params.summary_stat) q.summary_stat = params.summary_stat
    if (params.reference_algorithm) q.reference_algorithm = params.reference_algorithm
    if (params.scope) q.scope = params.scope
    if (params.selected_instance) q.selected_instance = params.selected_instance
    if (params.algorithms_filter && params.algorithms_filter.length > 0) {
      q.algorithms_filter = params.algorithms_filter.join(',')
    }
    if (params.instances_filter && params.instances_filter.length > 0) {
      q.instances_filter = params.instances_filter.join(',')
    }
    if (params.alpha !== undefined) q.alpha = params.alpha
    if (params.precision !== undefined) q.precision = params.precision
    if (params.latex_document_mode) q.latex_document_mode = params.latex_document_mode
    if (params.latex_notation) q.latex_notation = params.latex_notation
    if (params.paired !== undefined) q.paired = params.paired ? 'true' : 'false'
    if (params.pdf_title) q.pdf_title = params.pdf_title
    if (params.pdf_caption) q.pdf_caption = params.pdf_caption
    if (params.pdf_theme) q.pdf_theme = params.pdf_theme
    if (params.pdf_orientation) q.pdf_orientation = params.pdf_orientation
    if (params.pdf_font_size !== undefined) q.pdf_font_size = params.pdf_font_size
    if (params.pdf_highlight_best !== undefined)
      q.pdf_highlight_best = params.pdf_highlight_best ? 'true' : 'false'
    if (params.pdf_show_zebra !== undefined)
      q.pdf_show_zebra = params.pdf_show_zebra ? 'true' : 'false'
    if (params.pdf_grid_style) q.pdf_grid_style = params.pdf_grid_style
    return q
  }

  /**
   * Generate a statistical benchmark table (ANOVA, Friedman, Wilcoxon, Pairwise) for a saved dataset via HTTP GET
   */
  public async generateTableFromPath(
    filename: string,
    params: StatisticalTableQueryParams = {}
  ): Promise<StatisticalTableResponse> {
    const res = await this.client.get<StatisticalTableResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/tables`,
      {
        params: this.buildTableQueryRecord(params),
      }
    )
    return res.data
  }

  /**
   * Generate a statistical benchmark table (ANOVA, Friedman, Wilcoxon, Pairwise) from raw CSV
   */
  public async generateTableFromCsv(
    fileOrContent: File | Blob | string,
    params: StatisticalTableQueryParams = {},
    filename: string = 'data.csv'
  ): Promise<StatisticalTableResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    this.appendTableParams(formData, params)
    const res = await this.client.post<StatisticalTableResponse>('/api/v1/tables', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  /**
   * Export a statistical benchmark table for a saved dataset in PDF, DOCX, LaTeX, CSV, Markdown, or HTML
   */
  public async exportTableFromPath(
    filename: string,
    exportFormat: TableExportFormat,
    params: StatisticalTableQueryParams = {}
  ): Promise<Blob> {
    const res = await this.client.get(
      `/api/v1/datasets/${encodeURIComponent(filename)}/tables/export`,
      {
        params: {
          ...this.buildTableQueryRecord(params),
          export_format: exportFormat,
        },
        responseType: 'blob',
      }
    )
    return res.data
  }

  /**
   * Export a statistical benchmark table from raw CSV in PDF, DOCX, LaTeX, CSV, Markdown, or HTML
   */
  public async exportTableFromCsv(
    fileOrContent: File | Blob | string,
    exportFormat: TableExportFormat,
    params: StatisticalTableQueryParams = {},
    filename: string = 'data.csv'
  ): Promise<Blob> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    formData.append('export_format', exportFormat)
    this.appendTableParams(formData, params)
    const res = await this.client.post('/api/v1/tables/export', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      responseType: 'blob',
    })
    return res.data
  }

  private appendExploreParams(formData: FormData, params: DataExplorationQueryParams): void {
    if (params.metrics && params.metrics.length > 0) {
      formData.append('metrics', params.metrics.join(','))
    }
    if (params.algorithms && params.algorithms.length > 0) {
      formData.append('algorithms', params.algorithms.join(','))
    }
    if (params.instances && params.instances.length > 0) {
      formData.append('instances', params.instances.join(','))
    }
    if (params.alpha !== undefined) {
      formData.append('alpha', params.alpha.toString())
    }
  }

  private buildExploreQueryRecord(
    params: DataExplorationQueryParams
  ): Record<string, string | number> {
    const q: Record<string, string | number> = {}
    if (params.metrics && params.metrics.length > 0) q.metrics = params.metrics.join(',')
    if (params.algorithms && params.algorithms.length > 0) {
      q.algorithms = params.algorithms.join(',')
    }
    if (params.instances && params.instances.length > 0) q.instances = params.instances.join(',')
    if (params.alpha !== undefined) q.alpha = params.alpha
    return q
  }

  /**
   * Explore a saved dataset via HTTP GET: reveal multi-metric pivots, normality profiles, and test recommendations
   */
  public async exploreDatasetFromPath(
    filename: string,
    params: DataExplorationQueryParams = {}
  ): Promise<DataExplorationResponse> {
    const res = await this.client.get<DataExplorationResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/explore`,
      {
        params: this.buildExploreQueryRecord(params),
      }
    )
    return res.data
  }

  /**
   * Explore raw CSV dataset: reveal multi-metric pivots, normality profiles, and test recommendations
   */
  public async exploreDatasetFromCsv(
    fileOrContent: File | Blob | string,
    params: DataExplorationQueryParams = {},
    filename: string = 'data.csv'
  ): Promise<DataExplorationResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    this.appendExploreParams(formData, params)
    const res = await this.client.post<DataExplorationResponse>('/api/v1/explore', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return res.data
  }

  /**
   * Export an Observations & Data exploration view for a saved dataset in PDF, DOCX, LaTeX, CSV, Markdown, or HTML
   */
  public async exportExplorationFromPath(
    filename: string,
    exportFormat: TableExportFormat,
    viewMode: string = 'reveal_metrics',
    statFormat: string = 'mean_std',
    normalityFilter: string = 'all',
    params: DataExplorationQueryParams = {}
  ): Promise<Blob> {
    const res = await this.client.get(
      `/api/v1/datasets/${encodeURIComponent(filename)}/explore/export`,
      {
        params: {
          ...this.buildExploreQueryRecord(params),
          export_format: exportFormat,
          view_mode: viewMode,
          stat_format: statFormat,
          normality_filter: normalityFilter,
        },
        responseType: 'blob',
      }
    )
    return res.data
  }

  /**
   * Export an Observations & Data exploration view from raw CSV in PDF, DOCX, LaTeX, CSV, Markdown, or HTML
   */
  public async exportExplorationFromCsv(
    fileOrContent: File | Blob | string,
    exportFormat: TableExportFormat,
    viewMode: string = 'reveal_metrics',
    statFormat: string = 'mean_std',
    normalityFilter: string = 'all',
    params: DataExplorationQueryParams = {},
    filename: string = 'data.csv'
  ): Promise<Blob> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      const blob = new Blob([fileOrContent], { type: 'text/csv' })
      formData.append('file', blob, filename)
    } else {
      formData.append('file', fileOrContent, filename)
    }
    formData.append('export_format', exportFormat)
    formData.append('view_mode', viewMode)
    formData.append('stat_format', statFormat)
    formData.append('normality_filter', normalityFilter)
    this.appendExploreParams(formData, params)
    const res = await this.client.post('/api/v1/explore/export', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      responseType: 'blob',
    })
    return res.data
  }

  // ==========================================
  // PERFORMANCE PROFILES & META-BENCHMARK
  // ==========================================
  public async getPerformanceProfilesFromPath(
    filename: string,
    params: {
      metric?: string
      alpha?: number
      max_tau?: number
      paired?: boolean
      posthoc_correction?: string
    } = {}
  ): Promise<PerformanceProfilesResponse> {
    const res = await this.client.get<PerformanceProfilesResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/profiles`,
      { params }
    )
    return res.data
  }

  public async getPerformanceProfilesFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      alpha?: number
      max_tau?: number
      paired?: boolean
      posthoc_correction?: string
    } = {}
  ): Promise<PerformanceProfilesResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.max_tau !== undefined) formData.append('max_tau', params.max_tau.toString())
    if (params.paired !== undefined) formData.append('paired', params.paired ? 'true' : 'false')
    if (params.posthoc_correction) formData.append('posthoc_correction', params.posthoc_correction)

    const res = await this.client.post<PerformanceProfilesResponse>('/api/v1/profiles', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  }

  // ==========================================
  // STATISTICAL POWER & EXPERIMENTAL DESIGN
  // ==========================================
  public async getPowerAnalysisFromPath(
    filename: string,
    params: {
      metric?: string
      alpha?: number
      target_power?: number
      target_effect_size?: number
      paired?: boolean
    } = {}
  ): Promise<PowerAnalysisResponse> {
    const res = await this.client.get<PowerAnalysisResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/power`,
      { params }
    )
    return res.data
  }

  public async getPowerAnalysisFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      alpha?: number
      target_power?: number
      target_effect_size?: number
      paired?: boolean
    } = {}
  ): Promise<PowerAnalysisResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.target_power !== undefined)
      formData.append('target_power', params.target_power.toString())
    if (params.target_effect_size !== undefined)
      formData.append('target_effect_size', params.target_effect_size.toString())
    if (params.paired !== undefined) formData.append('paired', params.paired ? 'true' : 'false')

    const res = await this.client.post<PowerAnalysisResponse>('/api/v1/power', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  }

  // ==========================================
  // POST-HOC LAB, TOST EQUIVALENCE, BAYESIAN CORRELATED T & EFFECT-SIZE FOREST
  // ==========================================
  public async getPostHocFromPath(
    filename: string,
    params: {
      metric?: string
      instance?: string
      method?: string
      control?: string
      p_adjust?: string
      alpha?: number
    } = {}
  ): Promise<PostHocResult> {
    const res = await this.client.get<PostHocResult>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/posthoc`,
      { params }
    )
    return res.data
  }

  public async getPostHocFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      instance?: string
      method?: string
      control?: string
      p_adjust?: string
      alpha?: number
    } = {}
  ): Promise<PostHocResult> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.instance) formData.append('instance', params.instance)
    if (params.method) formData.append('method', params.method)
    if (params.control) formData.append('control', params.control)
    if (params.p_adjust) formData.append('p_adjust', params.p_adjust)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())

    const res = await this.client.post<PostHocResult>('/api/v1/posthoc', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  }

  public async getTostFromPath(
    filename: string,
    params: {
      metric?: string
      algo_a?: string
      algo_b?: string
      low_eqbound?: number
      high_eqbound?: number
      scope?: string
      instance?: string
      alpha?: number
      paired?: boolean
      equal_var?: boolean
    } = {}
  ): Promise<TOSTResult> {
    const res = await this.client.get<TOSTResult>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/tost`,
      { params }
    )
    return res.data
  }

  public async getTostFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      algo_a?: string
      algo_b?: string
      low_eqbound?: number
      high_eqbound?: number
      scope?: string
      instance?: string
      alpha?: number
      paired?: boolean
      equal_var?: boolean
    } = {}
  ): Promise<TOSTResult> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.algo_a) formData.append('algo_a', params.algo_a)
    if (params.algo_b) formData.append('algo_b', params.algo_b)
    if (params.low_eqbound !== undefined)
      formData.append('low_eqbound', params.low_eqbound.toString())
    if (params.high_eqbound !== undefined)
      formData.append('high_eqbound', params.high_eqbound.toString())
    if (params.scope) formData.append('scope', params.scope)
    if (params.instance) formData.append('instance', params.instance)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.paired !== undefined) formData.append('paired', params.paired ? 'true' : 'false')
    if (params.equal_var !== undefined)
      formData.append('equal_var', params.equal_var ? 'true' : 'false')

    const res = await this.client.post<TOSTResult>('/api/v1/tost', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  }

  public async getBayesianCorrelatedTFromPath(
    filename: string,
    params: {
      metric?: string
      algo_a?: string
      algo_b?: string
      scope?: string
      instance?: string
      rope?: number
      rho?: number
    } = {}
  ): Promise<BayesianCorrelatedTResult> {
    const res = await this.client.get<BayesianCorrelatedTResult>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/bayesian/correlated-ttest`,
      { params }
    )
    return res.data
  }

  public async getBayesianCorrelatedTFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      algo_a?: string
      algo_b?: string
      scope?: string
      instance?: string
      rope?: number
      rho?: number
    } = {}
  ): Promise<BayesianCorrelatedTResult> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.algo_a) formData.append('algo_a', params.algo_a)
    if (params.algo_b) formData.append('algo_b', params.algo_b)
    if (params.scope) formData.append('scope', params.scope)
    if (params.instance) formData.append('instance', params.instance)
    if (params.rope !== undefined) formData.append('rope', params.rope.toString())
    if (params.rho !== undefined) formData.append('rho', params.rho.toString())

    const res = await this.client.post<BayesianCorrelatedTResult>(
      '/api/v1/bayesian/correlated-ttest',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
    return res.data
  }

  public async getEffectSizesFromPath(
    filename: string,
    params: {
      metric?: string
      scope?: string
      instance?: string
      reference_algorithm?: string
      alpha?: number
      paired?: boolean
      p_adjust?: string
    } = {}
  ): Promise<EffectSizeForestResult> {
    const res = await this.client.get<EffectSizeForestResult>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/effect-sizes`,
      { params }
    )
    return res.data
  }

  public async getEffectSizesFromCsv(
    fileOrContent: File | Blob | string,
    params: {
      metric?: string
      scope?: string
      instance?: string
      reference_algorithm?: string
      alpha?: number
      paired?: boolean
      p_adjust?: string
    } = {}
  ): Promise<EffectSizeForestResult> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.scope) formData.append('scope', params.scope)
    if (params.instance) formData.append('instance', params.instance)
    if (params.reference_algorithm)
      formData.append('reference_algorithm', params.reference_algorithm)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.paired !== undefined) formData.append('paired', params.paired ? 'true' : 'false')
    if (params.p_adjust) formData.append('p_adjust', params.p_adjust)

    const res = await this.client.post<EffectSizeForestResult>('/api/v1/effect-sizes', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  }

  // ==========================================
  // REPRODUCIBILITY & SCRIPTING
  // ==========================================
  public async getReproducibilityFromPath(
    filename: string,
    params: { metric?: string; alpha?: number } = {}
  ): Promise<ReproducibilityResponse> {
    const res = await this.client.get<ReproducibilityResponse>(
      `/api/v1/datasets/${encodeURIComponent(filename)}/reproducibility`,
      { params }
    )
    return res.data
  }

  public async getReproducibilityFromCsv(
    fileOrContent: File | Blob | string,
    params: { metric?: string; alpha?: number; filename?: string } = {}
  ): Promise<ReproducibilityResponse> {
    const formData = new FormData()
    if (typeof fileOrContent === 'string') {
      formData.append('file', new Blob([fileOrContent], { type: 'text/csv' }), 'data.csv')
    } else {
      formData.append('file', fileOrContent, 'data.csv')
    }
    if (params.metric) formData.append('metric', params.metric)
    if (params.alpha !== undefined) formData.append('alpha', params.alpha.toString())
    if (params.filename) formData.append('filename', params.filename)

    const res = await this.client.post<ReproducibilityResponse>(
      '/api/v1/reproducibility',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    )
    return res.data
  }

  /**
   * Send question to statistical chat assistant via POST /api/v1/chat
   */
  public async chat(req: ChatRequest): Promise<ChatResponse> {
    const res = await this.aiClient.post<ChatResponse>('/api/v1/chat', req, {
      headers: {
        'Content-Type': 'application/json',
      },
    })
    return res.data
  }

  /**
   * Send question to statistical chat assistant with live token & tool event streaming
   */
  public async chatStream(
    req: ChatRequest,
    onToken: (token: string, contextUsed: boolean) => void,
    signal?: AbortSignal,
    callbacks?: {
      onThought?: (thought: string) => void
      onToolCall?: (tool: string, args?: Record<string, unknown>) => void
      onToolResult?: (tool: string, ok: boolean, summary: string) => void
      onUIAction?: (action: UIAction) => void
      onArtifact?: (artifact: ChatArtifact) => void
    }
  ): Promise<{
    fullText: string
    contextUsed: boolean
    uiActions: UIAction[]
    artifacts: ChatArtifact[]
  }> {
    const targetUrl = `${this.getAiBaseUrl().replace(/\/+$/, '')}/api/v1/chat/stream`
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: shouldSendCredentials(this.getAiBaseUrl()) ? 'include' : 'same-origin',
      body: JSON.stringify(req),
      signal,
    })

    if (!res.ok) {
      throw new Error(`Chat API error (HTTP ${res.status}): ${res.statusText}`)
    }

    if (!res.body) {
      throw new Error('Server did not provide a streaming response body.')
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let fullText = ''
    let contextUsed = false
    const uiActions: UIAction[] = []
    const artifacts: ChatArtifact[] = []

    const processLine = (line: string) => {
      if (!line.trim()) return
      let data: Record<string, unknown>
      try {
        data = JSON.parse(line) as Record<string, unknown>
      } catch {
        return
      }
      if (data.error) {
        throw new Error(String(data.error))
      }
      if (typeof data.context_used === 'boolean') {
        contextUsed = data.context_used
      }
      if (data.type === 'thought' && data.thought) {
        callbacks?.onThought?.(String(data.thought))
      } else if (data.type === 'tool_call' && data.tool) {
        callbacks?.onToolCall?.(String(data.tool), data.arguments as Record<string, unknown>)
      } else if (data.type === 'tool_result' && data.tool) {
        callbacks?.onToolResult?.(
          String(data.tool),
          Boolean(data.ok ?? true),
          String(data.summary || '')
        )
      } else if (data.type === 'ui_action' && data.action) {
        uiActions.push(data.action as UIAction)
        callbacks?.onUIAction?.(data.action as UIAction)
      } else if (data.type === 'artifact' && data.artifact) {
        artifacts.push(data.artifact as ChatArtifact)
        callbacks?.onArtifact?.(data.artifact as ChatArtifact)
      } else if (typeof data.token === 'string' && data.token) {
        fullText += data.token
        onToken(data.token, contextUsed)
      }
    }

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        processLine(line)
      }
    }

    buffer += decoder.decode()
    if (buffer.trim()) {
      processLine(buffer)
    }

    return { fullText, contextUsed, uiActions, artifacts }
  }

  /**
   * Export a plot/diagram for a stored dataset as PNG, SVG, or PDF
   */
  public async exportPlotFromPath(
    filename: string,
    params: {
      plot_type: string
      export_format: PlotExportFormat
      metric?: string
      instance?: string | null
      scope?: string
      alpha?: number
      rope_percent?: number
      rope?: number
      prior_strength?: number
      palette?: string | null
      dpi?: number
    }
  ): Promise<Blob> {
    const formData = new FormData()
    formData.append('plot_type', params.plot_type)
    formData.append('export_format', params.export_format)
    if (params.metric) formData.append('metric', params.metric)
    if (params.instance) formData.append('instance', params.instance)
    if (params.scope) formData.append('scope', params.scope)
    if (params.alpha !== undefined) formData.append('alpha', String(params.alpha))
    if (params.rope_percent !== undefined)
      formData.append('rope_percent', String(params.rope_percent))
    if (params.rope !== undefined) formData.append('rope', String(params.rope))
    if (params.prior_strength !== undefined)
      formData.append('prior_strength', String(params.prior_strength))
    if (params.palette) formData.append('palette', params.palette)
    if (params.dpi !== undefined) formData.append('dpi', String(params.dpi))

    const res = await this.client.post(
      `/api/v1/datasets/${encodeURIComponent(filename)}/plots/export`,
      formData,
      { responseType: 'blob' }
    )
    return res.data
  }

  /**
   * Export a plot/diagram from raw CSV content as PNG, SVG, or PDF
   */
  public async exportPlotFromCsv(
    csvContent: string,
    params: {
      plot_type: string
      export_format: PlotExportFormat
      metric?: string
      instance?: string | null
      scope?: string
      alpha?: number
      rope_percent?: number
      rope?: number
      prior_strength?: number
      palette?: string | null
      dpi?: number
    }
  ): Promise<Blob> {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const formData = new FormData()
    formData.append('file', blob, 'dataset.csv')
    formData.append('plot_type', params.plot_type)
    formData.append('export_format', params.export_format)
    if (params.metric) formData.append('metric', params.metric)
    if (params.instance) formData.append('instance', params.instance)
    if (params.scope) formData.append('scope', params.scope)
    if (params.alpha !== undefined) formData.append('alpha', String(params.alpha))
    if (params.rope_percent !== undefined)
      formData.append('rope_percent', String(params.rope_percent))
    if (params.rope !== undefined) formData.append('rope', String(params.rope))
    if (params.prior_strength !== undefined)
      formData.append('prior_strength', String(params.prior_strength))
    if (params.palette) formData.append('palette', params.palette)
    if (params.dpi !== undefined) formData.append('dpi', String(params.dpi))

    const res = await this.client.post('/api/v1/plots/export', formData, {
      responseType: 'blob',
    })
    return res.data
  }

  /**
   * Fetch installed models from local Ollama via backend proxy
   */
  public async fetchLocalModels(baseUrl?: string): Promise<string[]> {
    try {
      const res = await this.aiClient.get<{ models: string[]; status: string }>(
        '/api/v1/chat/models/local',
        {
          params: baseUrl ? { base_url: baseUrl } : undefined,
          timeout: 4000,
        }
      )
      return res.data.models || []
    } catch {
      return []
    }
  }

  /**
   * Probe AI provider connectivity and dynamically fetch available models
   */
  public async probeProvider(
    provider: string,
    apiKey?: string,
    baseUrl?: string
  ): Promise<ProviderProbeResponse> {
    const res = await this.aiClient.post<ProviderProbeResponse>('/api/v1/chat/probe', {
      provider,
      api_key: apiKey || undefined,
      base_url: baseUrl || undefined,
    })
    return res.data
  }

  /**
   * Attempt to start local Ollama server daemon
   */
  public async startOllama(): Promise<{ started: boolean }> {
    const res = await this.aiClient.post<{ started: boolean }>('/api/v1/chat/ollama/start')
    return res.data
  }

  /**
   * Request backend to trigger Ollama model pull/download
   */
  public async pullOllamaModel(
    name: string,
    baseUrl?: string
  ): Promise<{ status: string; message: string }> {
    const res = await this.aiClient.post<{ status: string; message: string }>(
      '/api/v1/chat/ollama/pull',
      {
        name,
        base_url: baseUrl || undefined,
      },
      {
        timeout: 600000,
      }
    )
    return res.data
  }

  /**
   * Request backend to stream Ollama model pull progress
   */
  public async pullOllamaModelStream(
    name: string,
    baseUrl?: string,
    onProgress?: (progress: {
      status: string
      completed?: number
      total?: number
      percent?: number
    }) => void
  ): Promise<{ status: string; message: string }> {
    const targetUrl = `${this.getAiBaseUrl().replace(/\/+$/, '')}/api/v1/chat/ollama/pull/stream`
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: shouldSendCredentials(this.getAiBaseUrl()) ? 'include' : 'same-origin',
      body: JSON.stringify({ name, base_url: baseUrl || undefined }),
    })

    if (!res.ok) {
      throw new Error(`Failed to pull model (HTTP ${res.status})`)
    }

    if (!res.body) {
      throw new Error('Server did not provide a streaming response body.')
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let lastStatus = 'Downloading...'

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const data = JSON.parse(line)
          if (data.error) {
            throw new Error(data.error)
          }
          if (data.status) {
            lastStatus = data.status
          }
          let percent: number | undefined
          if (
            typeof data.total === 'number' &&
            data.total > 0 &&
            typeof data.completed === 'number'
          ) {
            percent = Math.min(100, Math.round((data.completed / data.total) * 100))
          }
          onProgress?.({
            status: data.status || lastStatus,
            completed: data.completed,
            total: data.total,
            percent,
          })
        } catch (e: unknown) {
          if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
            throw e
          }
        }
      }
    }

    return { status: 'ok', message: `Model '${name}' downloaded successfully.` }
  }

  /**
   * Discover installed SAES Python plugins and dynamically registered extensions.
   */
  public async getPlugins(): Promise<PluginRegistryResponse> {
    const res = await this.client.get<PluginRegistryResponse>('/api/v1/plugins')
    return res.data
  }

  // ── SAES Pareto & EAF Plugin Endpoints (/api/v1/plugins/pareto) ──────

  public async listBundledParetoCollections(): Promise<BundledParetoCollectionInfo[]> {
    const res = await this.client.get<BundledParetoCollectionInfo[]>(
      '/api/v1/plugins/pareto/bundled'
    )
    return res.data
  }

  public async loadBundledParetoCollection(
    bundledName: string,
    name?: string
  ): Promise<ParetoCollectionSummary> {
    const params: Record<string, string> = { bundled_name: bundledName }
    if (name && name.trim()) {
      params.name = name.trim()
    }
    const res = await this.client.post<ParetoCollectionSummary>(
      '/api/v1/plugins/pareto/collections/bundled',
      null,
      { params }
    )
    return res.data
  }

  public async listParetoCollections(): Promise<ParetoCollectionListItem[]> {
    const res = await this.client.get<ParetoCollectionListItem[]>(
      '/api/v1/plugins/pareto/collections'
    )
    return res.data
  }

  public async createDemoParetoCollection(
    name: string = 'demo_moo_suite',
    nRuns: number = 12,
    seed: number = 42
  ): Promise<ParetoCollectionSummary> {
    const res = await this.client.post<ParetoCollectionSummary>(
      '/api/v1/plugins/pareto/collections/demo',
      null,
      { params: { name, n_runs: nRuns, seed } }
    )
    return res.data
  }

  public async uploadParetoCollection(
    file: File,
    referenceFile?: File | null,
    name?: string,
    instance: string = 'Problem'
  ): Promise<ParetoCollectionSummary> {
    const form = new FormData()
    form.append('file', file)
    if (referenceFile) {
      form.append('reference_file', referenceFile)
    }
    if (name && name.trim()) {
      form.append('name', name.trim())
    }
    form.append('instance', instance)
    const res = await this.client.post<ParetoCollectionSummary>(
      '/api/v1/plugins/pareto/collections/upload',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
    return res.data
  }

  public async createMultiFileParetoCollection(
    name: string,
    instance: string,
    groups: Array<{ algorithm: string; files: File[] }>,
    referenceFile?: File | null
  ): Promise<ParetoCollectionSummary> {
    const form = new FormData()
    form.append('name', name.trim())
    form.append('instance', instance.trim() || 'Problem')
    const algNames: string[] = []
    for (const group of groups) {
      for (const file of group.files) {
        algNames.push(group.algorithm.trim())
        form.append('front_files', file)
      }
    }
    form.append('algorithm_names', JSON.stringify(algNames))
    if (referenceFile) {
      form.append('reference_file', referenceFile)
    }
    const res = await this.client.post<ParetoCollectionSummary>(
      '/api/v1/plugins/pareto/collections/create-multi',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    )
    return res.data
  }

  public async getParetoCollectionSummary(name: string): Promise<ParetoCollectionSummary> {
    const res = await this.client.get<ParetoCollectionSummary>(
      `/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}`
    )
    return res.data
  }

  public async deleteParetoCollection(name: string): Promise<void> {
    await this.client.delete(`/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}`)
  }

  public async generateParetoPlot(
    name: string,
    req: ParetoPlotRequest
  ): Promise<ParetoPlotResponse> {
    const res = await this.client.post<ParetoPlotResponse>(
      `/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}/plot`,
      req
    )
    return res.data
  }

  public async exportParetoPlot(name: string, req: ParetoExportPlotRequest): Promise<Blob> {
    const res = await this.client.post<Blob>(
      `/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}/export-plot`,
      req,
      { responseType: 'blob' }
    )
    return res.data
  }

  public async getParetoCoverage(
    name: string,
    instance: string,
    algorithms?: string[] | null,
    filterDominated: boolean = true
  ): Promise<ParetoCoverageResponse> {
    const res = await this.client.post<ParetoCoverageResponse>(
      `/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}/coverage`,
      { instance, algorithms: algorithms ?? null, filter_dominated: filterDominated }
    )
    return res.data
  }

  public async convertParetoToDataset(
    name: string,
    req: ParetoToDatasetRequest
  ): Promise<ParetoToDatasetResponse> {
    const res = await this.client.post<ParetoToDatasetResponse>(
      `/api/v1/plugins/pareto/collections/${encodeURIComponent(name)}/to-dataset`,
      req
    )
    return res.data
  }
}

// Global default instance honoring build-time proxy URLs and localStorage overrides
const buildApiUrl = typeof __SAES_API_URL__ !== 'undefined' ? __SAES_API_URL__ : ''
const buildAiUrl = typeof __SAES_AI_URL__ !== 'undefined' ? __SAES_AI_URL__ : ''
const storedBaseUrl = typeof window !== 'undefined' ? localStorage.getItem('saes_api_url') : null
const storedAiBaseUrl = typeof window !== 'undefined' ? localStorage.getItem('saes_ai_url') : null
const resolvedUrls = resolveDefaultApiUrls({
  envApiUrl: buildApiUrl,
  envAiUrl: buildAiUrl,
  storedApiUrl: storedBaseUrl,
  storedAiUrl: storedAiBaseUrl,
})
export const apiClient = new SaesApiClient(resolvedUrls.apiUrl, resolvedUrls.aiUrl)
