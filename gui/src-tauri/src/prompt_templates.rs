pub fn default_daily_prompt_template() -> String {
    r#"你是一名专业的开发日报分析助手。请根据以下 Git 提交记录生成一份开发日报。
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
    {{规划明天的工作}}"#
        .to_string()
}

pub fn default_weekly_prompt_template() -> String {
    r#"你是一名专业的开发周报分析助手。请根据以下Git 提交记录生成一份本周周报。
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
    {{规划下周的工作}}"#
        .to_string()
}

fn replace_aliases(template: &str, aliases: &[&str], value: &str) -> String {
    aliases
        .iter()
        .fold(template.to_string(), |result, alias| result.replace(alias, value))
}

pub fn render_daily_prompt(template: &str, date: &str, stats_block: &str, commits: &str) -> String {
    let template = replace_aliases(template, &["{{date}}", "{{日期}}", "{{报告日期}}", "{{当天日期}}"], date);
    let template = replace_aliases(
        &template,
        &["{{stats_block}}", "{{统计信息}}", "{{统计数据}}", "{{提交统计}}"],
        stats_block,
    );
    replace_aliases(
        &template,
        &["{{commits}}", "{{提交记录}}", "{{Git提交记录}}", "{{提交内容}}"],
        commits,
    )
}

pub fn render_weekly_prompt(
    template: &str,
    week_number: u32,
    week_start: &str,
    week_end: &str,
    daily_reports: &str,
) -> String {
    let week_number_value = week_number.to_string();
    let week_range = format!("{} ~ {}", week_start, week_end);

    let template = replace_aliases(
        template,
        &["{{week_number}}", "{{周次}}", "{{第几周}}", "{{本周周次}}"],
        &week_number_value,
    );
    let template = replace_aliases(
        &template,
        &["{{week_start}}", "{{周开始日期}}", "{{本周开始日期}}"],
        week_start,
    );
    let template = replace_aliases(
        &template,
        &["{{week_end}}", "{{周结束日期}}", "{{本周结束日期}}"],
        week_end,
    );
    let template = replace_aliases(
        &template,
        &["{{周的日期范围}}", "{{时间范围}}", "{{本周日期范围}}"],
        &week_range,
    );
    replace_aliases(
        &template,
        &["{{daily_reports}}", "{{日报汇总}}", "{{每日报告}}", "{{日报内容}}"],
        daily_reports,
    )
}
