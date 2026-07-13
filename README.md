# InsightSales: End-to-End Sales Analytics Dashboard

InsightSales is a full-stack Data Analytics web application that allows users to upload a sales dataset (CSV), automatically clean and analyze the data, and generate interactive business insights with modern visualizations.

## Features
- **CSV Upload & Validation**: Secure file uploading for raw sales data.
- **Automated Data Cleaning**: Removes duplicates, handles missing values, and fixes data types.
- **Interactive Dashboard**: Modern UI built with Tailwind CSS and advanced charts using Plotly.js.
- **Key Performance Indicators (KPIs)**: Total Sales, Total Profit, Orders, and AOV.
- **Automated Insights**: Generates text-based insights dynamically based on the uploaded data.
- **Export Capabilities**: Download cleaned CSV or export the dashboard as a PDF report.
- **Dark/Light Mode**: Full theme support for a premium user experience.

## Technology Stack
- **Backend**: Python, Flask
- **Data Processing**: Pandas, NumPy
- **Database**: SQLite (via Flask-SQLAlchemy)
- **Frontend**: HTML5, Tailwind CSS, Vanilla JS
- **Visualizations**: Plotly.js

## Setup Instructions

1. **Clone the repository**:
   ```bash
   git clone <repository_url>
   cd "Sales Data Analysis Dashboard"
   ```

2. **Create a virtual environment (optional but recommended)**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows use: venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the application**:
   ```bash
   python app.py
   ```
   The application will automatically initialize the SQLite database `insightsales.db` and start on `http://127.0.0.1:5000/`.

## Usage
1. Open your browser and navigate to `http://127.0.0.1:5000/`.
2. Upload a sales dataset CSV (e.g., the Superstore dataset).
3. Wait for the automated cleaning process to complete and review the summary.
4. Click "Go to Dashboard" to view the generated insights and visualizations.
