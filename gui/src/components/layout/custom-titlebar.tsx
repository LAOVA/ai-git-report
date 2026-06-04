import { invoke } from "@tauri-apps/api/core"
import { AlertCircle, CheckCircle2, Info, Minus, X } from "lucide-react"
import { useEffect, useState, type MouseEvent, type ReactNode } from "react"

import { cn } from "@/lib/utils"
import type { AppTab, NoticeState } from "@/types/app"

const tabMeta: Record<AppTab, { label: string; description: string }> = {
  report: {
    label: "报告生成",
    description: "统一生成日报与周报，并为后续扩展预留入口。",
  },
  logs: {
    label: "运行日志",
    description: "查看运行记录与历史日志文件。",
  },
  settings: {
    label: "工作台设置",
    description: "管理模型、报告规则、输出目录与 Git 参数。",
  },
}

const noticeMeta = {
  error: {
    icon: AlertCircle,
    className: "border-destructive/30 bg-destructive/10 text-destructive",
    panelClassName: "border-rose-200 bg-rose-50 text-rose-600",
    messageClassName: "bg-rose-100 text-rose-700",
  },
  success: {
    icon: CheckCircle2,
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
    panelClassName: "border-emerald-200 bg-emerald-50 text-emerald-700",
    messageClassName: "bg-emerald-100 text-emerald-800",
  },
  info: {
    icon: Info,
    className: "border-primary/20 bg-primary/10 text-primary",
    panelClassName: "border-teal-200 bg-teal-50 text-teal-700",
    messageClassName: "bg-teal-100 text-teal-800",
  },
} as const

export function CustomTitleBar({
  activeTab,
  notice,
  onNoticeDismiss,
}: {
  activeTab: AppTab
  notice: NoticeState | null
  onNoticeDismiss: () => void
}) {
  const meta = tabMeta[activeTab]
  const noticeConfig = notice ? noticeMeta[notice.tone] : null
  const NoticeIcon = noticeConfig?.icon
  const noticeMessage = notice?.message ?? ""
  const [detailNotice, setDetailNotice] = useState<NoticeState | null>(null)
  const detailNoticeConfig = detailNotice ? noticeMeta[detailNotice.tone] : null

  useEffect(() => {
    if (!detailNotice) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDetailNotice(null)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [detailNotice])

  const handleStartDrag = async (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0) return

    const target = event.target as HTMLElement | null
    if (target?.closest("[data-no-window-drag='true']")) return

    await invoke("start_drag_window")
  }

  const handleMinimize = async () => {
    await invoke("minimize_window")
  }

  const handleClose = async () => {
    await invoke("close_window")
  }

  const handleOpenNotice = () => {
    if (!notice) return
    setDetailNotice(notice)
  }

  return (
    <>
      <header
        onMouseDownCapture={(event) => {
          void handleStartDrag(event)
        }}
        className="window-drag-region flex h-14 items-center gap-4 rounded-[1.35rem] border border-white/60 bg-white/75 px-4 shadow-panel backdrop-blur-md"
      >
        <div className="flex min-w-0 flex-1 cursor-move items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-emerald-400 to-teal-500 text-slate-950 shadow-sm">
            <span className="text-sm font-black tracking-tight">GD</span>
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">GitDiary</div>
            <div className="truncate text-xs text-muted-foreground">
              {meta.label} · {meta.description}
            </div>
          </div>
        </div>

        <div className="hidden min-w-0 flex-1 lg:flex lg:justify-center">
          {noticeConfig && NoticeIcon ? (
            <div
              data-no-window-drag="true"
              onClick={handleOpenNotice}
              className={cn(
                "flex h-10 w-full max-w-[620px] min-w-0 cursor-pointer items-center gap-2 rounded-2xl border px-4 text-sm shadow-sm transition hover:brightness-[0.98]",
                noticeConfig.className,
              )}
              title="点击查看完整消息"
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  handleOpenNotice()
                }
              }}
            >
              <NoticeIcon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-left font-medium">{noticeMessage}</span>
              <button
                type="button"
                data-no-window-drag="true"
                onClick={(event) => {
                  event.stopPropagation()
                  onNoticeDismiss()
                }}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/20 bg-white/50 transition hover:bg-white/80"
                aria-label="关闭消息"
                title="关闭消息"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="h-10 w-full max-w-[620px]" aria-hidden="true" />
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <WindowControlButton label="最小化" onClick={handleMinimize}>
            <Minus className="h-4 w-4" />
          </WindowControlButton>
          <WindowControlButton label="关闭" onClick={handleClose} intent="danger">
            <X className="h-4 w-4" />
          </WindowControlButton>
        </div>
      </header>

      {detailNotice ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          data-no-window-drag="true"
          onClick={() => {
            setDetailNotice(null)
          }}
        >
          <div
            className={cn(
              "w-full max-w-[640px] rounded-[1.75rem] border p-5 shadow-[0_24px_80px_rgba(15,23,42,0.18)]",
              detailNoticeConfig?.panelClassName,
            )}
            onClick={(event) => {
              event.stopPropagation()
            }}
          >
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-emerald-400 to-teal-500 text-slate-950 shadow-sm">
                <span className="text-sm font-black tracking-tight">GD</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-4">
                  <div
                    className={cn(
                      "min-w-0 flex-1 rounded-2xl px-4 py-3 text-sm leading-7",
                      detailNoticeConfig?.messageClassName,
                    )}
                  >
                    {detailNotice.message}
                  </div>
                  <button
                    type="button"
                    data-no-window-drag="true"
                    onClick={() => {
                      setDetailNotice(null)
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-current/20 bg-white text-current transition hover:bg-slate-50"
                    aria-label="关闭详情"
                    title="关闭详情"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

function WindowControlButton({
  children,
  label,
  onClick,
  intent = "default",
}: {
  children: ReactNode
  label: string
  onClick: () => void | Promise<void>
  intent?: "default" | "danger"
}) {
  const handlePress = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    void onClick()
  }

  return (
    <button
      type="button"
      data-no-window-drag="true"
      className={cn(
        "window-no-drag flex h-9 w-9 items-center justify-center rounded-xl border transition",
        intent === "danger"
          ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
          : "border-border/70 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
      aria-label={label}
      title={label}
      onMouseDown={(event) => {
        event.stopPropagation()
      }}
      onClick={handlePress}
    >
      {children}
    </button>
  )
}
