import { useState } from "react"
import { Eye, FileCode2, FileText } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { SectionHeading } from "@/components/shared/section-heading"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import type { ReportOutputFormat } from "@/types/app"

export function MarkdownPreview({
  title,
  description,
  content,
  format,
}: {
  title: string
  description: string
  content: string
  format: ReportOutputFormat
}) {
  const [mode, setMode] = useState<"preview" | "source">("preview")

  return (
    <Card className="bg-white/75">
      <CardHeader>
        <SectionHeading title={title} description={description} />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant={mode === "preview" ? "default" : "outline"} onClick={() => setMode("preview")}>
              <Eye className="h-3.5 w-3.5" />
              渲染预览
            </Button>
            <Button type="button" size="sm" variant={mode === "source" ? "default" : "outline"} onClick={() => setMode("source")}>
              <FileCode2 className="h-3.5 w-3.5" />
              Markdown 源码
            </Button>
          </div>

          <div className="max-h-[520px] overflow-y-auto rounded-[1.25rem] border border-border/70 bg-stone-950 p-4 shadow-inner">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">
              {mode === "preview" ? <Eye className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
              {mode === "preview" ? "Preview" : format}
            </div>

            {mode === "preview" ? (
              <div className="max-w-none text-sm leading-7 text-stone-100">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ ...props }) => <a className="text-emerald-300 underline underline-offset-4" {...props} />,
                    blockquote: ({ ...props }) => (
                      <blockquote className="my-4 border-l-4 border-emerald-400/50 pl-4 text-stone-300" {...props} />
                    ),
                    code: ({ className, children, ...props }) => {
                      const isBlock = typeof className === "string" && className.length > 0
                      if (!isBlock) {
                        return (
                          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.95em] text-emerald-200" {...props}>
                            {children}
                          </code>
                        )
                      }

                      return (
                        <code className="block overflow-x-auto rounded-2xl bg-black/30 p-4 font-mono text-sm text-stone-100" {...props}>
                          {children}
                        </code>
                      )
                    },
                    h1: ({ ...props }) => <h1 className="mb-4 text-2xl font-semibold text-white" {...props} />,
                    h2: ({ ...props }) => <h2 className="mb-3 mt-8 text-xl font-semibold text-white" {...props} />,
                    h3: ({ ...props }) => <h3 className="mb-2 mt-6 text-lg font-semibold text-white" {...props} />,
                    hr: ({ ...props }) => <hr className="my-6 border-white/10" {...props} />,
                    li: ({ ...props }) => <li className="my-1" {...props} />,
                    ol: ({ ...props }) => <ol className="my-3 list-decimal pl-6 text-stone-200" {...props} />,
                    p: ({ ...props }) => <p className="my-3 text-stone-200" {...props} />,
                    pre: ({ ...props }) => <pre className="my-4 overflow-x-auto rounded-2xl bg-black/30 p-4" {...props} />,
                    table: ({ ...props }) => <table className="my-4 w-full border-collapse text-left" {...props} />,
                    td: ({ ...props }) => <td className="border border-white/10 px-3 py-2 align-top" {...props} />,
                    th: ({ ...props }) => <th className="border border-white/10 bg-white/5 px-3 py-2 font-semibold" {...props} />,
                    ul: ({ ...props }) => <ul className="my-3 list-disc pl-6 text-stone-200" {...props} />,
                  }}
                >
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-6 text-stone-100">{content}</pre>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
