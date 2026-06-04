import { FolderOpen } from "lucide-react"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { SectionHeading } from "@/components/shared/section-heading"

export function PathDisplay({ title, path }: { title: string; path: string }) {
  return (
    <Card className="bg-white/75">
      <CardHeader>
        <SectionHeading title={title} description="最近一次生成输出的位置" />
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-background/70 p-4">
          <FolderOpen className="mt-0.5 h-4 w-4 text-primary" />
          <p className="break-all font-mono text-sm text-muted-foreground">{path}</p>
        </div>
      </CardContent>
    </Card>
  )
}
