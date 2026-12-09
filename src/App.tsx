import { useState, useCallback, useEffect } from 'react'
import { Header } from './components/layout/Header'
import { DatasetHub } from './components/data/DatasetHub'
import { DatasetEditor } from './components/data/DatasetEditor'
import { VisualizeWorkspace, WorkspaceTab } from './components/visualization/VisualizeWorkspace'
import { ChatDrawer } from './components/chat/ChatDrawer'
import { useAnalysis } from './hooks/useAnalysis'
import { usePlugins } from './hooks/usePlugins'
import { useTauri } from './hooks/useTauri'
import { useChat } from './hooks/useChat'
import { useChatCapabilities } from './hooks/useChatCapabilities'
import {
  BundledParetoCollectionInfo,
  ParetoCollectionListItem,
  ParetoCollectionSummary,
  StatisticalTestType,
  TableType,
  UIAction,
} from './api/types'
import { apiClient } from './api/client'
import { Sparkles, AlertCircle, WifiOff, Loader2 } from 'lucide-react'
import { MissingColumnWarningModal } from './components/data/MissingColumnWarningModal'
import { ColumnMappingModal } from './components/data/ColumnMappingModal'
import { ProblematicRowsFixerView } from './components/data/ProblematicRowsFixerView'
import { SaveDatasetModal } from './components/data/SaveDatasetModal'
import { SettingsModal } from './components/layout/SettingsModal'
import { GuideSection, GuideView } from './components/guide/GuideView'
import { ParetoHub } from './components/pareto/ParetoHub'
import { ParetoWorkspace } from './components/pareto/ParetoWorkspace'
import {
  inspectDatasetStructure,
  applyColumnMapping,
  analyzeRowByRow,
  DatasetStructureResult,
} from './lib/datasetInspection'
import { clearParetoCache } from './lib/workspaceCache'

type AppView =
  'hub' | 'fix-issues' | 'editor' | 'visualize' | 'guide' | 'pareto-hub' | 'pareto-visualize'

export function App() {
  const [view, setView] = useState<AppView>('hub')
  const [guideInitialSection, setGuideInitialSection] = useState<GuideSection>('overview')
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('data')
  const [agentTestType, setAgentTestType] = useState<StatisticalTestType | undefined>(undefined)
  const [agentTableType, setAgentTableType] = useState<TableType | undefined>(undefined)
  const [agentMetric, setAgentMetric] = useState<string | undefined>(undefined)
  const [editorOriginView, setEditorOriginView] = useState<'hub' | 'visualize'>('hub')
  const { isTauri, openDesktopFile } = useTauri()

  const [stagedUpload, setStagedUpload] = useState<{
    filename: string
    rawCsv: string
  } | null>(null)

  const [saveModalState, setSaveModalState] = useState<{
    isOpen: boolean
    content: File | string
    defaultFilename: string
    onSaved?: () => void
  } | null>(null)

  const [rejectedDatasetInfo, setRejectedDatasetInfo] = useState<{
    filename: string
    missingColumns: string[]
    columnCount: number
  } | null>(null)

  const [mappingWizardInfo, setMappingWizardInfo] = useState<{
    filename: string
    structureResult: DatasetStructureResult
    rawContent: string
  } | null>(null)

  const [settingsModal, setSettingsModal] = useState<{
    isOpen: boolean
    initialTab: 'server' | 'ai'
  }>({ isOpen: false, initialTab: 'ai' })

  const {
    rawCsv,
    filename,
    records,
    summary,
    validation,
    analysis,
    alpha,
    isValidating,
    isAnalyzing,
    error,
    apiOnline,
    multiuserMode,
    datasets,
    datasetsValidity,
    selectedDatasetFilename,
    setAlpha,
    uploadAndLoadDataset,
    selectDataset,
    deleteDataset,
    fetchDatasets,
    validateDataset,
    saveDataset,
    updateRecords,
    runAnalysis,
    checkHealth,
  } = useAnalysis()

  const { plugins, hasPlugin, refreshPlugins } = usePlugins(apiOnline)
  const hasParetoPlugin = hasPlugin('pareto')
  const { chatStatus, refreshChatStatus } = useChatCapabilities(apiOnline, multiuserMode)
  const activeDatasetMeta = datasets.find((d) => d.filename === selectedDatasetFilename)
  const isActiveDatasetReadonly = Boolean(
    activeDatasetMeta?.readonly || activeDatasetMeta?.source === 'builtin'
  )

  // Pareto Studies state (mirrors Core Datasets Hub -> Workspace lifecycle)
  const [paretoCollections, setParetoCollections] = useState<ParetoCollectionListItem[]>([])
  const [bundledParetoCollections, setBundledParetoCollections] = useState<
    BundledParetoCollectionInfo[]
  >([])
  const [selectedParetoName, setSelectedParetoName] = useState<string | null>(null)
  const [isLoadingPareto, setIsLoadingPareto] = useState(false)
  const [isCreatingParetoDemo, setIsCreatingParetoDemo] = useState(false)
  const [loadingBundledPareto, setLoadingBundledPareto] = useState<string | null>(null)

  const fetchParetoCollections = useCallback(async () => {
    if (!apiOnline || !hasParetoPlugin) return
    setIsLoadingPareto(true)
    try {
      const [items, bundled] = await Promise.all([
        apiClient.listParetoCollections(),
        apiClient.listBundledParetoCollections().catch(() => []),
      ])
      setParetoCollections(items)
      setBundledParetoCollections(bundled)
    } catch {
      setParetoCollections([])
    } finally {
      setIsLoadingPareto(false)
    }
  }, [apiOnline, hasParetoPlugin])

  useEffect(() => {
    if (hasParetoPlugin && apiOnline) {
      fetchParetoCollections()
    }
  }, [hasParetoPlugin, apiOnline, fetchParetoCollections])

  const handleLoadParetoDemo = async () => {
    setIsCreatingParetoDemo(true)
    try {
      const created = await apiClient.createDemoParetoCollection('demo_moo_suite', 12, 42)
      clearParetoCache(created.name)
      await fetchParetoCollections()
      setSelectedParetoName(created.name)
      setView('pareto-visualize')
    } finally {
      setIsCreatingParetoDemo(false)
    }
  }

  const handleLoadBundledPareto = async (bundledName: string) => {
    setLoadingBundledPareto(bundledName)
    try {
      const created = await apiClient.loadBundledParetoCollection(bundledName)
      clearParetoCache(created.name)
      await fetchParetoCollections()
      setSelectedParetoName(created.name)
      setView('pareto-visualize')
    } finally {
      setLoadingBundledPareto(null)
    }
  }

  const handleParetoStudyCreated = async (created: ParetoCollectionSummary) => {
    clearParetoCache(created.name)
    await fetchParetoCollections()
    setSelectedParetoName(created.name)
    setView('pareto-visualize')
  }

  const handleDeleteParetoCollection = async (name: string) => {
    await apiClient.deleteParetoCollection(name)
    clearParetoCache(name)
    if (selectedParetoName === name) {
      setSelectedParetoName(null)
    }
    await fetchParetoCollections()
  }

  const handleUIAction = useCallback(
    async (action: UIAction) => {
      if (action.type === 'refresh_datasets') {
        await fetchDatasets()
        return
      }
      if (action.type === 'select_dataset' && action.dataset_name) {
        await selectDataset(action.dataset_name)
        return
      }
      if (action.type === 'navigate_ui') {
        if (action.alpha !== undefined) {
          setAlpha(action.alpha)
        }
        if (action.dataset_name && action.dataset_name !== selectedDatasetFilename) {
          await selectDataset(action.dataset_name)
        }
        if (action.metric) setAgentMetric(action.metric)
        if (action.test_type) setAgentTestType(action.test_type)
        if (action.table_type) setAgentTableType(action.table_type)
        if (action.tab) {
          setWorkspaceTab(action.tab as WorkspaceTab)
        }
        if (action.view === 'pareto-hub') {
          await fetchParetoCollections()
          setView('pareto-hub')
          return
        }
        if (action.view === 'pareto-visualize') {
          await fetchParetoCollections()
          if (action.pareto_study) {
            setSelectedParetoName(action.pareto_study)
            setView('pareto-visualize')
          } else {
            setView('pareto-hub')
          }
          return
        }
        if (action.view === 'guide') {
          setView('guide')
          return
        }
        if (action.view === 'hub' || action.view === 'editor' || action.view === 'visualize') {
          setView(action.view)
        }
      }
    },
    [fetchDatasets, fetchParetoCollections, selectDataset, setAlpha, selectedDatasetFilename]
  )

  const isDatasetView = view === 'visualize' || view === 'editor'

  const {
    messages,
    isOpen: isChatOpen,
    setIsOpen: setIsChatOpen,
    isLoading: isChatLoading,
    error: chatError,
    attachment: chatAttachment,
    attachFile: attachChatFile,
    clearAttachment: clearChatAttachment,
    sendMessage: sendChatMessage,
    clearHistory: clearChatHistory,
  } = useChat(
    isDatasetView ? rawCsv : null,
    isDatasetView ? analysis : null,
    alpha,
    isDatasetView ? selectedDatasetFilename : null,
    view,
    view === 'visualize' ? workspaceTab : null,
    handleUIAction,
    chatStatus.mode
  )

  // Confirm saving dataset with user-chosen name and conflict check
  const handleConfirmSaveDataset = async (finalFilename: string) => {
    if (!saveModalState) return
    const { content, onSaved } = saveModalState
    try {
      await uploadAndLoadDataset(content, finalFilename)
      onSaved?.()
      setSaveModalState(null)
    } catch {
      setSaveModalState(null)
    }
  }

  // Handle new dataset upload: intelligently check structure, missing columns, or mapping needs
  const handleUpload = async (fileOrContent: File | string, uploadFilename: string) => {
    // Parquet files are binary and validated server-side by `saes.load()`
    if (fileOrContent instanceof File && /\.(parquet|pq)$/i.test(uploadFilename)) {
      setSaveModalState({
        isOpen: true,
        content: fileOrContent,
        defaultFilename: uploadFilename,
        onSaved: () => setView('visualize'),
      })
      return
    }

    const csvText = typeof fileOrContent === 'string' ? fileOrContent : await fileOrContent.text()

    // 1. Inspect dataset structure immediately
    const structure = inspectDatasetStructure(csvText)

    // Case 1: Missing entire required column (fewer than 6 columns or required column missing)
    if (structure.isMissingEntireColumn) {
      setRejectedDatasetInfo({
        filename: uploadFilename,
        missingColumns: structure.missingColumnsList,
        columnCount: structure.columnCount,
      })
      return
    }

    // Case 2: Column count is sufficient (>= 6), but header names differ
    if (structure.canMapColumns) {
      setMappingWizardInfo({
        filename: uploadFilename,
        structureResult: structure,
        rawContent: csvText,
      })
      return
    }

    // Case 3: Exact SAES schema match
    const rowCheck = analyzeRowByRow(csvText)
    if (rowCheck.isValid) {
      setSaveModalState({
        isOpen: true,
        content: csvText,
        defaultFilename: uploadFilename,
        onSaved: () => setView('visualize'),
      })
    } else {
      // Must solve problems before dataset can be saved to backend
      setStagedUpload({ filename: uploadFilename, rawCsv: csvText })
      setView('fix-issues')
    }
  }

  // Handle confirming column mapping from upload flow
  const handleConfirmMappingFromUpload = async (mapping: Record<string, string>) => {
    if (!mappingWizardInfo) return
    const remappedCsv = applyColumnMapping(mappingWizardInfo.rawContent, mapping)
    const targetFilename = mappingWizardInfo.filename
    setMappingWizardInfo(null)
    const rowCheck = analyzeRowByRow(remappedCsv)
    if (rowCheck.isValid) {
      setSaveModalState({
        isOpen: true,
        content: remappedCsv,
        defaultFilename: targetFilename,
        onSaved: () => setView('visualize'),
      })
    } else {
      // Must solve problems before dataset can be saved to backend
      setStagedUpload({ filename: targetFilename, rawCsv: remappedCsv })
      setView('fix-issues')
    }
  }

  // Handle dataset selection for visualization with strict validity guard
  const handleVisualize = async (targetFilename: string) => {
    const validity = datasetsValidity[targetFilename]
    if (validity && !validity.isValid) {
      if (selectedDatasetFilename !== targetFilename) {
        await selectDataset(targetFilename)
      }
      setEditorOriginView('hub')
      setView('editor')
      return
    }

    if (selectedDatasetFilename !== targetFilename) {
      await selectDataset(targetFilename)
    }
    setView('visualize')
  }

  // Handle dataset selection for editing
  const handleEdit = async (targetFilename: string) => {
    if (selectedDatasetFilename !== targetFilename) {
      await selectDataset(targetFilename)
    }
    setEditorOriginView('hub')
    setView('editor')
  }

  // Handle dataset deletion
  const handleDelete = async (targetFilename: string) => {
    await deleteDataset(targetFilename)
    if (selectedDatasetFilename === targetFilename) {
      setView('hub')
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {/* Top Application Header */}
      <Header
        isTauri={isTauri}
        apiOnline={apiOnline}
        onNavigateHub={() => {
          setStagedUpload(null)
          setView('hub')
        }}
        hasParetoPlugin={hasParetoPlugin}
        isParetoActive={view === 'pareto-hub' || view === 'pareto-visualize'}
        onNavigatePareto={() => {
          setStagedUpload(null)
          fetchParetoCollections()
          setView('pareto-hub')
        }}
        onNavigateGuide={() => {
          setStagedUpload(null)
          setGuideInitialSection(
            view === 'pareto-hub' || view === 'pareto-visualize' ? 'pareto' : 'overview'
          )
          setView(view === 'guide' ? 'hub' : 'guide')
        }}
        isGuideActive={view === 'guide'}
        onRefreshHealth={() => {
          checkHealth()
          refreshChatStatus()
        }}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        isChatOpen={isChatOpen}
        onOpenSettings={(tab) =>
          setSettingsModal({
            isOpen: true,
            initialTab: chatStatus.allow_provider_config ? tab || 'ai' : 'server',
          })
        }
      />

      {/* API Offline Warning Banner */}
      {!apiOnline && (
        <div className="bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                <strong>Backend API Disconnected:</strong> The SAES backend service is offline.
                Connect to {apiClient.getBaseUrl()} for schema validation and automated hypothesis
                testing.
              </span>
            </div>
            <button
              type="button"
              onClick={checkHealth}
              className="px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/50 dark:hover:bg-rose-800/60 text-rose-900 dark:text-rose-200 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* Global Error Banner */}
      {error && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{error}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main App Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:p-8">
        {/* VIEW 1: DATASETS HUB (Manage & Upload) */}
        {view === 'hub' && (
          <DatasetHub
            isTauri={isTauri}
            apiOnline={apiOnline}
            datasets={datasets}
            datasetsValidity={datasetsValidity}
            selectedDatasetFilename={selectedDatasetFilename}
            onUpload={handleUpload}
            onOpenDesktopDialog={openDesktopFile}
            onVisualize={handleVisualize}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onOpenGuide={() => {
              setGuideInitialSection('overview')
              setView('guide')
            }}
          />
        )}

        {/* VIEW 1B: INTERACTIVE GUIDE & TUTORIAL */}
        {view === 'guide' && (
          <GuideView
            apiOnline={apiOnline}
            initialSection={guideInitialSection}
            hasParetoPlugin={hasParetoPlugin}
            onBackToHub={() => setView('hub')}
            onTryExample={async (csvContent, exampleFilename) => {
              await uploadAndLoadDataset(csvContent, exampleFilename)
              setWorkspaceTab('data')
              setView('visualize')
            }}
            onTryParetoDemo={handleLoadParetoDemo}
            onOpenChat={() => setIsChatOpen(true)}
            chatEnabled={true}
          />
        )}

        {/* VIEW 1C: PARETO STUDIES HUB (mirrors DatasetHub) */}
        {view === 'pareto-hub' && (
          <ParetoHub
            apiOnline={apiOnline}
            collections={paretoCollections}
            bundledCollections={bundledParetoCollections}
            selectedCollectionName={selectedParetoName}
            isLoading={isLoadingPareto}
            isCreatingDemo={isCreatingParetoDemo}
            loadingBundledName={loadingBundledPareto}
            onVisualize={(name) => {
              setSelectedParetoName(name)
              setView('pareto-visualize')
            }}
            onDelete={handleDeleteParetoCollection}
            onLoadDemo={handleLoadParetoDemo}
            onLoadBundled={handleLoadBundledPareto}
            onStudyCreated={handleParetoStudyCreated}
          />
        )}

        {/* VIEW 1D: PARETO & EAF WORKSPACE (mirrors VisualizeWorkspace) */}
        {view === 'pareto-visualize' && selectedParetoName && (
          <ParetoWorkspace
            collectionName={selectedParetoName}
            apiOnline={apiOnline}
            onBackToHub={() => {
              fetchParetoCollections()
              setView('pareto-hub')
            }}
            onDatasetCreated={async (createdFilename) => {
              await fetchDatasets()
              await selectDataset(createdFilename)
              setWorkspaceTab('data')
              setView('visualize')
            }}
          />
        )}

        {/* VIEW 2: DEDICATED QUALITY FIXER (Only defective rows, cannot save until valid) */}
        {view === 'fix-issues' && stagedUpload && (
          <ProblematicRowsFixerView
            filename={stagedUpload.filename}
            rawCsv={stagedUpload.rawCsv}
            onDiscard={() => {
              setStagedUpload(null)
              setView('hub')
            }}
            onSaveCleanDataset={async (cleanCsv) => {
              setSaveModalState({
                isOpen: true,
                content: cleanCsv,
                defaultFilename: stagedUpload.filename,
                onSaved: () => {
                  setStagedUpload(null)
                  setView('visualize')
                },
              })
            }}
          />
        )}

        {/* VIEW 3: DATASET EDITOR (Normal editor, only for saved datasets) */}
        {view === 'editor' && (
          <DatasetEditor
            filename={filename || selectedDatasetFilename || 'benchmark.csv'}
            records={records}
            rawCsv={rawCsv}
            validation={validation}
            isValidating={isValidating}
            apiOnline={apiOnline}
            onBack={() => setView(editorOriginView)}
            backLabel={editorOriginView === 'visualize' ? 'Back to Analysis' : 'Back to Datasets'}
            onSave={saveDataset}
            onSaveAndVisualize={async (fn, content) => {
              await saveDataset(fn, content)
              setView('visualize')
            }}
            onRevalidate={async (customCsv) => {
              return await validateDataset(customCsv)
            }}
            onUpdateRecords={updateRecords}
          />
        )}

        {/* VIEW 4: VISUALIZATION & STATISTICAL ANALYSIS WORKSPACE */}
        {view === 'visualize' && (
          <VisualizeWorkspace
            filename={filename || selectedDatasetFilename || 'benchmark.csv'}
            selectedDatasetFilename={selectedDatasetFilename}
            rawCsv={rawCsv}
            records={records}
            summary={summary}
            analysis={analysis}
            alpha={alpha}
            isAnalyzing={isAnalyzing}
            apiOnline={apiOnline}
            activeTab={workspaceTab}
            onTabChange={setWorkspaceTab}
            initialTestType={agentTestType}
            initialTableType={agentTableType}
            initialMetric={agentMetric}
            onAlphaChange={setAlpha}
            onRunAnalysis={runAnalysis}
            onBackToHub={() => setView('hub')}
            onOpenEditor={() => {
              setEditorOriginView('visualize')
              setView('editor')
            }}
            onOpenChat={() => setIsChatOpen(true)}
            isReadonlyDataset={isActiveDatasetReadonly}
          />
        )}
      </main>

      {/* Floating Action Button for AI Consultant (always visible; shows deployment notice if disabled) */}
      {!isChatOpen && (
        <button
          type="button"
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2 px-3.5 py-2.5 sm:px-4 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs shadow-lg hover:shadow-primary/25 hover:scale-105 transition-all duration-200 cursor-pointer"
          aria-label="Ask Statistical Consultant"
        >
          {isChatLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">
            {isChatLoading ? 'Advisor is generating response...' : 'Ask Statistical Consultant'}
          </span>
        </button>
      )}

      {/* Embedded AI Consultant Drawer */}
      <ChatDrawer
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        messages={messages}
        isLoading={isChatLoading}
        error={chatError}
        attachment={chatAttachment}
        onAttachFile={attachChatFile}
        onClearAttachment={clearChatAttachment}
        onSendMessage={sendChatMessage}
        onClearHistory={clearChatHistory}
        onOpenSettings={() =>
          setSettingsModal({
            isOpen: true,
            initialTab: chatStatus.allow_provider_config ? 'ai' : 'server',
          })
        }
        chatStatus={chatStatus}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={settingsModal.isOpen}
        onClose={() => setSettingsModal((prev) => ({ ...prev, isOpen: false }))}
        apiOnline={apiOnline}
        onRefreshHealth={() => {
          checkHealth()
          refreshChatStatus()
        }}
        initialTab={settingsModal.initialTab}
        plugins={plugins}
        onRefreshPlugins={refreshPlugins}
        chatStatus={chatStatus}
        multiuserMode={multiuserMode}
      />

      {/* Case 1: Missing Column Rejection Warning Modal */}
      {rejectedDatasetInfo && (
        <MissingColumnWarningModal
          isOpen={!!rejectedDatasetInfo}
          filename={rejectedDatasetInfo.filename}
          missingColumns={rejectedDatasetInfo.missingColumns}
          columnCount={rejectedDatasetInfo.columnCount}
          onAcknowledge={() => setRejectedDatasetInfo(null)}
        />
      )}

      {/* Case 2: Column Mapping Wizard Modal (Upload flow) */}
      {mappingWizardInfo && (
        <ColumnMappingModal
          isOpen={!!mappingWizardInfo}
          filename={mappingWizardInfo.filename}
          structureResult={mappingWizardInfo.structureResult}
          onConfirmMapping={handleConfirmMappingFromUpload}
          onCancel={() => setMappingWizardInfo(null)}
        />
      )}

      {/* Case 3: Save Dataset with Custom Name & Conflict Check Modal */}
      {saveModalState && (
        <SaveDatasetModal
          isOpen={saveModalState.isOpen}
          defaultFilename={saveModalState.defaultFilename}
          existingDatasets={datasets}
          onCancel={() => setSaveModalState(null)}
          onConfirm={handleConfirmSaveDataset}
        />
      )}
    </div>
  )
}

export default App
