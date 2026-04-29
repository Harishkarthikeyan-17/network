import { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldAlert, Shield, Activity, Users, Server } from 'lucide-react';

const API_BASE = "http://localhost:8000/api";

type Mode = 'LIVE' | 'CUSTOM' | 'DUMMY';

function App() {
  const [mode, setMode] = useState<Mode>('DUMMY');
  const [customIp, setCustomIp] = useState('192.168.1.10');
  const [currentIp, setCurrentIp] = useState('192.168.1.10');
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [generatedIps, setGeneratedIps] = useState<string[]>([]);

  useEffect(() => {
    if (mode === 'DUMMY') {
      generateDummyData();
    }
  }, [mode]);

  const generateDummyData = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/logs/generate`);
      setGeneratedIps(res.data.sample_ips);
      if (res.data.sample_ips.length > 0) {
        setCurrentIp(res.data.sample_ips[0]);
        fetchAnalysis(res.data.sample_ips[0]);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const simulateLiveRequest = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/logs/live`, {
        user_id: `user_live_${Math.floor(Math.random()*1000)}`,
        event_type: 'login',
        status: Math.random() > 0.8 ? 'INR' : 'SUCCESS',
        location: 'US'
      });
      // the backend auto-extracts IP or uses client host
      setCurrentIp(res.data.log.ip);
      fetchAnalysis(res.data.log.ip);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleCustomIpSearch = () => {
    setCurrentIp(customIp);
    fetchAnalysis(customIp);
  };

  const fetchAnalysis = async (ip: string) => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/analyze/${ip}`);
      if (res.data.error) {
        setAnalysis(null);
      } else {
        setAnalysis(res.data);
      }
    } catch (e) {
      console.error(e);
      setAnalysis(null);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen p-6 flex flex-col md:flex-row gap-6">
      
      {/* LEFT PANEL: Mode Selection */}
      <div className="w-full md:w-1/4 bg-surface rounded-xl p-5 border border-slate-700 shadow-xl flex flex-col">
        <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-blue-400">
          <Shield size={24} /> TrustShield Testing
        </h2>
        
        <div className="flex flex-col gap-3 mb-8">
          <button 
            className={`p-3 rounded-lg border text-left flex justify-between items-center transition-all ${mode === 'LIVE' ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 hover:border-slate-500'}`}
            onClick={() => setMode('LIVE')}
          >
            <div>
              <div className="font-semibold text-sm">Live Request Mode</div>
              <div className="text-xs text-slate-400">Capture client IP</div>
            </div>
            {mode === 'LIVE' && <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>}
          </button>

          <button 
            className={`p-3 rounded-lg border text-left transition-all ${mode === 'CUSTOM' ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 hover:border-slate-500'}`}
            onClick={() => setMode('CUSTOM')}
          >
            <div className="font-semibold text-sm">Custom IP Mode</div>
            <div className="text-xs text-slate-400">Enter a specific IP</div>
          </button>

          <button 
            className={`p-3 rounded-lg border text-left transition-all ${mode === 'DUMMY' ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 hover:border-slate-500'}`}
            onClick={() => { setMode('DUMMY'); generateDummyData(); }}
          >
            <div className="font-semibold text-sm">Dummy Data Mode</div>
            <div className="text-xs text-slate-400">Synthesize log patterns</div>
          </button>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-4 flex-1">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Actions</h3>
          
          {mode === 'LIVE' && (
            <button onClick={simulateLiveRequest} className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-medium transition-colors">
              Simulate Request
            </button>
          )}

          {mode === 'CUSTOM' && (
            <div className="flex flex-col gap-2">
              <input 
                type="text" 
                value={customIp}
                onChange={e => setCustomIp(e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Enter IP address"
              />
              <button onClick={handleCustomIpSearch} className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded font-medium transition-colors">
                Analyze IP
              </button>
            </div>
          )}

          {mode === 'DUMMY' && generatedIps.length > 0 && (
            <div className="flex flex-col gap-2">
              <label className="text-xs text-slate-400">Select Mock IP</label>
              <select 
                value={currentIp}
                onChange={e => {
                  setCurrentIp(e.target.value);
                  fetchAnalysis(e.target.value);
                }}
                className="w-full bg-slate-800 border border-slate-600 rounded p-2 text-sm focus:outline-none focus:border-blue-500"
              >
                {generatedIps.map(ip => <option key={ip} value={ip}>{ip} {ip.endsWith('.10') || ip.endsWith('.11') ? '(Malicious)' : ''}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* CENTER PANEL: Risk Meter & Metrics */}
      <div className="w-full md:w-2/4 bg-surface rounded-xl p-6 border border-slate-700 shadow-xl flex flex-col items-center justify-center relative">
        {loading && (
          <div className="absolute inset-0 bg-surface/80 flex items-center justify-center z-10 rounded-xl backdrop-blur-sm">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-2 self-start">IP Intelligence</h2>
        <div className="text-sm text-slate-400 self-start mb-8 flex items-center gap-2">
          Target: <span className="font-mono bg-slate-800 px-2 py-1 rounded text-slate-200">{currentIp}</span>
        </div>

        {analysis ? (
          <>
            <div className="relative w-64 h-64 mb-6 flex justify-center items-center">
              <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90 absolute top-0 left-0">
                <circle cx="50" cy="50" r="45" fill="none" stroke="#334155" strokeWidth="8" />
                <circle 
                  cx="50" cy="50" r="45" fill="none" 
                  stroke={analysis.risk_level === 'HIGH' ? '#ef4444' : analysis.risk_level === 'MEDIUM' ? '#f59e0b' : '#10b981'} 
                  strokeWidth="8" 
                  strokeDasharray={`${(analysis.risk_score / 100) * 283} 283`}
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="flex flex-col items-center justify-center relative z-10">
                <span className="text-5xl font-black">{analysis.risk_score}</span>
                <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold mt-1">Risk Score</span>
              </div>
            </div>

            <div className={`px-4 py-1 rounded-full text-sm font-bold tracking-widest mb-6 ${
              analysis.risk_level === 'HIGH' ? 'bg-red-500/20 text-red-400' : 
              analysis.risk_level === 'MEDIUM' ? 'bg-amber-500/20 text-amber-400' : 
              'bg-emerald-500/20 text-emerald-400'
            }`}>
              {analysis.risk_level} RISK
            </div>

            <div className="text-center text-slate-300 mb-8 max-w-sm text-sm">
              This IP shows <span className="font-bold">{analysis.risk_level === 'HIGH' ? 'highly suspicious' : analysis.risk_level === 'MEDIUM' ? 'abnormal' : 'normal'}</span> behavior based on recent patterns.
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-4 w-full">
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 flex flex-col items-center">
                <Users size={18} className="text-blue-400 mb-2" />
                <div className="text-2xl font-bold">{analysis.metrics.shared_ip_users}</div>
                <div className="text-xs text-slate-400 text-center">Shared Users</div>
              </div>
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 flex flex-col items-center">
                <Activity size={18} className="text-blue-400 mb-2" />
                <div className="text-2xl font-bold">{(analysis.metrics.inr_rate * 100).toFixed(0)}%</div>
                <div className="text-xs text-slate-400 text-center">INR Rate</div>
              </div>
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 flex flex-col items-center">
                <Server size={18} className="text-blue-400 mb-2" />
                <div className="text-2xl font-bold">{analysis.spoofing_score}</div>
                <div className="text-xs text-slate-400 text-center">Spoofing Score</div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500 flex-col gap-4">
            <ShieldAlert size={48} className="opacity-20" />
            <p>No data found for this IP.</p>
          </div>
        )}
      </div>

      {/* RIGHT PANEL: Live Decision & Logs */}
      <div className="w-full md:w-1/4 bg-surface rounded-xl p-5 border border-slate-700 shadow-xl flex flex-col">
        <h2 className="text-lg font-bold mb-4">Live Decision</h2>
        
        {analysis ? (
          <div className="space-y-4 mb-8">
            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700">
              <span className="text-sm font-medium text-slate-300">Hosting IP Check</span>
              {analysis.metrics.is_hosting_ip ? 
                <span className="text-red-400 text-xs font-bold bg-red-400/10 px-2 py-1 rounded">FLAGGED</span> : 
                <span className="text-emerald-400 text-xs font-bold bg-emerald-400/10 px-2 py-1 rounded">CLEAN</span>
              }
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700">
              <span className="text-sm font-medium text-slate-300">Location Consistency</span>
              {analysis.metrics.geo_variance > 1 ? 
                <span className="text-amber-400 text-xs font-bold bg-amber-400/10 px-2 py-1 rounded">VARIANCE</span> : 
                <span className="text-emerald-400 text-xs font-bold bg-emerald-400/10 px-2 py-1 rounded">STABLE</span>
              }
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700">
              <span className="text-sm font-medium text-slate-300">ML Cluster Group</span>
              <span className="text-blue-400 text-xs font-bold bg-blue-400/10 px-2 py-1 rounded">
                {analysis.cluster_group === 2 ? 'HIGH RISK' : analysis.cluster_group === 1 ? 'SUSPICIOUS' : 'NORMAL'}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-sm text-slate-500 italic mb-8">Awaiting analysis data...</div>
        )}

        <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Recent Events</h3>
        <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
          {analysis?.recent_events?.length > 0 ? (
            analysis.recent_events.map((log: any, i: number) => (
              <div key={i} className="text-xs p-3 bg-slate-900 rounded border border-slate-800 flex flex-col gap-1">
                <div className="flex justify-between text-slate-400">
                  <span className="font-mono">{log.user_id}</span>
                  <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-slate-300">{log.event_type}</span>
                  <span className={`font-bold ${log.status === 'SUCCESS' ? 'text-emerald-400' : log.status === 'INR' ? 'text-red-400' : 'text-amber-400'}`}>
                    {log.status}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-xs text-slate-600 italic">No events logged recently.</div>
          )}
        </div>
      </div>

    </div>
  );
}

export default App;
