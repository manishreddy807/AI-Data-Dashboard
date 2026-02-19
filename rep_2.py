"""
AI-Powered Data Analysis Dashboard with CrewAI and Gemini API
Interactive dashboard for CSV analysis, visualization, and reporting
"""

import os
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import streamlit as st
from crewai import Agent, Task, Crew, Process, LLM
import json
from typing import List, Dict
import io

# Set page config
st.set_page_config(page_title="AI Data Analysis Dashboard", layout="wide", page_icon="📊")

# Custom CSS for better UI
st.markdown("""
<style>
    .main-header {
        font-size: 2.5rem;
        color: #1f77b4;
        text-align: center;
        margin-bottom: 2rem;
    }
    .metric-card {
        background-color: #f0f2f6;
        padding: 1rem;
        border-radius: 0.5rem;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
</style>
""", unsafe_allow_html=True)

# Initialize session state
if 'df' not in st.session_state:
    st.session_state.df = None
if 'analysis_history' not in st.session_state:
    st.session_state.analysis_history = []
if 'api_key_set' not in st.session_state:
    st.session_state.api_key_set = False

# Title
st.markdown('<h1 class="main-header">🤖 AI-Powered Data Analysis Dashboard</h1>', unsafe_allow_html=True)

# Sidebar for configuration
with st.sidebar:
    st.header("⚙️ Configuration")
    
    # API Key Input
    api_key = st.text_input("Enter Gemini API Key", type="password", help="Get your free API key from https://makersuite.google.com/app/apikey")
    
    if api_key:
        os.environ["GOOGLE_API_KEY"] = api_key
        # Also set for litellm
        os.environ["GEMINI_API_KEY"] = api_key
        st.session_state.api_key_set = True
        st.success("✅ API Key Set!")
    
    st.markdown("---")
    
    # File Upload
    st.header("📁 Upload Data")
    uploaded_file = st.file_uploader("Upload CSV file", type=['csv'])
    
    if uploaded_file:
        try:
            for encoding in ['utf-8', 'latin-1', 'cp1252', 'utf-8-sig']:
                try:
                    uploaded_file.seek(0)
                    st.session_state.df = pd.read_csv(uploaded_file, encoding=encoding)
                    break
                except UnicodeDecodeError:
                    continue
            st.success(f"✅ Loaded {len(st.session_state.df)} rows")
            st.info(f"Columns: {', '.join(st.session_state.df.columns.tolist()[:5])}...")
        except Exception as e:
            st.error(f"Error loading file: {e}")
    
    st.markdown("---")
    
    # Sample Data Option
    if st.button("📊 Load Sample Sales Data"):
        sample_data = {
            'Date': pd.date_range('2024-01-01', periods=100, freq='D'),
            'Product': ['Product A', 'Product B', 'Product C', 'Product D'] * 25,
            'Sales': [100 + i * 10 + (i % 20) * 5 for i in range(100)],
            'Revenue': [1000 + i * 100 + (i % 15) * 50 for i in range(100)],
            'Region': ['North', 'South', 'East', 'West'] * 25,
            'Customer_Satisfaction': [4.0 + (i % 10) * 0.1 for i in range(100)]
        }
        st.session_state.df = pd.DataFrame(sample_data)
        st.success("✅ Sample data loaded!")

# Initialize LLM with proper format
def get_llm():
    if not st.session_state.api_key_set:
        return None
    
    # Configure LLM for Gemini via LiteLLM
    llm = LLM(
        model="gemini/gemini-2.5-flash", # <- CORRECTED MODEL NAME
        api_key=os.environ.get("GOOGLE_API_KEY"),
        temperature=0.7
    )
    return llm
# Create AI Agents
def create_agents(llm):
    # Data Analyst Agent
    data_analyst = Agent(
        role='Senior Data Analyst',
        goal='Analyze data comprehensively and provide actionable insights',
        backstory='You are an expert data analyst with 10+ years of experience in business intelligence. '
                  'You excel at finding patterns, trends, and anomalies in data. '
                  'You provide clear, actionable insights backed by data.',
        verbose=True,
        allow_delegation=False,
        llm=llm
    )
    
    # Visualization Expert Agent
    viz_expert = Agent(
        role='Data Visualization Expert',
        goal='Recommend the best visualizations for data insights',
        backstory='You are a specialist in data visualization with expertise in choosing the right charts '
                  'and graphs to tell compelling data stories. You understand which visualization types '
                  'work best for different types of data and analysis.',
        verbose=True,
        allow_delegation=False,
        llm=llm
    )
    
    # Report Writer Agent
    report_writer = Agent(
        role='Business Report Writer',
        goal='Create clear, professional business reports from data analysis',
        backstory='You are a professional business analyst skilled at translating complex data findings '
                  'into clear, actionable business reports. You write in a professional yet accessible style '
                  'and always include specific recommendations.',
        verbose=True,
        allow_delegation=False,
        llm=llm
    )
    
    return data_analyst, viz_expert, report_writer

# Main Application
if st.session_state.df is not None and st.session_state.api_key_set:
    df = st.session_state.df
    
    # Create tabs
    tab1, tab2, tab3, tab4 = st.tabs(["📊 Overview", "📈 Visualizations", "🤖 AI Analysis", "💬 Q&A"])
    
    # Tab 1: Overview
    with tab1:
        st.header("Data Overview")
        
        col1, col2, col3, col4 = st.columns(4)
        with col1:
            st.metric("Total Rows", len(df))
        with col2:
            st.metric("Total Columns", len(df.columns))
        with col3:
            st.metric("Numeric Columns", len(df.select_dtypes(include=['number']).columns))
        with col4:
            st.metric("Text Columns", len(df.select_dtypes(include=['object']).columns))
        
        st.subheader("Data Preview")
        st.dataframe(df.head(20), use_container_width=True)
        
        st.subheader("Statistical Summary")
        st.dataframe(df.describe(), use_container_width=True)
        
        # Missing values
        st.subheader("Data Quality")
        missing = df.isnull().sum()
        if missing.sum() > 0:
            st.warning(f"Found {missing.sum()} missing values")
            st.dataframe(missing[missing > 0], use_container_width=True)
        else:
            st.success("No missing values found!")
    
    # Tab 2: Visualizations
    with tab2:
        st.header("Interactive Visualizations")
        
        numeric_cols = df.select_dtypes(include=['number']).columns.tolist()
        categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
        
        viz_type = st.selectbox("Select Visualization Type", 
                                ["Line Chart", "Bar Chart", "Scatter Plot", "Box Plot", 
                                 "Histogram", "Pie Chart", "Heatmap", "Area Chart"])
        
        col1, col2 = st.columns(2)
        
        if viz_type in ["Line Chart", "Bar Chart", "Area Chart"]:
            with col1:
                x_axis = st.selectbox("X-Axis", df.columns.tolist())
            with col2:
                y_axis = st.selectbox("Y-Axis", numeric_cols)
            
            color_by = st.selectbox("Color By (optional)", [None] + categorical_cols)
            
            if st.button("Generate Chart"):
                try:
                    if viz_type == "Line Chart":
                        fig = px.line(df, x=x_axis, y=y_axis, color=color_by, title=f"{y_axis} vs {x_axis}")
                    elif viz_type == "Bar Chart":
                        fig = px.bar(df, x=x_axis, y=y_axis, color=color_by, title=f"{y_axis} by {x_axis}")
                    else:  # Area Chart
                        fig = px.area(df, x=x_axis, y=y_axis, color=color_by, title=f"{y_axis} vs {x_axis}")
                    
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating chart: {e}")
        
        elif viz_type == "Scatter Plot":
            with col1:
                x_axis = st.selectbox("X-Axis", numeric_cols)
            with col2:
                y_axis = st.selectbox("Y-Axis", numeric_cols)
            
            size_by = st.selectbox("Size By (optional)", [None] + numeric_cols)
            color_by = st.selectbox("Color By (optional)", [None] + categorical_cols)
            
            if st.button("Generate Chart"):
                try:
                    fig = px.scatter(df, x=x_axis, y=y_axis, size=size_by, color=color_by,
                                   title=f"{y_axis} vs {x_axis}")
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating chart: {e}")
        
        elif viz_type == "Box Plot":
            with col1:
                x_axis = st.selectbox("Category", categorical_cols + [None])
            with col2:
                y_axis = st.selectbox("Value", numeric_cols)
            
            if st.button("Generate Chart"):
                try:
                    fig = px.box(df, x=x_axis, y=y_axis, title=f"Distribution of {y_axis}")
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating chart: {e}")
        
        elif viz_type == "Histogram":
            with col1:
                column = st.selectbox("Column", numeric_cols)
            with col2:
                bins = st.slider("Number of Bins", 10, 100, 30)
            
            if st.button("Generate Chart"):
                try:
                    fig = px.histogram(df, x=column, nbins=bins, title=f"Distribution of {column}")
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating chart: {e}")
        
        elif viz_type == "Pie Chart":
            with col1:
                values = st.selectbox("Values", numeric_cols)
            with col2:
                names = st.selectbox("Names", categorical_cols)
            
            if st.button("Generate Chart"):
                try:
                    grouped = df.groupby(names)[values].sum().reset_index()
                    fig = px.pie(grouped, values=values, names=names, title=f"{values} by {names}")
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating chart: {e}")
        
        elif viz_type == "Heatmap":
            if st.button("Generate Correlation Heatmap"):
                try:
                    corr = df[numeric_cols].corr()
                    fig = px.imshow(corr, text_auto=True, aspect="auto",
                                  title="Correlation Heatmap",
                                  color_continuous_scale='RdBu_r')
                    fig.update_layout(height=600)
                    st.plotly_chart(fig, use_container_width=True)
                except Exception as e:
                    st.error(f"Error creating heatmap: {e}")
    
    # Tab 3: AI Analysis
    with tab3:
        st.header("AI-Powered Analysis")
        
        analysis_type = st.selectbox(
            "Select Analysis Type",
            ["Quick Summary", "Trend Analysis", "Anomaly Detection", "Predictive Insights", "Custom Analysis"]
        )
        
        if analysis_type == "Custom Analysis":
            custom_prompt = st.text_area("Describe what you want to analyze:", 
                                        "Analyze the sales trends and provide key insights...")
        
        if st.button("🚀 Run AI Analysis"):
            with st.spinner("AI Agents are analyzing your data..."):
                try:
                    llm = get_llm()
                    
                    if llm is None:
                        st.error("Please set your Gemini API key first!")
                        st.stop()
                    
                    data_analyst, viz_expert, report_writer = create_agents(llm)
                    
                    # Prepare data summary for agents (keep it concise)
                    data_summary = f"""
Dataset Overview:
- Total Rows: {len(df)}
- Columns: {', '.join(df.columns.tolist())}
- Numeric columns: {', '.join(numeric_cols[:5])}{'...' if len(numeric_cols) > 5 else ''}
- Categorical columns: {', '.join(categorical_cols[:5])}{'...' if len(categorical_cols) > 5 else ''}

Key Statistics:
{df.describe().to_string()}

Sample Data (first 5 rows):
{df.head().to_string()}
                    """
                    
                    # Create tasks based on analysis type
                    if analysis_type == "Quick Summary":
                        analysis_prompt = f"Analyze this dataset and provide a concise summary with key statistics and initial observations.\n\n{data_summary}"
                        report_prompt = "Create a brief executive summary report (3-4 paragraphs) highlighting the most important findings and 2-3 actionable recommendations."
                    
                    elif analysis_type == "Trend Analysis":
                        analysis_prompt = f"Analyze trends in this dataset. Identify patterns, growth rates, and significant changes over time or across categories.\n\n{data_summary}"
                        report_prompt = "Create a trend analysis report with specific findings about patterns and changes. Include 3 key trends and recommendations."
                    
                    elif analysis_type == "Anomaly Detection":
                        analysis_prompt = f"Identify anomalies, outliers, or unusual patterns in this dataset. Look for data points that deviate significantly from the norm.\n\n{data_summary}"
                        report_prompt = "Create an anomaly detection report listing any unusual patterns found and their potential business implications."
                    
                    elif analysis_type == "Predictive Insights":
                        analysis_prompt = f"Based on the patterns in this data, provide predictive insights and forecasts for future trends.\n\n{data_summary}"
                        report_prompt = "Create a predictive insights report with forecasts and recommendations for future planning."
                    
                    else:  # Custom Analysis
                        analysis_prompt = f"{custom_prompt}\n\nDataset:\n{data_summary}"
                        report_prompt = "Create a comprehensive report addressing the user's specific analysis request with clear findings and recommendations."
                    
                    # Create analysis task
                    analysis_task = Task(
                        description=analysis_prompt,
                        agent=data_analyst,
                        expected_output="Detailed analysis with specific findings, numbers, and insights from the data"
                    )
                    
                    # Create report task
                    report_task = Task(
                        description=report_prompt,
                        agent=report_writer,
                        expected_output="Professional business report with executive summary, key findings, and actionable recommendations"
                    )
                    
                    # Create crew
                    crew = Crew(
                        agents=[data_analyst, report_writer],
                        tasks=[analysis_task, report_task],
                        process=Process.sequential,
                        verbose=True
                    )
                    
                    # Execute analysis
                    result = crew.kickoff()
                    
                    # Display results
                    st.success("✅ Analysis Complete!")
                    st.markdown("### 📋 AI-Generated Analysis Report")
                    
                    # Format the result nicely
                    if hasattr(result, 'raw'):
                        st.markdown(result.raw)
                    else:
                        st.markdown(str(result))
                    
                    # Save to history
                    st.session_state.analysis_history.append({
                        'type': analysis_type,
                        'result': str(result),
                        'timestamp': pd.Timestamp.now()
                    })
                    
                    # Show some automatic visualizations based on analysis
                    st.markdown("### 📊 Suggested Visualizations")
                    col1, col2 = st.columns(2)
                    
                    with col1:
                        if len(numeric_cols) > 0:
                            fig = px.histogram(df, x=numeric_cols[0], title=f"Distribution of {numeric_cols[0]}")
                            st.plotly_chart(fig, use_container_width=True)
                    
                    with col2:
                        if len(numeric_cols) > 1:
                            fig = px.scatter(df, x=numeric_cols[0], y=numeric_cols[1], 
                                           title=f"{numeric_cols[1]} vs {numeric_cols[0]}")
                            st.plotly_chart(fig, use_container_width=True)
                    
                except Exception as e:
                    st.error(f"Error during analysis: {e}")
                    st.info("💡 Tips:\n- Make sure your Gemini API key is valid\n- Check your internet connection\n- Try with a smaller dataset if the data is very large")
                    st.exception(e)
    
    # Tab 4: Q&A
    with tab4:
        st.header("💬 Ask Questions About Your Data")
        
        st.info("Ask natural language questions about your dataset, and the AI will analyze and respond!")
        
        # Show some example questions
        with st.expander("📝 Example Questions"):
            st.markdown("""
            - What are the top 5 products by sales?
            - Which region has the highest revenue?
            - Show me the average customer satisfaction by product
            - What trends do you see in the data?
            - Are there any concerning patterns?
            - What is the correlation between sales and revenue?
            """)
        
        question = st.text_input("Your Question:", placeholder="e.g., What are the top 5 products by sales?")
        
        if st.button("🔍 Get Answer") and question:
            with st.spinner("AI is analyzing your question..."):
                try:
                    llm = get_llm()
                    
                    if llm is None:
                        st.error("Please set your Gemini API key first!")
                        st.stop()
                    
                    data_analyst, _, _ = create_agents(llm)
                    
                    # Prepare focused context
                    context = f"""
Question: {question}

Dataset Information:
- Columns available: {', '.join(df.columns.tolist())}
- Number of records: {len(df)}
- Data types: {df.dtypes.to_dict()}

Statistical Summary:
{df.describe().to_string()}

Sample Data (first 10 rows):
{df.head(10).to_string()}
                    """
                    
                    qa_task = Task(
                        description=f"Answer this specific question about the dataset based on the data provided. Be specific and include numbers from the actual data.\n\n{context}",
                        agent=data_analyst,
                        expected_output="Clear, specific answer with supporting data and numbers from the dataset"
                    )
                    
                    crew = Crew(
                        agents=[data_analyst],
                        tasks=[qa_task],
                        process=Process.sequential,
                        verbose=True
                    )
                    
                    answer = crew.kickoff()
                    
                    st.success("✅ Answer:")
                    if hasattr(answer, 'raw'):
                        st.markdown(answer.raw)
                    else:
                        st.markdown(str(answer))
                    
                    # Try to provide relevant visualization
                    st.markdown("### 📊 Related Visualization")
                    if any(word in question.lower() for word in ['trend', 'over time', 'timeline']):
                        if len(numeric_cols) > 0:
                            fig = px.line(df, y=numeric_cols[0], title=f"Trend of {numeric_cols[0]}")
                            st.plotly_chart(fig, use_container_width=True)
                    elif any(word in question.lower() for word in ['top', 'highest', 'best']):
                        if len(numeric_cols) > 0 and len(categorical_cols) > 0:
                            grouped = df.groupby(categorical_cols[0])[numeric_cols[0]].sum().sort_values(ascending=False).head(10)
                            fig = px.bar(x=grouped.index, y=grouped.values, 
                                       title=f"Top {categorical_cols[0]} by {numeric_cols[0]}")
                            st.plotly_chart(fig, use_container_width=True)
                    
                except Exception as e:
                    st.error(f"Error: {e}")
                    st.exception(e)
        
        # Show analysis history
        if st.session_state.analysis_history:
            st.markdown("---")
            st.subheader("📚 Analysis History")
            for i, item in enumerate(reversed(st.session_state.analysis_history[-5:])):
                with st.expander(f"{item['type']} - {item['timestamp'].strftime('%Y-%m-%d %H:%M')}"):
                    st.markdown(item['result'])

else:
    # Welcome screen
    st.info("👋 Welcome! Please set your Gemini API key and upload a CSV file to get started.")
    
    st.markdown("""
    ### 🚀 Features:
    - **Interactive Dashboard**: View data overview, statistics, and quality metrics
    - **Dynamic Visualizations**: Create charts on-demand (line, bar, scatter, box plots, and more)
    - **AI-Powered Analysis**: Multiple AI agents analyze your data using CrewAI
    - **Natural Language Q&A**: Ask questions about your data in plain English
    - **Automated Reports**: Generate comprehensive business reports
    
    ### 📝 How to Get Started:
    1. Get your free Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
    2. Enter the API key in the sidebar
    3. Upload your CSV file or use the sample data
    4. Start exploring your data!
    
    ### 📦 Required Installation:
    ```bash
    pip install streamlit pandas plotly crewai litellm
    ```
    
    ### 💡 Example Questions You Can Ask:
    - "What are the top performing products?"
    - "Show me sales trends over time"
    - "Which region has the highest revenue?"
    - "Are there any anomalies in the data?"
    """)

# Footer
st.markdown("---")
st.markdown("Built with ❤️ using CrewAI, Gemini API, Streamlit, and Plotly")