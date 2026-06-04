import { LoaderCircle } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"

export function LoadingState({ title }: { title: string }) {
  return (
    <Card className="border-dashed bg-white/50">
      <CardContent className="flex min-h-[180px] flex-col items-center justify-center gap-3 text-center">
        <LoaderCircle className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
      </CardContent>
    </Card>
  )
}
