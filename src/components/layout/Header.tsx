import React, { useState, useRef, useEffect } from 'react'
import {
  AppWindow,
  BookOpen,
  Database,
  Globe,
  Layers,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { SettingsModal } from './SettingsModal'
import { useAppearance, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } from '../../context/AppearanceContext'

interface HeaderProps {
  isTauri: boolean
  apiOnline: boolean
  onNavigateHub: () => void
  onNavigatePareto?: () => void
  isParetoActive?: boolean
  hasParetoPlugin?: boolean
  onNavigateGuide?: () => void
  isGuideActive?: boolean
  onRefreshHealth: () => void
  onToggleChat?: () => void
  isChatOpen?: boolean
  onOpenSettings?: (tab?: 'server' | 'ai') => void
}

export const Header: React.FC<HeaderProps> = ({
  isTauri,
  apiOnline,
  onNavigateHub,
  onNavigatePareto,
  isParetoActive = false,
  hasParetoPlugin = false,
  onNavigateGuide,
  isGuideActive = false,
  onRefreshHealth,
  onOpenSettings,
}) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { theme, toggleTheme, zoom, setZoom, zoomIn, zoomOut, resetZoom } = useAppearance()

  // Decouple drag/hold interactions from document reflow to eliminate layout oscillation
  const [localZoom, setLocalZoom] = useState(zoom)
  const isPointerDownRef = useRef(false)

  // Keep localZoom in sync when zoom changes externally (e.g. + / - buttons or reset)
  useEffect(() => {
    if (!isPointerDownRef.current) {
      setLocalZoom(zoom)
    }
  }, [zoom])

  // Commit zoom when pointer is released anywhere on screen
  useEffect(() => {
    const handleGlobalPointerUp = () => {
      if (isPointerDownRef.current) {
        isPointerDownRef.current = false
        setZoom(localZoom)
      }
    }
    window.addEventListener('pointerup', handleGlobalPointerUp)
    window.addEventListener('pointercancel', handleGlobalPointerUp)
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp)
      window.removeEventListener('pointercancel', handleGlobalPointerUp)
    }
  }, [localZoom, setZoom])

  const renderZoomControl = (compact = false) => (
    <div
      className={`flex items-center gap-1 sm:gap-1.5 rounded-lg border border-border bg-card px-2 shadow-xs h-9 shrink-0 select-none ${
        compact ? 'w-full justify-between' : ''
      }`}
      title={`Zoom: ${localZoom}% (click percentage to reset to 100%)`}
      role="group"
      aria-label="Zoom control"
    >
      <button
        type="button"
        onClick={zoomOut}
        disabled={zoom <= MIN_ZOOM}
        className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
        title={`Zoom out (-${ZOOM_STEP}%)`}
        aria-label="Zoom out"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>

      <input
        type="range"
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        step={ZOOM_STEP}
        value={localZoom}
        onPointerDown={() => {
          isPointerDownRef.current = true
        }}
        onChange={(e) => {
          const val = Number(e.target.value)
          setLocalZoom(val)
          if (!isPointerDownRef.current) {
            setZoom(val)
          }
        }}
        onPointerUp={(e) => {
          isPointerDownRef.current = false
          const val = Number((e.target as HTMLInputElement).value)
          setLocalZoom(val)
          setZoom(val)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault()
            zoomIn()
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault()
            zoomOut()
          }
        }}
        style={
          {
            '--zoom-percent': `${((localZoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%`,
          } as React.CSSProperties
        }
        className={`zoom-slider cursor-pointer ${compact ? 'flex-1 mx-2' : 'w-[84px] xl:w-[100px]'}`}
        title={`Zoom level: ${localZoom}%`}
        aria-label="Zoom slider"
      />

      <button
        type="button"
        onClick={zoomIn}
        disabled={zoom >= MAX_ZOOM}
        className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
        title={`Zoom in (+${ZOOM_STEP}%)`}
        aria-label="Zoom in"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={resetZoom}
        className="text-[11px] font-mono font-medium text-muted-foreground hover:text-primary hover:bg-muted/60 rounded px-1 py-0.5 transition-colors cursor-pointer select-none tabular-nums shrink-0 min-w-[34px] text-center"
        title="Reset zoom to 100%"
        aria-label="Reset zoom to 100%"
      >
        {localZoom}%
      </button>
    </div>
  )

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-xs">
        <div className="max-w-7xl mx-auto flex min-h-14 sm:min-h-[64px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 py-1.5">
          {/* Left: Branding & Desktop Mode Switcher */}
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false)
                onNavigateHub()
              }}
              className="flex items-center gap-2 sm:gap-3 text-left group cursor-pointer focus:outline-none min-w-0 shrink-0"
            >
              <img
                src="/saes-logo.svg"
                alt="SAES Logo"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shadow-xs group-hover:scale-105 transition-transform duration-200 object-contain shrink-0"
              />
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-bold tracking-tight text-foreground text-base sm:text-lg leading-none">
                  SAES
                </span>
                <span className="hidden sm:inline-flex text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono font-medium">
                  v{__APP_VERSION__}
                </span>
                {isTauri ? (
                  <Badge
                    variant="secondary"
                    className="hidden sm:inline-flex gap-1 text-[10px] font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800 py-0.5"
                  >
                    <AppWindow className="w-2.5 h-2.5" /> Desktop
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="hidden sm:inline-flex gap-1 text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 py-0.5"
                  >
                    <Globe className="w-2.5 h-2.5" /> Web
                  </Badge>
                )}
              </div>
            </button>

            {/* Primary Mode Switcher (Desktop md+) */}
            {hasParetoPlugin && onNavigatePareto && (
              <div
                className="hidden md:flex items-center rounded-lg border border-border bg-muted/60 p-0.5 ml-1 shadow-2xs shrink-0"
                role="tablist"
                aria-label="SAES Workspace Mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isParetoActive && !isGuideActive}
                  onClick={onNavigateHub}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    !isParetoActive && !isGuideActive
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 text-primary" />
                  Benchmarks
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isParetoActive}
                  onClick={onNavigatePareto}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isParetoActive
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  Pareto &amp; EAF
                </button>
              </div>
            )}
          </div>

          {/* Right: Compact controls on mobile, full bar on desktop */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Guide button (desktop md+) */}
            {onNavigateGuide && (
              <Button
                type="button"
                variant={isGuideActive ? 'default' : 'outline'}
                size="sm"
                onClick={onNavigateGuide}
                className={`hidden md:inline-flex h-9 gap-1.5 text-xs font-medium cursor-pointer shadow-xs shrink-0 ${
                  isGuideActive ? '' : 'border-border bg-card hover:bg-muted/50 text-foreground'
                }`}
                title="Open SAES Data Format & Interactive Tutorial"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Guide &amp; Tutorial</span>
                <span className="lg:hidden">Guide</span>
              </Button>
            )}

            {/* Zoom Range Slider Control (desktop lg+) */}
            <div className="hidden lg:block">{renderZoomControl(false)}</div>

            {/* Theme Toggle Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="h-8 w-8 sm:h-9 sm:w-9 p-0 cursor-pointer shadow-xs border-border bg-card hover:bg-muted/50 text-foreground shrink-0"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </Button>

            {/* Settings modal trigger with API status color */}
            <button
              type="button"
              onClick={() => (onOpenSettings ? onOpenSettings('ai') : setIsSettingsOpen(true))}
              className={`flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-md border transition-colors shadow-xs cursor-pointer shrink-0 ${
                apiOnline
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-600 hover:bg-emerald-100/70 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-900/50'
                  : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-900/50'
              }`}
              aria-label={apiOnline ? 'API Connected — Settings' : 'API Disconnected — Settings'}
              title={
                apiOnline
                  ? 'API Connected — Click to open settings'
                  : 'API Disconnected — Click to open settings'
              }
            >
              <Settings className={`w-4 h-4 ${apiOnline ? '' : 'animate-pulse'}`} />
            </button>

            {/* Mobile / Tablet Menu Toggle (< lg) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="lg:hidden h-8 w-8 sm:h-9 sm:w-9 p-0 cursor-pointer shadow-xs border-border bg-card hover:bg-muted/50 text-foreground shrink-0"
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Collapsible Mobile / Tablet Navigation & Zoom Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-border/70 bg-background/98 px-3 sm:px-6 py-3 space-y-3 shadow-md animate-in slide-in-from-top-2 duration-150">
            {/* Mode Switcher on < md */}
            {hasParetoPlugin && onNavigatePareto && (
              <div
                className="grid grid-cols-2 gap-2 md:hidden"
                role="tablist"
                aria-label="SAES Workspace Mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isParetoActive && !isGuideActive}
                  onClick={() => {
                    onNavigateHub()
                    setIsMobileMenuOpen(false)
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    !isParetoActive && !isGuideActive
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-card text-foreground border-border hover:bg-muted/60'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  Benchmarks
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isParetoActive}
                  onClick={() => {
                    onNavigatePareto()
                    setIsMobileMenuOpen(false)
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    isParetoActive
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-card text-foreground border-border hover:bg-muted/60'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Pareto &amp; EAF
                </button>
              </div>
            )}

            {/* Guide button on < md */}
            {onNavigateGuide && (
              <Button
                type="button"
                variant={isGuideActive ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  onNavigateGuide()
                  setIsMobileMenuOpen(false)
                }}
                className="w-full md:hidden h-9 justify-center gap-2 text-xs font-semibold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Guide &amp; Tutorial
              </Button>
            )}

            {/* Zoom slider on < lg */}
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground">Zoom control</span>
              {renderZoomControl(true)}
            </div>

            {/* Version & Runtime info on < sm */}
            <div className="flex sm:hidden items-center justify-between pt-2 border-t border-border/60 text-[11px] text-muted-foreground">
              <span className="font-mono">SAES v{__APP_VERSION__}</span>
              <span className="inline-flex items-center gap-1">
                {isTauri ? (
                  <>
                    <AppWindow className="w-3 h-3 text-sky-500" /> Desktop
                  </>
                ) : (
                  <>
                    <Globe className="w-3 h-3 text-indigo-500" /> Web
                  </>
                )}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Settings Modal (fallback if onOpenSettings not managed externally) */}
      {!onOpenSettings && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          apiOnline={apiOnline}
          onRefreshHealth={onRefreshHealth}
        />
      )}
    </>
  )
}
