-- ============================================================
-- Sales Forecasting Platform - Business Analytics SQL Queries
-- Dataset: Superstore Sales (9,800 rows, 18 columns)
-- Table: sales (Order_Date & Ship_Date stored as YYYY-MM-DD)
-- ============================================================

-- 1. Overall KPI Summary
SELECT
    COUNT(DISTINCT Order_ID)        AS total_orders,
    COUNT(DISTINCT Customer_ID)     AS total_customers,
    ROUND(SUM(Sales), 2)            AS total_sales,
    ROUND(AVG(Sales), 2)            AS avg_order_line_value,
    MIN(Order_Date)                 AS first_order_date,
    MAX(Order_Date)                 AS last_order_date
FROM sales;

-- 2. Monthly Revenue Trend
SELECT
    strftime('%Y-%m', Order_Date)   AS order_month,
    COUNT(DISTINCT Order_ID)        AS orders,
    ROUND(SUM(Sales), 2)            AS monthly_sales
FROM sales
GROUP BY order_month
ORDER BY order_month;

-- 3. Month-over-Month (MoM) Sales Growth using LAG()
WITH monthly AS (
    SELECT
        strftime('%Y-%m', Order_Date) AS order_month,
        SUM(Sales)                    AS monthly_sales
    FROM sales
    GROUP BY order_month
)
SELECT
    order_month,
    ROUND(monthly_sales, 2) AS monthly_sales,
    ROUND(LAG(monthly_sales) OVER (ORDER BY order_month), 2) AS prev_month_sales,
    ROUND(
        (monthly_sales - LAG(monthly_sales) OVER (ORDER BY order_month))
        * 100.0 / NULLIF(LAG(monthly_sales) OVER (ORDER BY order_month), 0),
        2
    ) AS mom_growth_pct
FROM monthly
ORDER BY order_month;

-- 4. 3-Month Moving Average (Smoothing Seasonality)
WITH monthly AS (
    SELECT
        strftime('%Y-%m', Order_Date) AS order_month,
        SUM(Sales)                    AS monthly_sales
    FROM sales
    GROUP BY order_month
)
SELECT
    order_month,
    ROUND(monthly_sales, 2) AS monthly_sales,
    ROUND(
        AVG(monthly_sales) OVER (
            ORDER BY order_month
            ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
        ),
        2
    ) AS rolling_3m_avg
FROM monthly
ORDER BY order_month;

-- 5. Category & Sub-Category Revenue Ranking
SELECT
    Category,
    Sub_Category,
    COUNT(DISTINCT Order_ID) AS orders,
    ROUND(SUM(Sales), 2)     AS total_sales,
    ROUND(
        SUM(Sales) * 100.0 / (SELECT SUM(Sales) FROM sales),
        2
    ) AS revenue_share_pct
FROM sales
GROUP BY Category, Sub_Category
ORDER BY total_sales DESC;

-- 6. Region-wise Sales & Share of Total Revenue
SELECT
    Region,
    COUNT(DISTINCT Order_ID)    AS total_orders,
    COUNT(DISTINCT Customer_ID) AS unique_customers,
    ROUND(SUM(Sales), 2)        AS total_sales,
    ROUND(
        SUM(Sales) * 100.0 / (SELECT SUM(Sales) FROM sales),
        2
    ) AS revenue_share_pct
FROM sales
GROUP BY Region
ORDER BY total_sales DESC;

-- 7. Top 10 Customers by Total Spend
SELECT
    Customer_ID,
    Customer_Name,
    Segment,
    COUNT(DISTINCT Order_ID) AS total_orders,
    ROUND(SUM(Sales), 2)     AS total_spent
FROM sales
GROUP BY Customer_ID, Customer_Name, Segment
ORDER BY total_spent DESC
LIMIT 10;

-- 8. Shipping Mode & Average Delivery Days
SELECT
    Ship_Mode,
    COUNT(DISTINCT Order_ID) AS total_orders,
    ROUND(AVG(julianday(Ship_Date) - julianday(Order_Date)), 2) AS avg_delivery_days,
    ROUND(SUM(Sales), 2) AS total_sales
FROM sales
GROUP BY Ship_Mode
ORDER BY total_sales DESC;