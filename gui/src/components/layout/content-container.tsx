import type { ReactNode } from "react"

export function ContentContainer({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 gap-6 overflow-y-auto pr-1">{children}</div>
}
