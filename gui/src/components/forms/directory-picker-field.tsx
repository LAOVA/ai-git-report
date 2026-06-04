import { FolderPlus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function DirectoryPickerField({
  values,
  onBrowse,
  onChange,
  onRemove,
  onAddEmpty,
  title,
  placeholder,
}: {
  values: string[]
  onBrowse: () => void
  onChange: (index: number, value: string) => void
  onRemove: (index: number) => void
  onAddEmpty: () => void
  title: string
  placeholder: string
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Label>{title}</Label>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onAddEmpty}>
            新增一行
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={onBrowse}>
            <FolderPlus className="h-4 w-4" />
            选择目录
          </Button>
        </div>
      </div>

      {values.length > 0 ? (
        <div className="space-y-3">
          {values.map((value, index) => (
            <div key={`${index}-${value}`} className="flex gap-3">
              <Input
                value={value}
                placeholder={placeholder}
                onChange={(event) => onChange(index, event.target.value)}
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onRemove(index)}
                aria-label={`删除目录 ${index + 1}`}
                title="删除目录"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border/80 bg-background/50 px-4 py-5 text-sm text-muted-foreground">
          还没有添加目录。你可以手动填写路径，或者点击“选择目录”逐个添加。
        </div>
      )}
    </div>
  )
}
