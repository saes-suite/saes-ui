import React, { useRef, useState, useMemo } from 'react'
import {
  Upload,
  Database,
  Trash2,
  FileEdit,
  Eye,
  Search,
  FileSpreadsheet,
  AlertTriangle,
  Clock,
  HardDrive,
  CheckCircle2,
  BookOpen,
  Sparkles,
  Play,
  BarChart3,
  FileDown,
  X,
  HelpCircle,
} from 'lucide-react'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { DatasetItem } from '../../api/types'

const ONBOARDING_DISMISSED_KEY = 'saes-onboarding-dismissed'

interface DatasetHubProps {
  isTauri: boolean
  apiOnline: boolean
  datasets: DatasetItem[]
  datasetsValidity?: Record<
    string,
    { isValid: boolean; errorCount: number; warningCount: number; missingColumns?: string[] }
  >
  selectedDatasetFilename: string | null
  onUpload: (fileOrContent: File | string, filename: string) => void
  onOpenDesktopDialog: () => Promise<{ filename: string; content: string } | null>
  onVisualize: (filename: string) => void
  onEdit: (filename: string) => void
  onDelete: (filename: string) => void
  onOpenGuide?: () => void
}

export const DatasetHub: React.FC<DatasetHubProps> = ({
  isTauri,
  apiOnline,
  datasets,
  datasetsValidity,
  selectedDatasetFilename,
  onUpload,
  onOpenDesktopDialog,
  onVisualize,
  onEdit,
  onDelete,
  onOpenGuide,
}) => {
  const [isDragging, setIsDragging] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'user' | 'builtin'>('all')
  const [datasetToDelete, setDatasetToDelete] = useState<string | null>(null)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) !== 'true'
    } catch {
      return true
    }
  })
  const fileInputRef = useRef<HTMLInputElement>(null)

  const toggleOnboarding = (visible: boolean) => {
    setShowOnboarding(visible)
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, visible ? 'false' : 'true')
    } catch {
      // Ignore storage errors
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0]
      processFile(file)
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0]
      processFile(file)
    }
    if (e.target) {
      e.target.value = ''
    }
  }

  const processFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target?.result as string
      if (text) {
        onUpload(text, file.name)
      }
    }
    reader.readAsText(file)
  }

  const handleDesktopPick = async () => {
    const result = await onOpenDesktopDialog()
    if (result) {
      onUpload(result.content, result.filename)
    }
  }

  const handleOpenFileDialog = () => {
    if (isTauri) {
      handleDesktopPick()
    } else {
      fileInputRef.current?.click()
    }
  }

  const isBuiltin = (d: DatasetItem) => Boolean(d.readonly || d.source === 'builtin')

  const sampleDataset = useMemo(() => {
    const valid = (d: DatasetItem) => {
      const v = datasetsValidity?.[d.filename]
      return v ? v.isValid : true
    }
    return (
      datasets.find((d) => d.filename === 'metaheuristics_benchmark.csv' && valid(d)) ||
      datasets.find((d) => isBuiltin(d) && valid(d)) ||
      datasets.find((d) => valid(d)) ||
      null
    )
  }, [datasets, datasetsValidity])

  const counts = useMemo(() => {
    let builtinCount = 0
    let userCount = 0
    for (const d of datasets) {
      if (isBuiltin(d)) builtinCount++
      else userCount++
    }
    return { all: datasets.length, user: userCount, builtin: builtinCount }
  }, [datasets])

  const filteredDatasets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return datasets.filter((d) => {
      if (sourceFilter === 'builtin' && !isBuiltin(d)) return false
      if (sourceFilter === 'user' && isBuiltin(d)) return false
      if (!q) return true
      return d.name.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q)
    })
  }, [datasets, searchQuery, sourceFilter])

  const confirmDelete = () => {
    if (datasetToDelete) {
      onDelete(datasetToDelete)
      setDatasetToDelete(null)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  const formatDate = (timestamp?: number): string => {
    if (!timestamp) return 'Recently modified'
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in-50 duration-300">
      {/* First-Time User Onboarding Hero (collapsible & persisted) */}
      {showOnboarding && (
        <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] via-card to-indigo-500/[0.05] p-4 sm:p-6 shadow-sm">
          <button
            type="button"
            onClick={() => toggleOnboarding(false)}
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            title="Hide intro"
          >
            <span className="hidden sm:inline">Hide intro</span>
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="space-y-4">
            <div className="space-y-1.5 pr-16 sm:pr-24">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                <Sparkles className="w-3 h-3" />
                Quick Start
              </span>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground">
                Statistical Algorithm Evaluation Suite
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
                Compare stochastic, metaheuristic, or machine learning algorithms with automated
                hypothesis testing, Critical Distance &amp; Bayesian diagrams, and publication-ready
                exports.
              </p>
            </div>

            {/* 3-Step Visual Workflow */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card/85 p-3">
                <span className="p-2 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0">
                  <Database className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">1. Pick or Upload Data</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    Explore a built-in benchmark in one click or drop your own CSV.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card/85 p-3">
                <span className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">2. Automated Statistics</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    Normality checks, Friedman/Wilcoxon, Bayesian ROPE &amp; effect sizes.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-card/85 p-3">
                <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <FileDown className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">3. Publication Exports</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    Download vector SVG/PDF/PNG figures and LaTeX/CSV tables.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick-start CTA buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {sampleDataset && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onVisualize(sampleDataset.filename)}
                  className="h-9 px-3.5 text-xs gap-1.5 font-semibold shadow-sm cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Try Sample Benchmark
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenFileDialog}
                className="h-9 px-3.5 text-xs gap-1.5 bg-card hover:bg-muted/60 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-primary" />
                Upload Your CSV
              </Button>
              {onOpenGuide && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenGuide}
                  className="h-9 px-3 text-xs gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  How SAES Works
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Top Banner / Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-2 border-b border-border/60">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
              <Database className="w-5 h-5" />
            </span>
            <span className="truncate">Benchmark Datasets</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            Upload new experimental results, check data validity, edit entries, or launch automated
            statistical analysis and interactive visualizations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!showOnboarding && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => toggleOnboarding(true)}
              className="gap-1.5 text-xs h-9 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Quick Start Guide
            </Button>
          )}
          {onOpenGuide && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenGuide}
              className="gap-1.5 text-xs h-9 shrink-0 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-primary" />
              Data Format &amp; Tutorial
            </Button>
          )}
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Upload Dropzone */}
      <div
        onClick={handleOpenFileDialog}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleOpenFileDialog()
          }
        }}
        className={`group relative flex flex-col items-center justify-center p-5 sm:p-7 border-2 border-dashed rounded-xl transition-all duration-200 text-center cursor-pointer select-none ${
          isDragging
            ? 'border-primary bg-primary/5 scale-[1.005]'
            : 'border-border/80 bg-card hover:bg-card/80 hover:border-primary/50 shadow-sm'
        }`}
      >
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2.5 sm:mb-3 group-hover:scale-105 transition-transform duration-200">
          <Upload className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>

        <h3 className="text-xs sm:text-sm font-semibold text-foreground mb-1">
          Drop your benchmark CSV file here, or{' '}
          <span className="text-primary underline underline-offset-2">browse</span>
        </h3>
        <p className="text-[11px] text-muted-foreground">
          Expected columns: algorithm, instance, metric, run_id, value
        </p>

        {!apiOnline && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-4 flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>API connection required to validate and save uploaded datasets.</span>
          </div>
        )}
      </div>

      {/* Datasets Section */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              Available Datasets
              <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-mono font-medium">
                {datasets.length}
              </span>
            </h3>

            {/* Source Filter Pills */}
            {datasets.length > 0 && (
              <div className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All', count: counts.all },
                    { id: 'user', label: 'My Datasets', count: counts.user },
                    { id: 'builtin', label: 'Built-in', count: counts.builtin },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceFilter(tab.id)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      sourceFilter === tab.id
                        ? 'bg-card text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search filter */}
          {datasets.length > 0 && (
            <div className="relative w-full md:w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search datasets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-3 text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          )}
        </div>

        {/* Datasets Grid */}
        {filteredDatasets.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDatasets.map((dataset) => {
              const isSelected = selectedDatasetFilename === dataset.filename
              const validityInfo = datasetsValidity ? datasetsValidity[dataset.filename] : undefined
              const isDatasetValid = validityInfo ? validityInfo.isValid : true
              const builtin = isBuiltin(dataset)

              return (
                <div
                  key={dataset.filename}
                  className={`flex flex-col justify-between rounded-xl border bg-card p-4 sm:p-5 shadow-sm transition-all duration-200 hover:shadow-md ${
                    !isDatasetValid
                      ? 'border-rose-300 bg-rose-50/15 hover:border-rose-400'
                      : isSelected
                        ? 'border-primary/60 ring-2 ring-primary/10'
                        : 'border-border/70 hover:border-border'
                  }`}
                >
                  {/* Top info */}
                  <div className="space-y-3">
                    {/* Aligned header row: Icon + Title on left, unified same-height badge pills on right */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                            !isDatasetValid
                              ? 'bg-rose-50 text-rose-600 border-rose-200'
                              : 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900'
                          }`}
                        >
                          <FileSpreadsheet className="w-5 h-5" />
                        </div>
                        <h4
                          className="text-sm font-semibold text-foreground truncate min-w-0"
                          title={dataset.name.replace(/\.csv$/i, '')}
                        >
                          {dataset.name.replace(/\.csv$/i, '')}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {builtin && (
                          <span
                            className="inline-flex items-center h-5 px-2 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-semibold leading-none shrink-0"
                            title="Shared read-only built-in benchmark dataset"
                          >
                            Built-in
                          </span>
                        )}

                        {!isDatasetValid ? (
                          <span
                            className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold leading-none shrink-0 shadow-xs"
                            title="Dataset contains validation or integrity issues. Visualization is locked."
                          >
                            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                            Issues Detected (Locked)
                          </span>
                        ) : isSelected ? (
                          <span className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-primary/10 text-primary border border-primary/25 text-[10px] font-semibold leading-none shrink-0">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold leading-none shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            Ready
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Metadata tags */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground pt-1">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <HardDrive className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        {dataset.row_count !== undefined
                          ? `${dataset.row_count.toLocaleString()} rows`
                          : 'Unknown rows'}
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(dataset.size_bytes)}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        {formatDate(dataset.modified_at)}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
                    {!builtin ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDatasetToDelete(dataset.filename)}
                        className="h-8 px-2.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                        title="Delete this dataset"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1 text-rose-500" />
                        Delete
                      </Button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground font-medium">
                        Read-only benchmark
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {!builtin && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onEdit(dataset.filename)}
                          className={`h-8 px-3 text-xs gap-1.5 cursor-pointer ${
                            !isDatasetValid
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                              : 'text-foreground bg-card hover:bg-muted/70'
                          }`}
                          title="Edit dataset entries or fix schema issues"
                        >
                          <FileEdit
                            className={`w-3.5 h-3.5 ${!isDatasetValid ? 'text-amber-700' : 'text-muted-foreground'}`}
                          />
                          {!isDatasetValid ? 'Review / Fix' : 'Edit'}
                        </Button>
                      )}

                      {isDatasetValid && (
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          onClick={() => onVisualize(dataset.filename)}
                          className="h-8 px-3.5 text-xs gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm font-semibold cursor-pointer"
                          title="Visualize charts and run statistical analysis"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Visualize
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : datasets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card space-y-3 shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
              <Database className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-foreground">No Datasets Found</h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Use the upload box above to add your first benchmark CSV dataset and start
                statistical analysis.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border/60 p-8 text-center bg-card text-muted-foreground text-xs">
            No datasets matching &ldquo;{searchQuery || sourceFilter}&rdquo;. Try another filter or
            search term.
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!datasetToDelete} onOpenChange={(open) => !open && setDatasetToDelete(null)}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5 text-rose-600">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <DialogTitle className="text-base font-semibold text-foreground">
                Delete Dataset
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground pt-2">
              Are you sure you want to permanently delete{' '}
              <strong className="text-foreground">{datasetToDelete}</strong>? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDatasetToDelete(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={confirmDelete}
              className="text-xs"
            >
              Yes, Delete Dataset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
