# Sage Analytics: Sales Forecasting Platform

A full-stack sales analytics and forecasting app. It trains a forecasting model on historical retail sales and serves 1 to 6 month demand forecasts, with confidence bands, to an interactive React dashboard.

**Live demo:** https://sales-forecasting-platform-five.vercel.app/


> Edit everything in [square brackets] before you commit. Delete any line that is not true for your project.

## What it does
- Filters the data by category and region, with a forecast horizon of 1, 3 or 6 months.
- Compares actual and forecast revenue, with bar and area views over the last 12 months or all time.
- Shows a 95% confidence band around the forecast.
- Summarises key figures (total revenue, projected revenue, peak forecast, top sub-category).
- Includes a segments view, a monthly table and CSV export.
- Has a light and dark theme.


## Data
The raw dataset is **not included** in this repo. Download it yourself:

1. Go to the Kaggle dataset:(http://kaggle.com/datasets/rohitsahoo/sales-forecasting) ("Sales Forecasting", Superstore Sales data, 9,800 orders, by Rohit Sahoo). A free Kaggle account is required.
2. Download `[file name, for example train.csv]` and save it as `Data/raw_sales.csv`.
3. Check the dataset's license on the Kaggle page.

- **Period:** 2017 - 2018
- The data is historical sample data, not a live feed.
- `Data/clean_sales.csv`, `Data/forecast_output.csv` and `Data/sales.db` are derived from it by this project's code.
- You only need the raw file to retrain the model. The deployed app and local demo use the saved model and database.

## Forecasting method
Monthly revenue is modelled with these features: month, quarter, year, lagged sales (1 to 3 months) and a 3-month rolling average. Three approaches were compared on a held-out test set:

| Model | MAE | RMSE | MAPE |
|---|---|---|---|
| Naive seasonal (baseline) | $18,312.77 | $21,215.94 | 25.47% |
| Random Forest | $15,910.15 | $20,574.79 | 20.33% |
| **Linear Regression (selected)** | **$12,877.12** | **$16,445.33** | **18.37%** |

The selected model improves MAPE by 7.10 percentage points over the baseline. "Accuracy" in the UI means 100% minus MAPE. It is trained once on total monthly sales.

[Add one line: is the model trained once on total sales, or separately per category and region?]

## Tech stack
- **Backend:** Python, FastAPI, Uvicorn, scikit-learn, Pandas, NumPy, Joblib
- **Database:** SQLite, with analysis queries in `Sql/queries.sql`
- **Frontend:** React (Vite), Recharts, Axios
- **Deployment:** Vercel (static front end and serverless API)

## SQL analysis
`Sql/queries.sql` contains queries for month-over-month growth, 3-month rolling averages and category revenue share.

## Project structure
```
api/index.py          Vercel serverless entry point for FastAPI
backend/
  main.py             API: /health, /filters, /forecast
  train_model.py      ETL, baseline, model training, confidence intervals
  metrics.json        Evaluation results
  model.pkl           Trained model
Data/                 Cleaned data, forecast output, SQLite database
Sql/queries.sql       SQL analysis
frontend/src/         React app
screenshots/          README images
```

## Run it locally
Requirements: Python [3.x], Node.js [version].

```bash
# 1. Backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
# Optional: download the raw data (see Data above) and retrain
python backend/train_model.py      # [confirm: trains the model and writes metrics.json]
uvicorn backend.main:app --reload  # [confirm the module path]

# 2. Frontend (in a new terminal)
cd frontend
npm install
npm run dev
```

Set the API address for the front end with [an environment variable such as `VITE_API_URL`, if you use one].

## API
| Endpoint | Purpose |
|---|---|
| `GET /health` | Service check |
| `GET /filters` | Available categories and regions |
| `GET /forecast` | Forecast for the selected category, region and horizon |

## Limitations
- The model is selected on a single train/test split of a short monthly series, so the error figures are estimates. Rolling-origin backtesting is the next step.
- Forecasts for a single category and region are based on fewer data points and are less reliable than the overall forecast.
- The data ends in 2018 , so this is a demonstration of method, not a live sales feed.
- On Vercel the SQLite database is read-only.

## Roadmap
- Rolling-origin backtesting and per-segment error reporting
- Automated tests and CI
- Upload your own sales CSV

## Credits and license
Dataset: "Sales Forecasting" (Superstore Sales) by Rohit Sahoo on Kaggle, https://www.kaggle.com/datasets/rohitsahoo/sales-forecasting. Code license: MIT
