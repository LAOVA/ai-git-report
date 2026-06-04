import type { ReactNode } from "react"

import { ContentContainer } from "@/components/layout/content-container"
import { CustomTitleBar } from "@/components/layout/custom-titlebar"
import { SidebarNav } from "@/components/layout/sidebar-nav"
import { TopBar } from "@/components/layout/top-bar"
import type { AppTab, NoticeState } from "@/types/app"

export function AppShell({
  activeTab,
  onTabChange,
  selectedPath,
  repoCount,
  notice,
  onNoticeDismiss,
  children,
}: {
  activeTab: AppTab
  onTabChange: (tab: AppTab) => void
  selectedPath: string
  repoCount: number
  notice: NoticeState | null
  onNoticeDismiss: () => void
  children: ReactNode
}) {
  return (
    <div className="app-shell-bg h-screen overflow-hidden text-foreground">
      <div className="mx-auto flex h-full max-w-[1280px] flex-col px-3 pb-3 pt-2 md:px-4 md:pb-4 md:pt-3">
        <CustomTitleBar activeTab={activeTab} notice={notice} onNoticeDismiss={onNoticeDismiss} />

        <div className="mt-3 grid min-h-0 flex-1 gap-3 md:grid-cols-[84px_minmax(0,1fr)]">
          <SidebarNav activeTab={activeTab} onTabChange={onTabChange} />
          <main className="min-w-0 overflow-hidden">
            <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
              <TopBar activeTab={activeTab} selectedPath={selectedPath} repoCount={repoCount} />
              <ContentContainer>{children}</ContentContainer>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
