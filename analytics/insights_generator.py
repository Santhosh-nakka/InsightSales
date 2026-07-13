import pandas as pd
import numpy as np

# Suppress statsmodels warnings for clean console
import warnings
warnings.filterwarnings('ignore', 'statsmodels.tsa.holtwinters')

try:
    from statsmodels.tsa.holtwinters import ExponentialSmoothing
    HAS_STATSMODELS = True
except ImportError:
    HAS_STATSMODELS = False

def generate_insights(df):
    """
    Generates KPIs, aggregation data for charts, forecasting, and text-based insights.
    """
    try:
        insights = {}
        
        # Ensure we have common expected columns for Superstore
        sales_col = 'Sales' if 'Sales' in df.columns else None
        profit_col = 'Profit' if 'Profit' in df.columns else None
        order_col = 'Order ID' if 'Order ID' in df.columns else None
        customer_col = 'Customer ID' if 'Customer ID' in df.columns else None
        category_col = 'Category' if 'Category' in df.columns else None
        subcat_col = 'Sub-Category' if 'Sub-Category' in df.columns else None
        region_col = 'Region' if 'Region' in df.columns else None
        segment_col = 'Segment' if 'Segment' in df.columns else None
        ship_col = 'Ship Mode' if 'Ship Mode' in df.columns else None
        
        date_col = next((col for col in df.columns if 'date' in col.lower() and 'order' in col.lower()), None)
        if not date_col: # fallback
            date_col = next((col for col in df.columns if 'date' in col.lower()), None)
            
        # Parse Dates & Extract Year
        if date_col:
            df[date_col] = pd.to_datetime(df[date_col])
            df['Year'] = df[date_col].dt.year.astype(str)
            
        # Extract Filter Options
        insights['filter_options'] = {
            'Year': sorted(df['Year'].unique().tolist()) if 'Year' in df.columns else [],
            'Region': sorted(df[region_col].unique().tolist()) if region_col else [],
            'Category': sorted(df[category_col].unique().tolist()) if category_col else [],
            'Sub-Category': sorted(df[subcat_col].unique().tolist()) if subcat_col else [],
            'Segment': sorted(df[segment_col].unique().tolist()) if segment_col else [],
            'Ship Mode': sorted(df[ship_col].unique().tolist()) if ship_col else []
        }
            
        # KPIs
        total_sales = float(df[sales_col].sum()) if sales_col else 0
        total_profit = float(df[profit_col].sum()) if profit_col else 0
        total_orders = int(df[order_col].nunique()) if order_col else len(df)
        avg_order_value = float(total_sales / total_orders) if total_orders > 0 else 0
        
        insights['kpi'] = {
            'total_sales': total_sales,
            'total_profit': total_profit,
            'total_orders': total_orders,
            'average_order_value': avg_order_value
        }
        
        # Time Series & Forecasting (Line / Area)
        if date_col and sales_col:
            monthly_data = df.groupby(df[date_col].dt.to_period('M')).agg({
                sales_col: 'sum',
                profit_col: 'sum' if profit_col else 'count'
            }).reset_index()
            
            months = monthly_data[date_col].astype(str).tolist()
            sales = monthly_data[sales_col].tolist()
            profit = monthly_data[profit_col].tolist() if profit_col else []
            
            insights['time_series'] = {
                'months': months,
                'sales': sales,
                'profit': profit
            }
            
            # Predictive Forecasting using Exponential Smoothing
            if HAS_STATSMODELS and len(sales) >= 12:
                try:
                    # Model expects simple numeric array for sales
                    model = ExponentialSmoothing(sales, trend='add', seasonal=None)
                    fit_model = model.fit(optimized=True)
                    # Forecast next 6 months
                    forecast = fit_model.forecast(6)
                    
                    # Generate future month labels
                    last_month = monthly_data[date_col].iloc[-1]
                    future_months = [(last_month + i).astype(str) for i in range(1, 7)]
                    
                    insights['forecast'] = {
                        'months': future_months,
                        'sales': forecast.tolist()
                    }
                except Exception as e:
                    print(f"Forecasting error: {e}")
            
        # Category Data (Bar)
        if category_col and sales_col:
            cat_data = df.groupby(category_col)[sales_col].sum().reset_index().sort_values(by=sales_col, ascending=False)
            insights['category'] = {
                'labels': cat_data[category_col].tolist(),
                'values': cat_data[sales_col].tolist()
            }
            
        # Region Data (Pie)
        if region_col and sales_col:
            reg_data = df.groupby(region_col)[sales_col].sum().reset_index()
            insights['region'] = {
                'labels': reg_data[region_col].tolist(),
                'values': reg_data[sales_col].tolist()
            }
            
        # Treemap Data (Category -> Sub-Category)
        if category_col and subcat_col and sales_col:
            tree_data = df.groupby([category_col, subcat_col])[sales_col].sum().reset_index()
            insights['treemap'] = {
                'parents': tree_data[category_col].tolist(),
                'labels': tree_data[subcat_col].tolist(),
                'values': tree_data[sales_col].tolist(),
                'top_categories': df.groupby(category_col)[sales_col].sum().reset_index().to_dict('list')
            }
            
        # Heatmap Data (Region vs Category Sales)
        if region_col and category_col and sales_col:
            heatmap_pt = df.pivot_table(values=sales_col, index=region_col, columns=category_col, aggfunc='sum', fill_value=0)
            insights['heatmap'] = {
                'z': heatmap_pt.values.tolist(),
                'x': heatmap_pt.columns.tolist(),
                'y': heatmap_pt.index.tolist()
            }
            
        # Scatter Plot Data (Product Level: Sales vs Profit)
        if 'Product Name' in df.columns and sales_col and profit_col:
            prod_data = df.groupby('Product Name').agg({sales_col: 'sum', profit_col: 'sum'}).reset_index()
            prod_data = prod_data.sort_values(by=sales_col, ascending=False).head(100)
            insights['scatter'] = {
                'names': prod_data['Product Name'].tolist(),
                'sales': prod_data[sales_col].tolist(),
                'profit': prod_data[profit_col].tolist()
            }
            
        # RFM Analysis
        if customer_col and date_col and sales_col and order_col:
            max_date = df[date_col].max()
            
            rfm = df.groupby(customer_col).agg({
                date_col: lambda x: (max_date - x.max()).days, # Recency
                order_col: 'nunique', # Frequency
                sales_col: 'sum' # Monetary
            }).reset_index()
            rfm.columns = [customer_col, 'Recency', 'Frequency', 'Monetary']
            
            # Simple segmentation
            r_median = rfm['Recency'].median()
            f_median = rfm['Frequency'].median()
            
            def assign_segment(row):
                if row['Recency'] <= r_median and row['Frequency'] > f_median:
                    return 'Champions'
                elif row['Recency'] > r_median and row['Frequency'] > f_median:
                    return 'At Risk'
                elif row['Recency'] <= r_median and row['Frequency'] <= f_median:
                    return 'New / Recent'
                else:
                    return 'Lost Customers'
                    
            rfm['Segment_Label'] = rfm.apply(assign_segment, axis=1)
            
            insights['rfm'] = {
                'customers': rfm[customer_col].tolist(),
                'recency': rfm['Recency'].tolist(),
                'frequency': rfm['Frequency'].tolist(),
                'monetary': rfm['Monetary'].tolist(),
                'segment': rfm['Segment_Label'].tolist()
            }
            
        # Text Insights
        text_insights = []
        if region_col and sales_col and len(df) > 0:
            reg_data = df.groupby(region_col)[sales_col].sum().reset_index()
            best_region = reg_data.loc[reg_data[sales_col].idxmax()][region_col]
            worst_region = reg_data.loc[reg_data[sales_col].idxmin()][region_col]
            text_insights.append(f"The best performing region is {best_region}.")
            text_insights.append(f"The worst performing region is {worst_region}.")
            
        if category_col and profit_col and len(df) > 0:
            cat_profit = df.groupby(category_col)[profit_col].sum().reset_index()
            highest_profit_cat = cat_profit.loc[cat_profit[profit_col].idxmax()][category_col]
            text_insights.append(f"The highest profit category is {highest_profit_cat}.")
            
        if 'forecast' in insights:
            text_insights.append(f"Based on historical trends, predictive sales for the next 6 months look promising.")
            
        insights['text_insights'] = text_insights
        
        return insights, True
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        return str(e), False

def get_filtered_data(df, filters):
    """
    Applies a dict of filters to the dataframe and returns the filtered df.
    """
    filtered_df = df.copy()
    
    date_col = next((col for col in filtered_df.columns if 'date' in col.lower() and 'order' in col.lower()), None)
    if not date_col: 
        date_col = next((col for col in filtered_df.columns if 'date' in col.lower()), None)
    if date_col and 'Year' not in filtered_df.columns:
        filtered_df[date_col] = pd.to_datetime(filtered_df[date_col])
        filtered_df['Year'] = filtered_df[date_col].dt.year.astype(str)

    for col, value in filters.items():
        if value and value != 'All' and col in filtered_df.columns:
            filtered_df = filtered_df[filtered_df[col].astype(str) == str(value)]
            
    return filtered_df
