import { useState, useEffect } from 'react';
import axios from 'axios';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import './App.css';

const API_BASE = 'http://localhost:3000';

function App() {
  const [settings, setSettings] = useState({
    sl_percent: 1,
    tp_percent: 2,
    position_size: 0.01,
    force_close_minutes: 60,
    flipster_api_key: '',
    flipster_api_secret: '',
    use_testnet: true
  });
  const [stats, setStats] = useState({
    balance: null,
    position: null,
    pnl: [],
    alertLog: []
  });
  const [status, setStatus] = useState('');

  useEffect(() => {
    fetchSettings();
    fetchStats();
    const interval = setInterval(fetchStats, 5000); // 5s refresh
    return () => clearInterval(interval);
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/settings`);
      setSettings(res.data);
    } catch (e) { console.error('Settings fetch failed'); }
  };

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/stats`);
      setStats(res.data);
    } catch (e) { console.error('Stats fetch failed'); }
  };

  const handleSave = async () => {
    try {
      await axios.post(`${API_BASE}/api/settings`, settings);
      setStatus('Settings saved successfully!');
      setTimeout(() => setStatus(''), 3000);
    } catch (e) { setStatus('Failed to save settings.'); }
  };

  const handleForceClose = async () => {
    if (window.confirm('Are you sure you want to force close on Flipster?')) {
      try {
        await axios.post(`${API_BASE}/api/force-close`);
        setStatus('Force close triggered.');
        setTimeout(() => setStatus(''), 3000);
        fetchStats();
      } catch (e) { setStatus('Force close failed.'); }
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? parseFloat(value) : value)
    }));
  };

  // Format PnL data for chart - Handles Flipster format
  const pnlData = [...(stats.pnl || [])].reverse().map(item => {
    const timeVal = item.timestamp || Date.now();
    const pnlVal = item.pnl || 0;

    return {
      time: new Date(timeVal).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      pnl: parseFloat(pnlVal)
    };
  });

  // Calculate cumulative PnL for visual
  let cumulative = 0;
  const cumulativeData = pnlData.map(d => {
    cumulative += d.pnl;
    return { ...d, cumulative };
  });

  // Position data helpers - Flipster format
  const positionSize = stats.position?.quantity || 0;
  const unrealisedPnl = stats.position?.unrealizedPnl || 0;

  return (
    <div className="container">
      <h1>Flipster.io Bot Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Balance (USDT)</span>
          <span className="stat-value">{parseFloat(stats.balance?.wallet_balance || 0).toFixed(2)} USDT</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Current Position</span>
          <span className={`stat-value ${stats.position?.side === 'long' ? 'pnl-pos' : (stats.position?.side === 'short' ? 'pnl-neg' : '')}`}>
            {parseFloat(positionSize) > 0 ? `${stats.position.side.toUpperCase()} ${positionSize} BTC` : 'No Position'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Unrealized P&L</span>
          <span className={`stat-value ${parseFloat(unrealisedPnl) >= 0 ? 'pnl-pos' : 'pnl-neg'}`}>
            {parseFloat(positionSize) > 0 ? `${parseFloat(unrealisedPnl).toFixed(2)} USDT` : '0.00'}
          </span>
        </div>
      </div>

      <div className="section">
        <h3>Recent Webhook Alerts</h3>
        <div className="alert-list">
          {stats.alertLog?.length > 0 ? stats.alertLog.map((log, i) => (
            <div key={i} className="alert-item">
              <span className="alert-time">[{log.time}]</span>
              <span className="alert-msg">{log.message}</span>
            </div>
          )) : <div className="alert-item">No alerts received yet...</div>}
        </div>
      </div>

      <div className="section">
        <h3>Daily P&L History</h3>
        <div className="chart-container" style={{ height: '300px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={cumulativeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
              <XAxis dataKey="time" stroke="#848e9c" fontSize={12} />
              <YAxis stroke="#848e9c" fontSize={12} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e2329', border: '1px solid #30363d' }}
                itemStyle={{ color: '#f3ba2f' }}
              />
              <Area type="monotone" dataKey="cumulative" stroke="#f3ba2f" fill="#f3ba2f33" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="section" style={{ marginTop: '30px' }}>
        <h3>Trading Parameter Settings</h3>
        <div className="grid">
          <div className="field">
            <label>Stop Loss (%)</label>
            <input name="sl_percent" type="number" step="0.1" value={settings.sl_percent} onChange={handleChange} />
          </div>
          <div className="field">
            <label>Take Profit (%)</label>
            <input name="tp_percent" type="number" step="0.1" value={settings.tp_percent} onChange={handleChange} />
          </div>
          <div className="field">
            <label>Position Size (BTC)</label>
            <input name="position_size" type="number" step="0.001" value={settings.position_size} onChange={handleChange} />
          </div>
          <div className="field">
            <label>Force Close Timer (Minutes)</label>
            <input name="force_close_minutes" type="number" value={settings.force_close_minutes} onChange={handleChange} />
          </div>
        </div>
      </div>

      <div className="section">
        <h3>Flipster API Credentials</h3>
        <div className="field" style={{ marginBottom: '10px' }}>
          <label>API Key</label>
          <input name="flipster_api_key" type="password" value={settings.flipster_api_key} onChange={handleChange} />
        </div>
        <div className="field">
          <label>API Secret</label>
          <input name="flipster_api_secret" type="password" value={settings.flipster_api_secret} onChange={handleChange} />
        </div>
        <div className="field" style={{ marginTop: '10px', flexDirection: 'row', alignItems: 'center' }}>
          <input name="use_testnet" type="checkbox" checked={settings.use_testnet} onChange={handleChange} style={{ width: 'auto', marginRight: '10px' }} />
          <label style={{ marginBottom: 0 }}>Use Testnet (If available)</label>
        </div>
      </div>

      <button onClick={handleSave}>Save Flipster Settings</button>

      {status && <div className="status-message">{status}</div>}

      <div className="section" style={{ marginTop: '40px', borderTop: '1px solid #30363d' }}>
        <button className="btn-danger" onClick={handleForceClose}>Emergency Force Close</button>
      </div>
    </div>
  );
}

export default App;
