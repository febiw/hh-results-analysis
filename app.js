// ============================
// HACKNEY HALF MARATHON 2026
// Race Analytics Dashboard
// ============================

let raceData = [];

// Chart.js global defaults
Chart.defaults.color = '#a0a0b0';
Chart.defaults.borderColor = '#2a2a3e';
Chart.defaults.font.family = "'Inter', sans-serif";

// ---- Utilities ----
function timeToMinutes(timeStr) {
    if (!timeStr) return null;
    const parts = timeStr.trim().split(':');
    if (parts.length === 3) {
        return parseInt(parts[0]) * 60 + parseInt(parts[1]) + parseInt(parts[2]) / 60;
    }
    return null;
}

function minutesToTime(mins) {
    const h = Math.floor(mins / 60);
    const m = Math.floor(mins % 60);
    const s = Math.round((mins % 1) * 60);
    if (h > 0) {
        return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${m}:${String(s).padStart(2, '0')}`;
}

function paceToMinutes(paceStr) {
    if (!paceStr) return null;
    const match = paceStr.match(/(\d+):(\d+)/);
    if (match) {
        return parseInt(match[1]) + parseInt(match[2]) / 60;
    }
    return null;
}

function median(arr) {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ---- CSV Loading ----
async function loadData() {
    const response = await fetch('Hackney_Half_Marathon_Half_Marathon_results_2026-05-18.csv');
    const text = await response.text();
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');

    for (let i = 1; i < lines.length; i++) {
        // Handle commas in club names by careful parsing
        const line = lines[i];
        const parts = [];
        let current = '';
        let inQuotes = false;
        for (let c = 0; c < line.length; c++) {
            if (line[c] === '"') {
                inQuotes = !inQuotes;
            } else if (line[c] === ',' && !inQuotes) {
                parts.push(current.trim());
                current = '';
            } else {
                current += line[c];
            }
        }
        parts.push(current.trim());

        if (parts.length >= 8) {
            const chipTime = parts[7];
            const minutes = timeToMinutes(chipTime);
            if (minutes === null) continue;

            raceData.push({
                position: parseInt(parts[0]) || 0,
                bib: parts[1],
                name: parts[2],
                gender: parts[3],
                genderPos: parseInt(parts[4]) || 0,
                category: parts[5],
                categoryPos: parseInt(parts[6]) || 0,
                chipTime: chipTime,
                chipMinutes: minutes,
                pace: parts[8] || '',
                paceMinutes: paceToMinutes(parts[8]),
                club: parts.slice(9).join(',').trim()
            });
        }
    }

    renderDashboard();
}

// ---- Dashboard Rendering ----
function renderDashboard() {
    computeOverviewStats();
    renderCumulativeChart();
    renderDistributionChart();
    renderPaceChart();
    renderGenderAnalysis();
    renderCategoryCharts();
    renderClubCharts();
    renderInsights();
    loadComparisonData();
    setupSearch();
}

// ---- Overview Stats ----
function computeOverviewStats() {
    const allTimes = raceData.map(r => r.chipMinutes);
    const medianTime = median(allTimes);
    const allPaces = raceData.filter(r => r.paceMinutes).map(r => r.paceMinutes);
    const medianPace = median(allPaces);
    const clubs = new Set(raceData.filter(r => r.club).map(r => r.club));

    document.getElementById('stat-median').textContent = minutesToTime(medianTime);
    document.getElementById('stat-winner').textContent = raceData[0].chipTime;
    document.getElementById('stat-slowest').textContent = raceData[raceData.length - 1].chipTime;
    document.getElementById('stat-avg-pace').textContent = minutesToTime(medianPace) + ' /km';
    document.getElementById('stat-clubs').textContent = clubs.size.toLocaleString();
}

// ---- Cumulative Finishers Chart ----
function renderCumulativeChart() {
    const times = raceData.map(r => r.chipMinutes).sort((a, b) => a - b);
    // Group into 5-minute bins
    const minTime = Math.floor(times[0] / 5) * 5;
    const maxTime = Math.ceil(times[times.length - 1] / 5) * 5;
    const labels = [];
    const data = [];
    let cumulative = 0;
    let timeIdx = 0;

    for (let t = minTime; t <= maxTime; t += 5) {
        while (timeIdx < times.length && times[timeIdx] <= t) {
            cumulative++;
            timeIdx++;
        }
        labels.push(minutesToTime(t));
        data.push(cumulative);
    }

    new Chart(document.getElementById('chart-cumulative'), {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Cumulative Finishers',
                data,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.3,
                pointRadius: 0,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => `Time: ${items[0].label}`,
                        label: (item) => `${item.raw.toLocaleString()} finishers`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time' }, ticks: { maxTicksLimit: 12 } },
                y: { title: { display: true, text: 'Cumulative Finishers' }, beginAtZero: true }
            }
        }
    });
}

// ---- Distribution Chart ----
function renderDistributionChart() {
    const times = raceData.map(r => r.chipMinutes);
    const minTime = Math.floor(Math.min(...times) / 5) * 5;
    const maxTime = Math.ceil(Math.max(...times) / 5) * 5;
    const bins = {};

    for (let t = minTime; t < maxTime; t += 5) {
        bins[t] = 0;
    }
    times.forEach(t => {
        const bin = Math.floor(t / 5) * 5;
        if (bins[bin] !== undefined) bins[bin]++;
    });

    const labels = Object.keys(bins).map(b => minutesToTime(parseInt(b)));
    const data = Object.values(bins);

    new Chart(document.getElementById('chart-distribution'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Runners',
                data,
                backgroundColor: 'rgba(99, 102, 241, 0.7)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => `${items[0].label} – ${labels[items[0].dataIndex + 1] || ''}`,
                        label: (item) => `${item.raw.toLocaleString()} runners`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time (5-min bins)' }, ticks: { maxTicksLimit: 15 } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

// ---- Pace Chart ----
function renderPaceChart() {
    const paces = raceData.filter(r => r.paceMinutes).map(r => r.paceMinutes);
    const minPace = Math.floor(Math.min(...paces) * 2) / 2;
    const maxPace = Math.ceil(Math.max(...paces) * 2) / 2;
    const bins = {};

    for (let p = minPace; p < maxPace; p += 0.5) {
        bins[p.toFixed(1)] = 0;
    }
    paces.forEach(p => {
        const bin = (Math.floor(p * 2) / 2).toFixed(1);
        if (bins[bin] !== undefined) bins[bin]++;
    });

    const labels = Object.keys(bins).map(b => {
        const m = Math.floor(parseFloat(b));
        const s = Math.round((parseFloat(b) - m) * 60);
        return `${m}:${String(s).padStart(2, '0')}`;
    });
    const data = Object.values(bins);

    new Chart(document.getElementById('chart-pace'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Runners',
                data,
                backgroundColor: 'rgba(16, 185, 129, 0.7)',
                borderColor: 'rgba(16, 185, 129, 1)',
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.raw.toLocaleString()} runners`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Pace (min/km)' }, ticks: { maxTicksLimit: 15 } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

// ---- Gender Analysis ----
function renderGenderAnalysis() {
    const males = raceData.filter(r => r.gender === 'Male');
    const females = raceData.filter(r => r.gender === 'Female');

    const maleMedian = median(males.map(r => r.chipMinutes));
    const femaleMedian = median(females.map(r => r.chipMinutes));
    const gap = femaleMedian - maleMedian;

    document.getElementById('stat-male-median').textContent = minutesToTime(maleMedian);
    document.getElementById('stat-female-median').textContent = minutesToTime(femaleMedian);
    document.getElementById('stat-gender-gap').textContent = `${Math.round(gap)} min`;

    // Overlaid histogram
    const allTimes = raceData.map(r => r.chipMinutes);
    const minTime = Math.floor(Math.min(...allTimes) / 5) * 5;
    const maxTime = Math.ceil(Math.max(...allTimes) / 5) * 5;

    const maleBins = {};
    const femaleBins = {};
    for (let t = minTime; t < maxTime; t += 5) {
        maleBins[t] = 0;
        femaleBins[t] = 0;
    }
    males.forEach(r => {
        const bin = Math.floor(r.chipMinutes / 5) * 5;
        if (maleBins[bin] !== undefined) maleBins[bin]++;
    });
    females.forEach(r => {
        const bin = Math.floor(r.chipMinutes / 5) * 5;
        if (femaleBins[bin] !== undefined) femaleBins[bin]++;
    });

    const labels = Object.keys(maleBins).map(b => minutesToTime(parseInt(b)));

    new Chart(document.getElementById('chart-gender'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Male',
                    data: Object.values(maleBins),
                    backgroundColor: 'rgba(59, 130, 246, 0.6)',
                    borderColor: 'rgba(59, 130, 246, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                },
                {
                    label: 'Female',
                    data: Object.values(femaleBins),
                    backgroundColor: 'rgba(236, 72, 153, 0.6)',
                    borderColor: 'rgba(236, 72, 153, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        title: (items) => `${items[0].label}`,
                        label: (item) => `${item.dataset.label}: ${item.raw.toLocaleString()}`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time (5-min bins)' }, ticks: { maxTicksLimit: 15 } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

// ---- Category Charts ----
function renderCategoryCharts() {
    // Define age group order
    const ageGroups = ['17-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80+'];

    const maleCategories = {};
    const femaleCategories = {};

    raceData.forEach(r => {
        if (!r.category) return;
        let ageGroup = r.category.replace(/^[MF]/, '').replace('80.', '80+');
        if (!ageGroups.includes(ageGroup)) return;

        if (r.gender === 'Male') {
            if (!maleCategories[ageGroup]) maleCategories[ageGroup] = [];
            maleCategories[ageGroup].push(r.chipMinutes);
        } else if (r.gender === 'Female') {
            if (!femaleCategories[ageGroup]) femaleCategories[ageGroup] = [];
            femaleCategories[ageGroup].push(r.chipMinutes);
        }
    });

    const labels = ageGroups.filter(ag => (maleCategories[ag] && maleCategories[ag].length > 0) || (femaleCategories[ag] && femaleCategories[ag].length > 0));

    const maleMedians = labels.map(ag => maleCategories[ag] ? median(maleCategories[ag]) : null);
    const femaleMedians = labels.map(ag => femaleCategories[ag] ? median(femaleCategories[ag]) : null);

    new Chart(document.getElementById('chart-categories'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Male Median',
                    data: maleMedians,
                    backgroundColor: 'rgba(59, 130, 246, 0.7)',
                    borderColor: 'rgba(59, 130, 246, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                },
                {
                    label: 'Female Median',
                    data: femaleMedians,
                    backgroundColor: 'rgba(236, 72, 153, 0.7)',
                    borderColor: 'rgba(236, 72, 153, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${minutesToTime(item.raw)}`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Age Group' } },
                y: {
                    title: { display: true, text: 'Median Finish (minutes)' },
                    beginAtZero: false,
                    ticks: { callback: (v) => minutesToTime(v) }
                }
            }
        }
    });

    // Category count chart
    const maleCounts = labels.map(ag => maleCategories[ag] ? maleCategories[ag].length : 0);
    const femaleCounts = labels.map(ag => femaleCategories[ag] ? femaleCategories[ag].length : 0);

    new Chart(document.getElementById('chart-category-count'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Male',
                    data: maleCounts,
                    backgroundColor: 'rgba(59, 130, 246, 0.7)',
                    borderColor: 'rgba(59, 130, 246, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                },
                {
                    label: 'Female',
                    data: femaleCounts,
                    backgroundColor: 'rgba(236, 72, 153, 0.7)',
                    borderColor: 'rgba(236, 72, 153, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${item.raw.toLocaleString()} runners`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Age Group' } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

// ---- Club Charts ----
function renderClubCharts() {
    const clubData = {};
    raceData.forEach(r => {
        if (!r.club) return;
        if (!clubData[r.club]) clubData[r.club] = [];
        clubData[r.club].push(r.chipMinutes);
    });

    // Fastest clubs (min 5 runners)
    const fastClubs = Object.entries(clubData)
        .filter(([_, times]) => times.length >= 5)
        .map(([name, times]) => ({ name, median: median(times), count: times.length }))
        .sort((a, b) => a.median - b.median)
        .slice(0, 20);

    new Chart(document.getElementById('chart-clubs-fast'), {
        type: 'bar',
        data: {
            labels: fastClubs.map(c => c.name),
            datasets: [{
                label: 'Median Time',
                data: fastClubs.map(c => c.median),
                backgroundColor: 'rgba(99, 102, 241, 0.7)',
                borderColor: 'rgba(99, 102, 241, 1)',
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (item) => `Median: ${minutesToTime(item.raw)} (${fastClubs[item.dataIndex].count} runners)`
                    }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Median Finish (minutes)' },
                    ticks: { callback: (v) => minutesToTime(v) }
                },
                y: { ticks: { font: { size: 11 } } }
            }
        }
    });

    // Largest clubs
    const bigClubs = Object.entries(clubData)
        .map(([name, times]) => ({ name, count: times.length, median: median(times) }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

    new Chart(document.getElementById('chart-clubs-big'), {
        type: 'bar',
        data: {
            labels: bigClubs.map(c => c.name),
            datasets: [{
                label: 'Runners',
                data: bigClubs.map(c => c.count),
                backgroundColor: 'rgba(16, 185, 129, 0.7)',
                borderColor: 'rgba(16, 185, 129, 1)',
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.raw} runners · Median: ${minutesToTime(bigClubs[item.dataIndex].median)}`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true },
                y: { ticks: { font: { size: 11 } } }
            }
        }
    });
}

// ---- Insights / Narratives ----
function renderInsights() {
    renderRoundNumberChart();
    renderAgeCurveChart();
    renderClubEffectChart();
    renderGenderParticipationChart();
    renderPercentilesChart();
}

function renderRoundNumberChart() {
    const barriers = [
        { label: '1:30', minutes: 90 },
        { label: '1:45', minutes: 105 },
        { label: '2:00', minutes: 120 },
        { label: '2:15', minutes: 135 },
        { label: '2:30', minutes: 150 }
    ];

    const justUnder = [];
    const justOver = [];

    barriers.forEach(b => {
        const under = raceData.filter(r => r.chipMinutes >= b.minutes - 2 && r.chipMinutes < b.minutes).length;
        const over = raceData.filter(r => r.chipMinutes >= b.minutes && r.chipMinutes < b.minutes + 2).length;
        justUnder.push(under);
        justOver.push(over);
    });

    new Chart(document.getElementById('chart-round-numbers'), {
        type: 'bar',
        data: {
            labels: barriers.map(b => b.label),
            datasets: [
                {
                    label: 'Just Under (2 min before)',
                    data: justUnder,
                    backgroundColor: 'rgba(16, 185, 129, 0.7)',
                    borderColor: 'rgba(16, 185, 129, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                },
                {
                    label: 'Just Over (2 min after)',
                    data: justOver,
                    backgroundColor: 'rgba(239, 68, 68, 0.7)',
                    borderColor: 'rgba(239, 68, 68, 1)',
                    borderWidth: 1,
                    borderRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        afterBody: (items) => {
                            const idx = items[0].dataIndex;
                            const ratio = (justUnder[idx] / justOver[idx]).toFixed(2);
                            return `Ratio: ${ratio}× more under`;
                        }
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Time Barrier' } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

function renderAgeCurveChart() {
    const ageGroups = ['17-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74'];

    const maleByAge = {};
    const femaleByAge = {};

    raceData.forEach(r => {
        if (!r.category) return;
        let age = r.category.replace(/^[MF]/, '').replace('80.', '80+');
        if (!ageGroups.includes(age)) return;
        if (r.gender === 'Male') {
            if (!maleByAge[age]) maleByAge[age] = [];
            maleByAge[age].push(r.chipMinutes);
        } else if (r.gender === 'Female') {
            if (!femaleByAge[age]) femaleByAge[age] = [];
            femaleByAge[age].push(r.chipMinutes);
        }
    });

    const labels = ageGroups.filter(ag => (maleByAge[ag] && maleByAge[ag].length >= 3) || (femaleByAge[ag] && femaleByAge[ag].length >= 3));
    const maleMedians = labels.map(ag => maleByAge[ag] ? median(maleByAge[ag]) : null);
    const femaleMedians = labels.map(ag => femaleByAge[ag] ? median(femaleByAge[ag]) : null);

    new Chart(document.getElementById('chart-age-curve'), {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Male Median',
                    data: maleMedians,
                    borderColor: 'rgba(59, 130, 246, 1)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    borderWidth: 2.5
                },
                {
                    label: 'Female Median',
                    data: femaleMedians,
                    borderColor: 'rgba(236, 72, 153, 1)',
                    backgroundColor: 'rgba(236, 72, 153, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    borderWidth: 2.5
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${minutesToTime(item.raw)}`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Age Group' } },
                y: {
                    title: { display: true, text: 'Median Finish Time' },
                    reverse: false,
                    ticks: { callback: (v) => minutesToTime(v) }
                }
            }
        }
    });
}

function renderClubEffectChart() {
    const clubRunners = raceData.filter(r => r.club);
    const unattached = raceData.filter(r => !r.club);

    const allTimes = raceData.map(r => r.chipMinutes);
    const minTime = Math.floor(Math.min(...allTimes) / 10) * 10;
    const maxTime = Math.ceil(Math.max(...allTimes) / 10) * 10;

    const clubBins = {};
    const unattBins = {};
    for (let t = minTime; t < maxTime; t += 10) {
        clubBins[t] = 0;
        unattBins[t] = 0;
    }

    clubRunners.forEach(r => {
        const bin = Math.floor(r.chipMinutes / 10) * 10;
        if (clubBins[bin] !== undefined) clubBins[bin]++;
    });
    unattached.forEach(r => {
        const bin = Math.floor(r.chipMinutes / 10) * 10;
        if (unattBins[bin] !== undefined) unattBins[bin]++;
    });

    // Normalize to percentages
    const clubTotal = clubRunners.length;
    const unattTotal = unattached.length;
    const labels = Object.keys(clubBins).map(b => minutesToTime(parseInt(b)));
    const clubData = Object.values(clubBins).map(v => (v / clubTotal * 100).toFixed(1));
    const unattData = Object.values(unattBins).map(v => (v / unattTotal * 100).toFixed(1));

    new Chart(document.getElementById('chart-club-effect'), {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: `Club Runners (n=${clubTotal.toLocaleString()})`,
                    data: clubData,
                    borderColor: 'rgba(99, 102, 241, 1)',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 3,
                    borderWidth: 2.5
                },
                {
                    label: `Unattached (n=${unattTotal.toLocaleString()})`,
                    data: unattData,
                    borderColor: 'rgba(245, 158, 11, 1)',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 3,
                    borderWidth: 2.5
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${item.raw}%`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time (10-min bins)' }, ticks: { maxTicksLimit: 12 } },
                y: { title: { display: true, text: '% of Group' }, beginAtZero: true }
            }
        }
    });
}

function renderGenderParticipationChart() {
    const ageGroups = ['17-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74'];

    const maleCount = {};
    const femaleCount = {};

    raceData.forEach(r => {
        if (!r.category) return;
        let age = r.category.replace(/^[MF]/, '').replace('80.', '80+');
        if (!ageGroups.includes(age)) return;
        if (r.gender === 'Male') {
            maleCount[age] = (maleCount[age] || 0) + 1;
        } else if (r.gender === 'Female') {
            femaleCount[age] = (femaleCount[age] || 0) + 1;
        }
    });

    const labels = ageGroups.filter(ag => (maleCount[ag] || 0) + (femaleCount[ag] || 0) > 10);
    const femalePercent = labels.map(ag => {
        const m = maleCount[ag] || 0;
        const f = femaleCount[ag] || 0;
        return ((f / (m + f)) * 100).toFixed(1);
    });

    new Chart(document.getElementById('chart-gender-participation'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: '% Female',
                data: femalePercent,
                backgroundColor: femalePercent.map(v => parseFloat(v) >= 50 ? 'rgba(236, 72, 153, 0.7)' : 'rgba(59, 130, 246, 0.7)'),
                borderColor: femalePercent.map(v => parseFloat(v) >= 50 ? 'rgba(236, 72, 153, 1)' : 'rgba(59, 130, 246, 1)'),
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (item) => {
                            const ag = labels[item.dataIndex];
                            const m = maleCount[ag] || 0;
                            const f = femaleCount[ag] || 0;
                            return `${item.raw}% female (${f} women, ${m} men)`;
                        }
                    }
                },
                annotation: undefined
            },
            scales: {
                x: { title: { display: true, text: 'Age Group' } },
                y: {
                    title: { display: true, text: '% Female Participation' },
                    min: 0,
                    max: 70,
                    ticks: { callback: (v) => v + '%' }
                }
            }
        },
        plugins: [{
            id: 'parityLine',
            afterDraw(chart) {
                const ctx = chart.ctx;
                const yAxis = chart.scales.y;
                const xAxis = chart.scales.x;
                const y = yAxis.getPixelForValue(50);
                ctx.save();
                ctx.beginPath();
                ctx.setLineDash([6, 4]);
                ctx.strokeStyle = 'rgba(255,255,255,0.4)';
                ctx.lineWidth = 1.5;
                ctx.moveTo(xAxis.left, y);
                ctx.lineTo(xAxis.right, y);
                ctx.stroke();
                ctx.fillStyle = 'rgba(255,255,255,0.5)';
                ctx.font = '11px Inter';
                ctx.fillText('50% parity', xAxis.right - 70, y - 8);
                ctx.restore();
            }
        }]
    });
}

function renderPercentilesChart() {
    const sortedTimes = raceData.map(r => r.chipMinutes).sort((a, b) => a - b);
    const n = sortedTimes.length;

    const percentiles = [];
    for (let p = 1; p <= 99; p++) {
        const idx = Math.floor(n * p / 100);
        percentiles.push({ p, time: sortedTimes[idx] });
    }

    new Chart(document.getElementById('chart-percentiles'), {
        type: 'line',
        data: {
            labels: percentiles.map(d => `P${d.p}`),
            datasets: [{
                label: 'Finish Time',
                data: percentiles.map(d => d.time),
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.3,
                pointRadius: 0,
                pointHoverRadius: 6,
                borderWidth: 2.5
            }]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => `Percentile ${items[0].label}`,
                        label: (item) => `Finish time: ${minutesToTime(item.raw)}`,
                        afterLabel: (item) => `${item.dataIndex + 1}% of runners finish faster`
                    }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Percentile' },
                    ticks: {
                        maxTicksLimit: 10,
                        callback: function(val, idx) {
                            const p = idx + 1;
                            return p % 10 === 0 ? `P${p}` : '';
                        }
                    }
                },
                y: {
                    title: { display: true, text: 'Finish Time' },
                    ticks: { callback: (v) => minutesToTime(v) }
                }
            }
        }
    });
}

// ---- Year-over-Year Comparison ----
async function loadComparisonData() {
    try {
        const resp = await fetch('comparison_data.json');
        const data = await resp.json();
        renderYoYCharts(data);
    } catch (e) {
        console.log('No comparison data available:', e);
    }
}

function renderYoYCharts(data) {
    renderYoYDistribution(data);
    renderYoYPercentiles(data);
    renderYoYCategories(data);
    renderYoYImprovements(data);
    renderYoYNewcomers(data);
}

function renderYoYDistribution(data) {
    const bins = data.distributionBins;
    const keys = Object.keys(bins).map(Number).sort((a, b) => a - b);
    // Filter to meaningful range
    const filtered = keys.filter(k => bins[String(k)].y2025 > 0 || bins[String(k)].y2026 > 0);

    new Chart(document.getElementById('chart-yoy-distribution'), {
        type: 'line',
        data: {
            labels: filtered.map(k => minutesToTime(k)),
            datasets: [
                {
                    label: '2025 (20,902)',
                    data: filtered.map(k => bins[String(k)].y2025),
                    borderColor: 'rgba(245, 158, 11, 1)',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2.5
                },
                {
                    label: '2026 (23,645)',
                    data: filtered.map(k => bins[String(k)].y2026),
                    borderColor: 'rgba(99, 102, 241, 1)',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2.5
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${item.raw} runners`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time (5-min bins)' }, ticks: { maxTicksLimit: 12 } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

function renderYoYPercentiles(data) {
    const percentiles = data.percentiles;
    const pKeys = Object.keys(percentiles).map(Number).sort((a, b) => a - b);
    const diffs = pKeys.map(p => +(percentiles[String(p)].t2026 - percentiles[String(p)].t2025).toFixed(1));

    new Chart(document.getElementById('chart-yoy-percentiles'), {
        type: 'bar',
        data: {
            labels: pKeys.map(p => `P${p}`),
            datasets: [{
                label: 'Time Difference (2026 - 2025)',
                data: diffs,
                backgroundColor: diffs.map(d => d >= 0 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(16, 185, 129, 0.7)'),
                borderColor: diffs.map(d => d >= 0 ? 'rgba(239, 68, 68, 1)' : 'rgba(16, 185, 129, 1)'),
                borderWidth: 1,
                borderRadius: 2
            }]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => `Percentile ${pKeys[items[0].dataIndex]}`,
                        label: (item) => {
                            const p = pKeys[item.dataIndex];
                            const t25 = percentiles[String(p)].t2025;
                            const t26 = percentiles[String(p)].t2026;
                            return [
                                `2025: ${minutesToTime(t25)}`,
                                `2026: ${minutesToTime(t26)}`,
                                `Diff: ${item.raw >= 0 ? '+' : ''}${item.raw.toFixed(1)} min`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Percentile' }, ticks: { maxTicksLimit: 20, callback: (v, i) => (pKeys[i] % 10 === 0) ? `P${pKeys[i]}` : '' } },
                y: { title: { display: true, text: 'Minutes Slower (+) / Faster (-)' } }
            }
        }
    });
}

function renderYoYCategories(data) {
    const cats = data.categories;
    const order = ['M20-24','M25-29','M30-34','M35-39','M40-44','M45-49','M50-54','M55-59',
                   'F20-24','F25-29','F30-34','F35-39','F40-44','F45-49','F50-54','F55-59'];
    const available = order.filter(c => cats[c]);
    const diffs = available.map(c => +(cats[c].median2026 - cats[c].median2025).toFixed(1));

    new Chart(document.getElementById('chart-yoy-categories'), {
        type: 'bar',
        data: {
            labels: available,
            datasets: [{
                label: 'Median Shift (min)',
                data: diffs,
                backgroundColor: available.map(c => c.startsWith('M') ? 'rgba(59, 130, 246, 0.7)' : 'rgba(236, 72, 153, 0.7)'),
                borderColor: available.map(c => c.startsWith('M') ? 'rgba(59, 130, 246, 1)' : 'rgba(236, 72, 153, 1)'),
                borderWidth: 1,
                borderRadius: 3
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (item) => {
                            const c = available[item.dataIndex];
                            return [
                                `2025 median: ${minutesToTime(cats[c].median2025)} (n=${cats[c].count2025})`,
                                `2026 median: ${minutesToTime(cats[c].median2026)} (n=${cats[c].count2026})`,
                                `Shift: +${diffs[item.dataIndex]} min`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Category' }, ticks: { font: { size: 11 } } },
                y: { title: { display: true, text: 'Minutes Slower in 2026' }, beginAtZero: true }
            }
        }
    });
}

function renderYoYImprovements(data) {
    const bins = data.improvementBins;
    const keys = Object.keys(bins).map(Number).sort((a, b) => a - b);
    const filtered = keys.filter(k => bins[String(k)] > 0);

    new Chart(document.getElementById('chart-yoy-improvements'), {
        type: 'bar',
        data: {
            labels: filtered.map(k => `${k >= 0 ? '+' : ''}${k}`),
            datasets: [{
                label: 'Runners',
                data: filtered.map(k => bins[String(k)]),
                backgroundColor: filtered.map(k => k < 0 ? 'rgba(16, 185, 129, 0.7)' : k > 0 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(160, 160, 176, 0.7)'),
                borderColor: filtered.map(k => k < 0 ? 'rgba(16, 185, 129, 1)' : k > 0 ? 'rgba(239, 68, 68, 1)' : 'rgba(160, 160, 176, 1)'),
                borderWidth: 1,
                borderRadius: 2
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => {
                            const k = filtered[items[0].dataIndex];
                            return k < 0 ? `Improved by ${Math.abs(k)}-${Math.abs(k)+2} min` : `Slower by ${k}-${k+2} min`;
                        },
                        label: (item) => `${item.raw} runners`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Time Change (minutes, negative = faster)' }, ticks: { maxTicksLimit: 15 } },
                y: { title: { display: true, text: 'Number of Runners' }, beginAtZero: true }
            }
        }
    });
}

function renderYoYNewcomers(data) {
    const bins = data.newcomerBins;
    const keys = Object.keys(bins).map(Number).sort((a, b) => a - b);
    const filtered = keys.filter(k => bins[String(k)].newcomer > 0 || bins[String(k)].returner > 0);

    // Normalize to percentages
    const totalNewcomer = filtered.reduce((s, k) => s + bins[String(k)].newcomer, 0);
    const totalReturner = filtered.reduce((s, k) => s + bins[String(k)].returner, 0);

    new Chart(document.getElementById('chart-yoy-newcomers'), {
        type: 'line',
        data: {
            labels: filtered.map(k => minutesToTime(k)),
            datasets: [
                {
                    label: `Newcomers (n=${totalNewcomer.toLocaleString()})`,
                    data: filtered.map(k => (bins[String(k)].newcomer / totalNewcomer * 100).toFixed(2)),
                    borderColor: 'rgba(99, 102, 241, 1)',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2.5
                },
                {
                    label: `Returners (n=${totalReturner.toLocaleString()})`,
                    data: filtered.map(k => (bins[String(k)].returner / totalReturner * 100).toFixed(2)),
                    borderColor: 'rgba(16, 185, 129, 1)',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2.5
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, pointStyle: 'circle' } },
                tooltip: {
                    callbacks: {
                        label: (item) => `${item.dataset.label}: ${item.raw}%`
                    }
                }
            },
            scales: {
                x: { title: { display: true, text: 'Chip Time (5-min bins)' }, ticks: { maxTicksLimit: 12 } },
                y: { title: { display: true, text: '% of Group' }, beginAtZero: true }
            }
        }
    });
}

// ---- Search ----
function setupSearch() {
    const input = document.getElementById('search-input');
    const resultsDiv = document.getElementById('search-results');

    input.addEventListener('input', () => {
        const query = input.value.trim().toLowerCase();
        resultsDiv.innerHTML = '';

        if (query.length < 2) return;

        const matches = raceData.filter(r => r.name.toLowerCase().includes(query)).slice(0, 20);

        if (matches.length === 0) {
            resultsDiv.innerHTML = '<p style="color: var(--text-muted); padding: 1rem 0;">No results found.</p>';
            return;
        }

        matches.forEach(r => {
            const percentile = ((1 - r.position / raceData.length) * 100).toFixed(1);
            const genderPercentile = r.gender === 'Male'
                ? ((1 - r.genderPos / raceData.filter(x => x.gender === 'Male').length) * 100).toFixed(1)
                : r.gender === 'Female'
                    ? ((1 - r.genderPos / raceData.filter(x => x.gender === 'Female').length) * 100).toFixed(1)
                    : null;

            const div = document.createElement('div');
            div.className = 'search-result-item';
            div.innerHTML = `
                <div class="search-result-name">${escapeHtml(r.name)} <span class="percentile-badge">Top ${(100 - parseFloat(percentile)).toFixed(1)}%</span></div>
                <div class="search-result-details">
                    <span><strong>Position:</strong> ${r.position.toLocaleString()} / ${raceData.length.toLocaleString()}</span>
                    <span><strong>Time:</strong> <span class="search-result-highlight">${r.chipTime}</span></span>
                    <span><strong>Pace:</strong> ${r.pace}</span>
                    <br>
                    <span><strong>Gender:</strong> ${r.gender} (${r.genderPos.toLocaleString()}${r.gender ? ' of ' + raceData.filter(x => x.gender === r.gender).length.toLocaleString() : ''})</span>
                    <span><strong>Category:</strong> ${r.category} (${r.categoryPos})</span>
                    ${r.club ? `<span><strong>Club:</strong> ${escapeHtml(r.club)}</span>` : ''}
                </div>
            `;
            resultsDiv.appendChild(div);
        });
    });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ---- Init ----
loadData();
