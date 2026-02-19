import os
from crewai import Agent, Task, Crew, Process, LLM


PROVIDER_CONFIGS = {
    "Google Gemini": {
        "models": ["gemini/gemini-2.5-flash", "gemini/gemini-1.5-pro", "gemini/gemini-1.5-flash"],
        "env_key": "GOOGLE_API_KEY",
    },
    "OpenAI": {
        "models": ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
        "env_key": "OPENAI_API_KEY",
    },
    "Anthropic Claude": {
        "models": [
            "anthropic/claude-sonnet-4-6",
            "anthropic/claude-opus-4-6",
            "anthropic/claude-haiku-4-5-20251001",
        ],
        "env_key": "ANTHROPIC_API_KEY",
    },
    "Ollama (Local)": {
        "models": ["ollama/llama3", "ollama/mistral", "ollama/codellama"],
        "env_key": None,
    },
}


def build_llm(provider: str, model: str, api_key: str) -> LLM:
    config = PROVIDER_CONFIGS.get(provider, {})
    env_key = config.get("env_key")

    if env_key and api_key:
        os.environ[env_key] = api_key

    if provider == "Ollama (Local)":
        return LLM(model=model, temperature=0.7)

    return LLM(model=model, api_key=api_key or os.environ.get(env_key, ""), temperature=0.7)


def _make_data_summary(df_info: dict) -> str:
    return f"""
Dataset Overview:
- Total Rows: {df_info['rows']}
- Columns: {', '.join(df_info['column_names'])}
- Numeric columns: {', '.join(df_info['numeric_cols'])}
- Categorical columns: {', '.join(df_info['categorical_cols'])}

Statistical Summary:
{df_info['stats_str']}

Sample Data (first 5 rows):
{df_info['sample_str']}
""".strip()


def run_analysis(df_info: dict, analysis_type: str, custom_prompt: str,
                 provider: str, model: str, api_key: str) -> str:
    llm = build_llm(provider, model, api_key)
    data_summary = _make_data_summary(df_info)

    analyst = Agent(
        role="Senior Data Analyst",
        goal="Analyze data comprehensively and provide actionable insights",
        backstory=(
            "You are an expert data analyst with 10+ years of experience in business intelligence. "
            "You excel at finding patterns, trends, and anomalies in data."
        ),
        verbose=False,
        allow_delegation=False,
        llm=llm,
    )

    writer = Agent(
        role="Business Report Writer",
        goal="Create clear, professional business reports from data analysis",
        backstory=(
            "You are a professional business analyst skilled at translating complex data findings "
            "into clear, actionable business reports."
        ),
        verbose=False,
        allow_delegation=False,
        llm=llm,
    )

    prompts = {
        "Quick Summary": (
            f"Analyze this dataset and provide a concise summary with key statistics.\n\n{data_summary}",
            "Write a 3-4 paragraph executive summary with 2-3 actionable recommendations.",
        ),
        "Trend Analysis": (
            f"Identify patterns, growth rates, and significant changes across categories.\n\n{data_summary}",
            "Write a trend analysis report with 3 key trends and recommendations.",
        ),
        "Anomaly Detection": (
            f"Identify anomalies, outliers, or unusual patterns in this dataset.\n\n{data_summary}",
            "List anomalies found and their potential business implications.",
        ),
        "Predictive Insights": (
            f"Based on patterns, provide predictive insights and forecasts.\n\n{data_summary}",
            "Write a predictive insights report with forecasts and planning recommendations.",
        ),
        "Custom Analysis": (
            f"{custom_prompt}\n\nDataset:\n{data_summary}",
            "Create a comprehensive report addressing the user's specific analysis request.",
        ),
    }

    analysis_prompt, report_prompt = prompts.get(analysis_type, prompts["Quick Summary"])

    analysis_task = Task(
        description=analysis_prompt,
        agent=analyst,
        expected_output="Detailed analysis with specific findings and insights from the data",
    )
    report_task = Task(
        description=report_prompt,
        agent=writer,
        expected_output="Professional business report with executive summary, findings, and recommendations",
    )

    crew = Crew(
        agents=[analyst, writer],
        tasks=[analysis_task, report_task],
        process=Process.sequential,
        verbose=False,
    )

    result = crew.kickoff()
    return result.raw if hasattr(result, "raw") else str(result)


def run_qa(df_info: dict, question: str, provider: str, model: str, api_key: str) -> str:
    llm = build_llm(provider, model, api_key)
    data_summary = _make_data_summary(df_info)

    analyst = Agent(
        role="Senior Data Analyst",
        goal="Answer specific questions about the dataset accurately",
        backstory="You are an expert data analyst who provides precise, data-backed answers.",
        verbose=False,
        allow_delegation=False,
        llm=llm,
    )

    task = Task(
        description=(
            f"Answer this question about the dataset. Be specific and include numbers.\n\n"
            f"Question: {question}\n\n{data_summary}"
        ),
        agent=analyst,
        expected_output="Clear, specific answer with supporting data and numbers",
    )

    crew = Crew(agents=[analyst], tasks=[task], process=Process.sequential, verbose=False)
    result = crew.kickoff()
    return result.raw if hasattr(result, "raw") else str(result)
