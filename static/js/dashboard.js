document.addEventListener('DOMContentLoaded', async () => {
    const dashboardContent = document.getElementById('dashboard-content');
    if (!dashboardContent) return; // Not on dashboard page

    const datasetId = dashboardContent.dataset.datasetId;
    const loader = document.getElementById('dashboard-loader');
    
    // UI Elements
    const chartSelector = document.getElementById('chart-type-selector');
    const filterSelects = document.querySelectorAll('#filter-container select');
    
    let currentData = null; // Store fetched data
    let isInitialLoad = true;

    // Initialize from URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    
    const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
    const formatNumber = (val) => new Intl.NumberFormat('en-US').format(val);

    const getPlotlyLayout = (title, extraLayout = {}) => {
        const isDark = document.documentElement.classList.contains('dark');
        const fontColor = isDark ? '#E5E7EB' : '#374151';
        const bgColor = 'rgba(0,0,0,0)'; // transparent to let card bg show

        return {
            title: { text: title, font: { color: fontColor, family: 'Inter, sans-serif' } },
            paper_bgcolor: bgColor,
            plot_bgcolor: bgColor,
            font: { color: fontColor, family: 'Inter, sans-serif' },
            margin: { t: 40, l: 40, r: 20, b: 60 },
            transition: { duration: 500, easing: 'cubic-in-out' }, // Animation transition
            ...extraLayout
        };
    };

    // --- CHART RENDERING LOGIC ---
    const renderChart = () => {
        if (!currentData) return;
        const type = chartSelector.value;
        const containerId = 'main-dynamic-chart';
        
        let traces = [];
        let layout = {};

        if (type === 'line' && currentData.time_series) {
            traces.push({ x: currentData.time_series.months, y: currentData.time_series.sales, name: 'Sales', type: 'scatter', mode: 'lines+markers', line: { color: '#4F46E5', width: 3 } });
            traces.push({ x: currentData.time_series.months, y: currentData.time_series.profit, name: 'Profit', type: 'scatter', mode: 'lines', line: { color: '#10B981', dash: 'dot', width: 2 }, yaxis: 'y2' });
            layout = getPlotlyLayout('Sales & Profit Trend (Monthly)', { yaxis: { title: 'Sales ($)' }, yaxis2: { title: 'Profit ($)', overlaying: 'y', side: 'right' }, legend: { orientation: 'h', y: 1.1 }});
        } 
        else if (type === 'forecast' && currentData.time_series) {
            traces.push({ x: currentData.time_series.months, y: currentData.time_series.sales, name: 'Historical Sales', type: 'scatter', mode: 'lines+markers', line: { color: '#4F46E5', width: 3 } });
            if (currentData.forecast) {
                // Connect the last historical point to the first forecast point
                const lastHistMonth = currentData.time_series.months[currentData.time_series.months.length - 1];
                const lastHistSales = currentData.time_series.sales[currentData.time_series.sales.length - 1];
                
                const forecastMonths = [lastHistMonth, ...currentData.forecast.months];
                const forecastSales = [lastHistSales, ...currentData.forecast.sales];
                
                traces.push({ x: forecastMonths, y: forecastSales, name: 'Forecasted Sales (6M)', type: 'scatter', mode: 'lines+markers', line: { color: '#F59E0B', dash: 'dash', width: 3 } });
            }
            layout = getPlotlyLayout('Predictive Sales Forecasting', { yaxis: { title: 'Sales ($)' }, legend: { orientation: 'h', y: 1.1 }});
        }
        else if (type === 'area' && currentData.time_series) {
            traces.push({ x: currentData.time_series.months, y: currentData.time_series.sales, name: 'Sales', fill: 'tozeroy', type: 'scatter', mode: 'none', fillcolor: 'rgba(79, 70, 229, 0.5)' });
            traces.push({ x: currentData.time_series.months, y: currentData.time_series.profit, name: 'Profit', fill: 'tozeroy', type: 'scatter', mode: 'none', fillcolor: 'rgba(16, 185, 129, 0.5)' });
            layout = getPlotlyLayout('Sales & Profit Volume', { yaxis: { title: 'Amount ($)' }, legend: { orientation: 'h', y: 1.1 } });
        }
        else if (type === 'bar' && currentData.category) {
            traces.push({ x: currentData.category.labels.slice(0, 15), y: currentData.category.values.slice(0, 15), type: 'bar', marker: { color: '#6366F1' } });
            layout = getPlotlyLayout('Sales by Category', { xaxis: { tickangle: -45 } });
        }
        else if (type === 'pie' && currentData.region) {
            traces.push({ values: currentData.region.values, labels: currentData.region.labels, type: 'pie', hole: 0.4, marker: { colors: ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'] } });
            layout = getPlotlyLayout('Sales Distribution by Region');
        }
        else if (type === 'treemap' && currentData.treemap) {
            const labels = [];
            const parents = [];
            const values = [];
            const cats = currentData.treemap.top_categories.Category;
            const catSales = currentData.treemap.top_categories.Sales;
            for(let i=0; i<cats.length; i++) {
                labels.push(cats[i]);
                parents.push(""); 
                values.push(catSales[i]);
            }
            for(let i=0; i<currentData.treemap.labels.length; i++) {
                labels.push(currentData.treemap.labels[i]);
                parents.push(currentData.treemap.parents[i]);
                values.push(currentData.treemap.values[i]);
            }
            traces.push({ type: 'treemap', labels: labels, parents: parents, values: values, textinfo: 'label+value+percent parent', branchvalues: 'total', marker: { colorscale: 'Blues' }});
            layout = getPlotlyLayout('Category Hierarchy (Sales)');
        }
        else if (type === 'heatmap' && currentData.heatmap) {
            traces.push({ z: currentData.heatmap.z, x: currentData.heatmap.x, y: currentData.heatmap.y, type: 'heatmap', colorscale: 'Viridis' });
            layout = getPlotlyLayout('Sales Density: Region vs Category');
        }
        else if (type === 'scatter' && currentData.scatter) {
            traces.push({ x: currentData.scatter.sales, y: currentData.scatter.profit, text: currentData.scatter.names, mode: 'markers', type: 'scatter', marker: { size: 10, color: currentData.scatter.profit, colorscale: 'RdBu', showscale: true, line: { width: 1, color: 'White'} } });
            layout = getPlotlyLayout('Top 100 Products: Sales vs Profit', { xaxis: { title: 'Total Sales ($)' }, yaxis: { title: 'Total Profit ($)' }, hovermode: 'closest' });
        }
        else if (type === 'rfm' && currentData.rfm) {
            // Color map for segments
            const colors = {
                'Champions': '#10B981', // Green
                'New / Recent': '#3B82F6', // Blue
                'At Risk': '#F59E0B', // Yellow
                'Lost Customers': '#EF4444' // Red
            };
            
            // Group data by segment for Plotly legends
            const segments = ['Champions', 'New / Recent', 'At Risk', 'Lost Customers'];
            segments.forEach(seg => {
                const idx = currentData.rfm.segment.map((s, i) => s === seg ? i : -1).filter(i => i !== -1);
                if (idx.length > 0) {
                    traces.push({
                        name: seg,
                        x: idx.map(i => currentData.rfm.recency[i]),
                        y: idx.map(i => currentData.rfm.monetary[i]),
                        text: idx.map(i => `${currentData.rfm.customers[i]}<br>Orders: ${currentData.rfm.frequency[i]}`),
                        mode: 'markers',
                        type: 'scatter',
                        marker: {
                            size: idx.map(i => Math.min(Math.max(currentData.rfm.frequency[i] * 3, 5), 30)), // Bubble size by frequency
                            color: colors[seg],
                            opacity: 0.7,
                            line: { width: 1, color: 'white' }
                        }
                    });
                }
            });
            layout = getPlotlyLayout('Customer Segmentation (RFM)', { xaxis: { title: 'Recency (Days Since Last Order)', autorange: 'reversed' }, yaxis: { title: 'Monetary Value (Total Spend $)' }, hovermode: 'closest' });
        }
        
        // Use Plotly.react for smooth animations when data changes
        Plotly.react(containerId, traces, layout, {responsive: true});
    };

    // --- DATA FETCHING & UI POPULATION ---
    const fetchAndUpdate = async () => {
        // Collect current filter values
        const filters = {};
        let urlHasParams = false;
        
        filterSelects.forEach(select => {
            const key = select.id.replace('filter-', '');
            
            // If initial load, check URL params first
            if (isInitialLoad && urlParams.has(key)) {
                filters[key] = urlParams.get(key);
                urlHasParams = true;
            } else {
                filters[key] = select.value;
            }
        });

        // Update URL state
        if (!isInitialLoad) {
            const newUrl = new URL(window.location);
            Object.keys(filters).forEach(k => {
                if(filters[k] !== 'All') newUrl.searchParams.set(k, filters[k]);
                else newUrl.searchParams.delete(k);
            });
            window.history.replaceState({}, '', newUrl);
        }

        try {
            if(isInitialLoad) loader.classList.remove('hidden');

            const response = await fetch(`/api/insights/${datasetId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filters }) 
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to load insights');
            
            currentData = data; 
            
            // Populate Filters (Only on initial load)
            if (isInitialLoad && data.filter_options) {
                Object.keys(data.filter_options).forEach(key => {
                    const select = document.getElementById(`filter-${key}`);
                    if (select && data.filter_options[key].length > 0) {
                        data.filter_options[key].forEach(val => {
                            const opt = document.createElement('option');
                            opt.value = val;
                            opt.textContent = val;
                            select.appendChild(opt);
                        });
                        
                        // Set value from URL if present
                        if (urlParams.has(key)) {
                            select.value = urlParams.get(key);
                        }
                    }
                });
                
                if (urlParams.has('chart')) {
                    chartSelector.value = urlParams.get('chart');
                }
                
                isInitialLoad = false;
            }

            // Populate KPIs
            if (data.kpi) {
                document.getElementById('kpi-sales').textContent = formatCurrency(data.kpi.total_sales);
                document.getElementById('kpi-profit').textContent = formatCurrency(data.kpi.total_profit);
                document.getElementById('kpi-orders').textContent = formatNumber(data.kpi.total_orders);
                document.getElementById('kpi-aov').textContent = formatCurrency(data.kpi.average_order_value);
            }

            // Text Insights
            if (data.text_insights) {
                const list = document.getElementById('insights-list');
                list.innerHTML = '';
                if(data.text_insights.length === 0) list.innerHTML = '<p class="text-gray-500">No specific insights for this filtered view.</p>';
                data.text_insights.forEach(insight => {
                    const item = document.createElement('div');
                    item.className = 'flex items-start mb-2';
                    item.innerHTML = `<i class="fas fa-check-circle text-secondary mt-1 mr-2"></i><span>${insight}</span>`;
                    list.appendChild(item);
                });
            }

            // Render Chart with transition
            renderChart();

            loader.classList.add('hidden');
            dashboardContent.classList.remove('hidden');
            window.dispatchEvent(new Event('resize'));

        } catch (error) {
            loader.innerHTML = `<div class="text-red-500 text-center"><i class="fas fa-exclamation-triangle text-3xl mb-2"></i><br>Error: ${error.message}</div>`;
        }
    };

    // --- EVENT LISTENERS ---
    filterSelects.forEach(select => select.addEventListener('change', fetchAndUpdate));
    
    chartSelector.addEventListener('change', () => {
        // Update URL state for chart type
        const newUrl = new URL(window.location);
        newUrl.searchParams.set('chart', chartSelector.value);
        window.history.replaceState({}, '', newUrl);
        renderChart();
    });

    // Initial Load
    await fetchAndUpdate();

    // Theme listener
    window.addEventListener('theme-changed', renderChart);

    // PDF Export
    const exportPdfBtn = document.getElementById('export-pdf-btn');
    if (exportPdfBtn) {
        exportPdfBtn.addEventListener('click', () => {
            const element = document.getElementById('dashboard-content');
            const opt = { margin: 0.5, filename: `InsightSales_Report.pdf`, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 2 }, jsPDF: { unit: 'in', format: 'letter', orientation: 'landscape' } };
            html2pdf().set(opt).from(element).save();
        });
    }
});
