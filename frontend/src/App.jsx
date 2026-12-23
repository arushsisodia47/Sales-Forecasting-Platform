import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

const formatCurrency = (val) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(val || 0);

const formatShortDate = (iso) => {
  if (!iso) return "";
  const [y, m] = iso.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(m) - 1]} '${y.slice(2)}`;
};

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  const [filters, setFilters] = useState({ categories: ["All"], regions: ["All"] });
  const [category, setCategory] = useState("All");
  const [region, setRegion] = useState("All");
  const [months, setMonths] = useState(6);
  const [activeTab, setActiveTab] = useState("forecasting");
  const [chartType, setChartType] = useState("bar");
  const [range, setRange] = useState("12m");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    axios
      .get(`${API_BASE}/filters`)
      .then((res) => setFilters(res.data))
      .catch(() => setError("Unable to load filters. Make sure the backend API is running."));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    axios
      .get(`${API_BASE}/forecast`, {
        params: { category, region, months },
      })
      .then((res) => setData(res.data))
      .catch(() => setError("Unable to fetch forecast data. Make sure the backend API is running."))
      .finally(() => setLoading(false));
  }, [category, region, months]);

  const handleExportCSV = () => {
    if (!data) return;
    const rows = [
      ["Date", "Actual Revenue", "Forecasted Revenue", "Lower Bound (95% CI)", "Upper Bound (95% CI)", "Type"],
      ...data.chart_data.map((r) => [
        r.date,
        r.actual_sales ?? "",
        r.predicted_sales ?? "",
        r.lower_bound ?? "",
        r.upper_bound ?? "",
        r.is_forecast ? "Forecast" : "Historical",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-forecast-${category}-${region}-${months}m.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartSlice = useMemo(() => {
    if (!data) return [];
    return range === "12m" ? data.chart_data.slice(-12) : data.chart_data;
  }, [data, range]);

  const insights = useMemo(() => {
    if (!data) return null;
    const futureRows = data.chart_data.filter((r) => r.is_forecast && r.predicted_sales != null);
    const peak = futureRows.reduce(
      (best, cur) => (cur.predicted_sales > (best?.predicted_sales ?? -Infinity) ? cur : best),
      null
    );
    const avgMonthly = futureRows.length
      ? futureRows.reduce((sum, r) => sum + r.predicted_sales, 0) / futureRows.length
      : 0;
    const topSub = data.top_subcategories?.[0] || null;
    return { peak, avgMonthly, topSub };
  }, [data]);

  const accuracy = data ? (100 - data.metrics.mape).toFixed(1) : "—";
  const isDark = theme === "dark";
  const gridStroke = isDark ? "#2d3548" : "#e5e7eb";
  const axisColor = isDark ? "#94a3b8" : "#6b7280";
  const tooltipStyle = {
    backgroundColor: isDark ? "#1e2433" : "#ffffff",
    border: `1px solid ${isDark ? "#334155" : "#e5e7eb"}`,
    borderRadius: "8px",
    color: isDark ? "#f8fafc" : "#111827",
  };

  return (
    <div className="page">
      {/* Dark Slate Header Band */}
      <header className="hero-band">
        <div className="hero-inner">
          <nav className="nav-row">
            <div className="logo">
              <div className="logo-bars">
                <span />
                <span />
                <span />
              </div>
              <div className="logo-text">
                <strong>SAGE</strong>
                <small>ANALYTICS</small>
              </div>
            </div>

            <div className="nav-right">
              <div className="nav-links">
                <button
                  className={activeTab === "forecasting" ? "nav-btn active" : "nav-btn"}
                  onClick={() => setActiveTab("forecasting")}
                >
                  Forecasting
                </button>
                <button
                  className={activeTab === "categories" ? "nav-btn active" : "nav-btn"}
                  onClick={() => setActiveTab("categories")}
                >
                  Segments
                </button>
                <button
                  className={activeTab === "data" ? "nav-btn active" : "nav-btn"}
                  onClick={() => setActiveTab("data")}
                >
                  Data View
                </button>
              </div>

              <label className="theme-switch" title="Switch Light / Dark theme">
                <input
                  type="checkbox"
                  checked={isDark}
                  onChange={() => setTheme(isDark ? "light" : "dark")}
                />
                <span className="slider">
                  <span className="icon sun">☀</span>
                  <span className="icon moon">☾</span>
                  <span className="thumb" />
                </span>
              </label>
            </div>
          </nav>

          <div className="hero-title">
            <h1> SALES FORECASTING DASHBOARD</h1>
          </div>

          <div className="subnav-row">
            <div className="tabs">
              <button
                className={activeTab === "forecasting" ? "tab active" : "tab"}
                onClick={() => setActiveTab("forecasting")}
              >
                Forecasting
              </button>
              <button
                className={activeTab === "categories" ? "tab active" : "tab"}
                onClick={() => setActiveTab("categories")}
              >
                Sub-Categories
              </button>
              <button
                className={activeTab === "data" ? "tab active" : "tab"}
                onClick={() => setActiveTab("data")}
              >
                Monthly Table
              </button>
            </div>

            <div className="header-actions">
              <button className="btn-export" onClick={handleExportCSV}>
                Export CSV
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="workspace">
        {error && <div className="error-box">{error}</div>}
        {loading && !data && <div className="loading">Loading dashboard...</div>}

        {data && (
          <>
            {/* Filters + 3 KPI Cards */}
            <section className="top-row">
              <div className="filter-panel">
                <div className="filter-group">
                  <label>Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    {filters.categories.map((c) => (
                      <option key={c} value={c}>
                        {c === "All" ? "All Categories" : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label>Region</label>
                  <select value={region} onChange={(e) => setRegion(e.target.value)}>
                    {filters.regions.map((r) => (
                      <option key={r} value={r}>
                        {r === "All" ? "All Regions" : r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label>Forecast Horizon</label>
                  <select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                    <option value={1}>Next 1 month</option>
                    <option value={3}>Next 3 months</option>
                    <option value={6}>Next 6 months</option>
                  </select>
                </div>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Total historical revenue</span>
                <h2 className="kpi-num">{formatCurrency(data.kpis.total_sales)}</h2>
                <span className="kpi-sub">Total orders: {data.kpis.total_orders.toLocaleString()}</span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Projected revenue ({data.kpis.forecast_months}M)</span>
                <h2 className="kpi-num">{formatCurrency(data.kpis.forecasted_sales)}</h2>
                <span className="kpi-sub">Avg order value: {formatCurrency(data.kpis.avg_order_value)}</span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">Forecast accuracy</span>
                <h2 className="kpi-num">{accuracy}%</h2>
                <span className="kpi-sub">Error rate (MAPE): {data.metrics.mape}%</span>
              </div>
            </section>

            {/* Quick Executive Insights Strip */}
            {insights && (
              <section className="insight-strip">
                <div className="insight-item">
                  <span className="insight-tag">Peak Forecast</span>
                  <span>
                    {insights.peak
                      ? `${formatShortDate(insights.peak.date)} (${formatCurrency(insights.peak.predicted_sales)})`
                      : "—"}
                  </span>
                </div>
                <div className="insight-item">
                  <span className="insight-tag">Avg Projected / Month</span>
                  <span>{formatCurrency(insights.avgMonthly)}</span>
                </div>
                <div className="insight-item">
                  <span className="insight-tag">Top Sub-Category</span>
                  <span>
                    {insights.topSub
                      ? `${insights.topSub.name} (${formatCurrency(insights.topSub.sales)})`
                      : "—"}
                  </span>
                </div>
              </section>
            )}

            {/* Main Panel */}
            <section className="chart-panel">
              {activeTab === "forecasting" && (
                <>
                  <div className="panel-toolbar">
                    <div>
                      <h3>Actual vs. Forecasted Revenue</h3>
                      <p>Compare historical closed sales with projected monthly demand &amp; 95% confidence band</p>
                    </div>
                    <div className="toolbar-controls">
                      <div className="segmented">
                        <button
                          className={range === "12m" ? "active" : ""}
                          onClick={() => setRange("12m")}
                        >
                          Last 12M
                        </button>
                        <button
                          className={range === "all" ? "active" : ""}
                          onClick={() => setRange("all")}
                        >
                          All Time
                        </button>
                      </div>
                      <div className="segmented">
                        <button
                          className={chartType === "bar" ? "active" : ""}
                          onClick={() => setChartType("bar")}
                        >
                          Bar
                        </button>
                        <button
                          className={chartType === "area" ? "active" : ""}
                          onClick={() => setChartType("area")}
                        >
                          Area
                        </button>
                      </div>
                    </div>
                  </div>

                  <ResponsiveContainer width="100%" height={360}>
                    {chartType === "bar" ? (
                      <BarChart data={chartSlice} margin={{ top: 10, right: 18, left: 6, bottom: 8 }} barGap={3}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={formatShortDate}
                          tick={{ fill: axisColor, fontSize: 12 }}
                          axisLine={{ stroke: gridStroke }}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                          tick={{ fill: axisColor, fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
                          contentStyle={tooltipStyle}
                          labelFormatter={formatShortDate}
                          formatter={(val) => (val != null ? formatCurrency(val) : "—")}
                        />
                        <Legend wrapperStyle={{ paddingTop: "12px", fontSize: "12px" }} />
                        <Bar dataKey="actual_sales" name="Actual revenue" fill="#6d28d9" radius={[4, 4, 0, 0]} maxBarSize={18} />
                        <Bar dataKey="predicted_sales" name="Forecasted revenue" fill="#2ec4b6" radius={[4, 4, 0, 0]} maxBarSize={18} />
                      </BarChart>
                    ) : (
                      <AreaChart data={chartSlice} margin={{ top: 10, right: 18, left: 6, bottom: 8 }}>
                        <defs>
                          <linearGradient id="purpleFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6d28d9" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#6d28d9" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="tealFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2ec4b6" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#2ec4b6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={formatShortDate}
                          tick={{ fill: axisColor, fontSize: 12 }}
                          axisLine={{ stroke: gridStroke }}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                          tick={{ fill: axisColor, fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          labelFormatter={formatShortDate}
                          formatter={(val) => (val != null ? formatCurrency(val) : "—")}
                        />
                        <Legend wrapperStyle={{ paddingTop: "12px", fontSize: "12px" }} />
                        <Area
                          type="monotone"
                          dataKey="upper_bound"
                          name="95% Confidence Upper"
                          stroke="none"
                          fill="#2ec4b6"
                          fillOpacity={0.14}
                        />
                        <Area
                          type="monotone"
                          dataKey="lower_bound"
                          name="95% Confidence Lower"
                          stroke="none"
                          fill={isDark ? "#181f2c" : "#ffffff"}
                          fillOpacity={1}
                        />
                        <Area
                          type="monotone"
                          dataKey="actual_sales"
                          name="Actual revenue"
                          stroke="#7c3aed"
                          strokeWidth={2.4}
                          fill="url(#purpleFill)"
                        />
                        <Area
                          type="monotone"
                          dataKey="predicted_sales"
                          name="Forecasted revenue"
                          stroke="#2ec4b6"
                          strokeWidth={2.2}
                          strokeDasharray="6 4"
                          fill="url(#tealFill)"
                        />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </>
              )}

              {activeTab === "categories" && (
                <>
                  <div className="panel-toolbar">
                    <div>
                      <h3>Top Sub-Categories by Revenue</h3>
                      <p>Highest-contributing product lines for the selected filters</p>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={360}>
                    <BarChart data={data.top_subcategories} margin={{ top: 10, right: 18, left: 6, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: axisColor, fontSize: 12 }}
                        axisLine={{ stroke: gridStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                        tick={{ fill: axisColor, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatCurrency(val)} />
                      <Bar dataKey="sales" name="Revenue" fill="#2ec4b6" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </>
              )}

              {activeTab === "data" && (
                <>
                  <div className="panel-toolbar">
                    <div>
                      <h3>Monthly Revenue &amp; Forecast Log</h3>
                      <p>Row-level breakdown showing historical sales and projected values</p>
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Actual Revenue</th>
                          <th>Forecasted Revenue</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...data.chart_data].reverse().map((row) => (
                          <tr key={row.date}>
                            <td>{formatShortDate(row.date)}</td>
                            <td>{row.actual_sales != null ? formatCurrency(row.actual_sales) : "—"}</td>
                            <td>{row.predicted_sales != null ? formatCurrency(row.predicted_sales) : "—"}</td>
                            <td>
                              <span className={row.is_forecast ? "pill forecast" : "pill actual"}>
                                {row.is_forecast ? "Forecast" : "Actual"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            {/* Baseline vs ML Comparison Table */}
            {data.metrics.comparison && (
              <section className="chart-panel" style={{ marginTop: "18px" }}>
                <div className="panel-toolbar">
                  <div>
                    <h3>Forecast Model Comparison</h3>
                    <p>Benchmarked against a simple Naive Seasonal rule (same month last year)</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>MAE</th>
                        <th>RMSE</th>
                        <th>MAPE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.metrics.comparison.map((m) => (
                        <tr key={m.model}>
                          <td>
                            <strong>{m.model}</strong>{" "}
                            {m.model === data.metrics.model && (
                              <span className="pill forecast">Selected</span>
                            )}
                          </td>
                          <td>{formatCurrency(m.mae)}</td>
                          <td>{formatCurrency(m.rmse)}</td>
                          <td>{m.mape}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;