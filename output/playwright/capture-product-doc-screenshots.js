async (page) => {
  const root = "E:/project/ai-git-report/output/playwright/product-doc";
  const delay = (ms) => page.waitForTimeout(ms);

  const defaultConfig = {
    llm: {
      provider: "OpenAI",
      model: "gpt-4o-mini",
      base_url: "https://api.openai.com/v1",
      api_key: "",
      temperature: 0.3,
    },
    llm_profiles: [
      {
        id: "default",
        name: "gpt-4o-mini",
        group: "OpenAI",
        provider: "OpenAI",
        model: "gpt-4o-mini",
        base_url: "https://api.openai.com/v1",
        api_key: "",
        temperature: 0.3,
      },
    ],
    active_llm_profile_id: "default",
    git: {
      scan: {
        roots: ["E:\\project"],
        max_depth: 5,
      },
      extract: {
        max_count: 200,
        exclude_merges: true,
      },
    },
    report: {
      daily_prompt: "请基于 {{日期}} 的 {{提交记录}} 生成结构清晰的开发日报。",
      weekly_prompt: "请基于 {{周的日期范围}} 和 {{日报汇总}} 生成本周工作周报。",
      daily: {
        include_stats: true,
        include_diff: false,
      },
      weekly: {
        include_stats: true,
        include_diff: false,
      },
    },
    output: {
      dir: "reports",
      format: "markdown",
    },
  };

  await page.addInitScript((config) => {
    let callbackId = 1;
    window.__TAURI_INTERNALS__ = {
      transformCallback(callback) {
        const id = callbackId++;
        window[`_${id}`] = callback;
        return id;
      },
      unregisterCallback(id) {
        delete window[`_${id}`];
      },
      convertFileSrc(path) {
        return path;
      },
      async invoke(cmd, args) {
        if (cmd === "get_config") return config;
        if (cmd === "get_default_report_prompts") {
          return {
            dailyPrompt: config.report.daily_prompt,
            weeklyPrompt: config.report.weekly_prompt,
          };
        }
        if (cmd === "get_selected_repo_paths") return [];
        if (cmd === "save_selected_repo_paths") return null;
        if (cmd === "save_config") return null;
        if (cmd === "scan_repositories" || cmd === "refresh_repositories") {
          const root = args?.path || "E:\\project";
          return [
            {
              name: "ai-git-report",
              path: `${root}\\ai-git-report`,
              branch: "main",
              commit_count: 18,
              last_commit_time: "2026-06-04 17:30",
            },
          ];
        }
        if (cmd === "list_log_files") {
          return [{ date: "2026-06-04", path: "logs/2026-06-04.log" }];
        }
        if (cmd === "get_logs_by_date") {
          return [
            "[17:30:12] 启动 GitDiary 工作台",
            "[17:31:03] 扫描目录 E:\\project",
            "[17:31:06] 发现仓库 ai-git-report",
            "[17:32:18] 生成日报 Markdown 完成",
          ];
        }
        if (cmd.startsWith("plugin:event|")) return 1;
        return null;
      },
    };
  }, defaultConfig);

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("http://127.0.0.1:1420/");
  await delay(900);

  await page.screenshot({ path: `${root}/01-report-page-full.png`, fullPage: true });
  await page.locator("header").screenshot({ path: `${root}/02-top-bar.png` });
  await page.locator("aside").screenshot({ path: `${root}/03-sidebar-nav.png` });
  await page.getByText("输入与执行").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/04-report-input-panel.png`,
  });
  await page.getByText("日报模式").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/05-report-status-panel.png`,
  });
  await page.getByText("生成结果会显示在这里").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/06-report-result-empty.png`,
  });

  await page.getByLabel("报告类型").selectOption("weekly");
  await delay(300);
  await page.screenshot({ path: `${root}/07-report-weekly-mode.png`, fullPage: true });

  await page.getByLabel("报告类型").selectOption("monthly");
  await delay(300);
  await page.screenshot({ path: `${root}/08-report-monthly-mode.png`, fullPage: true });

  await page.getByLabel("运行日志").click();
  await delay(800);
  await page.screenshot({ path: `${root}/09-logs-page-full.png`, fullPage: true });
  await page.getByText("日志文件").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/10-logs-panel.png`,
  });

  await page.getByLabel("工作台设置").click();
  await delay(800);
  await page.screenshot({ path: `${root}/11-settings-page-full.png`, fullPage: true });
  await page.getByText("模型设置").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/12-settings-model-panel.png`,
  });
  await page.getByText("Prompt 设置").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/13-settings-prompt-panel.png`,
  });
  await page.getByText("输出设置").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/14-settings-output-panel.png`,
  });
  await page.getByText("Git 设置").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/15-settings-git-panel.png`,
  });
  await page.getByText("模型管理现在是显式的新建 / 编辑流程").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/16-settings-save-panel.png`,
  });

  await page.getByRole("button", { name: "新建" }).click();
  await delay(300);
  await page.getByText("新建模型配置").locator("xpath=ancestor::*[contains(@class,'rounded')][1]").last().screenshot({
    path: `${root}/17-settings-model-editor.png`,
  });
}
