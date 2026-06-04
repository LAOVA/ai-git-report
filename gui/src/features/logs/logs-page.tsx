import { useEffect, useRef } from "react";
import { FileSearch } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageIntro } from "@/components/shared/page-intro";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { fetchLogFiles, fetchLogsByDate } from "@/services/tauri";
import type { LogFileInfo } from "@/types/app";

export function LogsPage({
  logs,
  logFiles,
  selectedLogDate,
  onLogFilesChange,
  onLogsChange,
  onSelectedLogDateChange,
}: {
  logs: string[];
  logFiles: LogFileInfo[];
  selectedLogDate: string;
  onLogFilesChange: (files: LogFileInfo[]) => void;
  onLogsChange: (logs: string[]) => void;
  onSelectedLogDateChange: (date: string) => void;
}) {
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const files = await fetchLogFiles();
        if (!active) return;
        onLogFilesChange(files);
        if (!selectedLogDate && files.length > 0) {
          onSelectedLogDateChange(files[0].date);
        }
      } catch (error) {
        console.error("Failed to load log files:", error);
      }
    };

    void load();
    const interval = window.setInterval(load, 2000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [onLogFilesChange, onSelectedLogDateChange, selectedLogDate]);

  useEffect(() => {
    if (!selectedLogDate) {
      onLogsChange([]);
      return;
    }

    let active = true;

    const load = async () => {
      try {
        const entries = await fetchLogsByDate(selectedLogDate);
        if (active) {
          onLogsChange(entries);
        }
      } catch (error) {
        console.error("Failed to load logs:", error);
      }
    };

    void load();
    const interval = window.setInterval(load, 2000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [onLogsChange, selectedLogDate]);

  useEffect(() => {
    const container = logContainerRef.current;
    if (!container) return;

    container.scrollTop = container.scrollHeight;
  }, [logs.length]);

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Log Console"
        title="查看历史日志与运行记录"
        description="日志页保持实体日志文件模式，并在有新日志写入时自动滚动到底部，方便持续观察生成进度。"
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <SectionHeading
            title="日志文件"
            description="按日期切换实体日志文件，查看历史运行记录。"
          />
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
            <Select
              value={selectedLogDate}
              onChange={(event) => onSelectedLogDateChange(event.target.value)}
            >
              {logFiles.length === 0 ? (
                <option value="">暂无日志</option>
              ) : (
                logFiles.map((file) => (
                  <option key={file.date} value={file.date}>
                    {file.date}
                  </option>
                ))
              )}
            </Select>
            <Button
              variant="secondary"
              onClick={async () => {
                const files = await fetchLogFiles();
                onLogFilesChange(files);
                if (selectedLogDate) {
                  const entries = await fetchLogsByDate(selectedLogDate);
                  onLogsChange(entries);
                }
              }}
            >
              刷新
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <EmptyState
              icon={FileSearch}
              title="当前日期没有日志内容"
              description="选择其他日期，或者先执行一次扫描或生成操作，日志文件就会逐步追加到这里。"
            />
          ) : (
            <div
              ref={logContainerRef}
              className="max-h-[560px] overflow-y-auto rounded-[1.25rem] bg-slate-950 p-4 font-mono text-sm text-slate-100 shadow-soft"
            >
              <div className="space-y-2">
                {logs.map((entry, index) => (
                  <div
                    key={`${index}-${entry}`}
                    className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
                  >
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
