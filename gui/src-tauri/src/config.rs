use crate::types::{Config, GitConfig, LLMConfig, LLMProfile, OutputConfig, ReportConfig, ReportOutputFormat};
use std::fs;
use std::path::Path;

const UTF8_BOM: &[u8; 3] = b"\xEF\xBB\xBF";

pub fn load_config(config_path: Option<&str>) -> Result<Config, String> {
    let default_config = default_config_with_prompts();

    if let Some(path) = config_path {
        let content = read_utf8_text(Path::new(path))?;
        let yaml_config: Config = serde_yaml::from_str(&content).map_err(|e| e.to_string())?;
        return Ok(normalize_config(deep_merge(default_config, yaml_config)));
    }

    let default_paths = vec![
        Path::new("config/default.yaml"),
        Path::new("config/default.yml"),
        Path::new(".gitdiary.yaml"),
        Path::new(".gitdiary.yml"),
    ];

    for path in default_paths {
        if path.exists() {
            if let Ok(content) = read_utf8_text(path) {
                if let Ok(yaml_config) = serde_yaml::from_str::<Config>(&content) {
                    return Ok(normalize_config(deep_merge(default_config, yaml_config)));
                }
            }
        }
    }

    Ok(normalize_config(default_config))
}

fn deep_merge(target: Config, source: Config) -> Config {
    Config {
        projects: if source.projects.is_empty() {
            target.projects
        } else {
            source.projects
        },
        git: GitConfig {
            scan: if source.git.scan.roots.is_empty() && source.git.scan.excludes.is_empty() {
                target.git.scan
            } else {
                source.git.scan
            },
            extract: if source.git.extract.max_count == 300 && source.git.extract.since.is_none() {
                target.git.extract
            } else {
                source.git.extract
            },
        },
        llm: if source.llm.model.is_empty() {
            target.llm
        } else {
            source.llm
        },
        llm_profiles: if source.llm_profiles.is_empty() {
            target.llm_profiles
        } else {
            source.llm_profiles
        },
        active_llm_profile_id: source.active_llm_profile_id.or(target.active_llm_profile_id),
        output: OutputConfig {
            dir: if source.output.dir == "./output" {
                target.output.dir
            } else {
                source.output.dir
            },
            format: ReportOutputFormat::Markdown,
        },
        report: ReportConfig {
            daily: source.report.daily,
            weekly: source.report.weekly,
            daily_prompt: if source.report.daily_prompt.trim().is_empty() {
                target.report.daily_prompt
            } else {
                source.report.daily_prompt
            },
            weekly_prompt: if source.report.weekly_prompt.trim().is_empty() {
                target.report.weekly_prompt
            } else {
                source.report.weekly_prompt
            },
        },
    }
}

pub fn save_config(config: &Config, path: &str) -> Result<(), String> {
    let normalized = normalize_config(config.clone());
    let content = serde_yaml::to_string(&normalized).map_err(|e| e.to_string())?;
    write_utf8_text(path, &content)
}

pub fn get_default_config_yaml() -> String {
    r#"# GitDiary Configuration

projects:
  - name: my-project
    path: ./path/to/project

git:
  scan:
    roots: []
    excludes:
      - node_modules
      - vendor
      - .venv
      - __pycache__
      - dist
      - build
      - .next
      - .nuxt
      - target
      - .idea
      - .vscode
    max_depth: 10
  extract:
    max_count: 300
    exclude_merges: true

llm:
  provider: zhipu
  model: glm-4.7-flash
  base_url: https://open.bigmodel.cn/api/paas/v4
  temperature: 0.4

llm_profiles:
  - id: zhipu-glm-4-7-flash
    name: GLM-4.7 Flash
    group: 默认分组
    provider: zhipu
    model: glm-4.7-flash
    base_url: https://open.bigmodel.cn/api/paas/v4
    temperature: 0.4

active_llm_profile_id: zhipu-glm-4-7-flash

output:
  dir: ./output
  format: markdown

report:
  daily:
    include_diff: false
    include_stats: true
  weekly:
    include_diff: false
  daily_prompt: |
    你是一名专业的开发日报分析助手。请根据以下 Git 提交记录生成一份开发日报。
    ## 日期:
    {{日期}}
    **{{项目名称}}**
    {{分支名称}}
    {{统计信息}}

    ## 提交记录:
    {{提交记录}}

    ## 总结
    {{用 2-3 句话总结今天的工作}}

    ## 模块
    {{列出今天涉及的模块、功能点、问题修复或优化事项，每行一个}}

    ## 代码质量
    {{简要评价代码质量、风险和完成度}}

    ## 明日计划
    {{规划明天的工作}}
  weekly_prompt: |
    你是一名专业的开发周报分析助手。请根据以下Git 提交记录生成一份本周周报。
    ## 每日报告:
    {{日报汇总}}

    ## 周次: 
    第 {{周次}} 周
    {{周的日期范围}}

    ##每日总结
    {{从每日各报告获取各日的总结}}

    ## 本周总结
    {{用 3-5 句话总结本周的工作}}

    ## 下周计划
    {{规划下周的工作}}
"#
    .to_string()
}

fn default_config_with_prompts() -> Config {
    let mut config = Config::default();
    config.report.daily_prompt = crate::prompt_templates::default_daily_prompt_template();
    config.report.weekly_prompt = crate::prompt_templates::default_weekly_prompt_template();
    normalize_config(config)
}

pub fn normalize_config(mut config: Config) -> Config {
    if config.llm_profiles.is_empty() {
        config.llm_profiles.push(profile_from_llm(
            config.active_llm_profile_id.clone().unwrap_or_else(|| "default".to_string()),
            "默认模型".to_string(),
            "默认分组".to_string(),
            &config.llm,
        ));
    }

    if let Some(active_id) = config.active_llm_profile_id.clone() {
        if let Some(profile) = config.llm_profiles.iter().find(|item| item.id == active_id) {
            config.llm = llm_from_profile(profile);
            return config;
        }
    }

    if let Some(profile) = config.llm_profiles.first() {
        config.active_llm_profile_id = Some(profile.id.clone());
        config.llm = llm_from_profile(profile);
    }

    config
}

fn llm_from_profile(profile: &LLMProfile) -> LLMConfig {
    LLMConfig {
        provider: profile.provider.clone(),
        model: profile.model.clone(),
        base_url: profile.base_url.clone(),
        api_key: profile.api_key.clone(),
        temperature: profile.temperature,
    }
}

fn profile_from_llm(id: String, name: String, group: String, llm: &LLMConfig) -> LLMProfile {
    LLMProfile {
        id,
        name,
        group,
        provider: llm.provider.clone(),
        model: llm.model.clone(),
        base_url: llm.base_url.clone(),
        api_key: llm.api_key.clone(),
        temperature: llm.temperature,
    }
}

fn read_utf8_text(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let bytes = bytes.strip_prefix(UTF8_BOM).unwrap_or(&bytes);
    String::from_utf8(bytes.to_vec()).map_err(|e| format!("Failed to decode UTF-8 file {}: {}", path.display(), e))
}

fn write_utf8_text(path: &str, content: &str) -> Result<(), String> {
    let mut bytes = Vec::with_capacity(UTF8_BOM.len() + content.len());
    bytes.extend_from_slice(UTF8_BOM);
    bytes.extend_from_slice(content.as_bytes());
    fs::write(path, bytes).map_err(|e| e.to_string())
}
