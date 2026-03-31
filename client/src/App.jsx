import React, { useState } from 'react';
import axios from 'axios';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Label } from 'recharts';

function App() {
  const [num, setNum] = useState("");
  const [den, setDen] = useState(""); // Your example from the screenshot
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleRun = async () => {
    setLoading(true);
    try {
      const payload = {
        num: num.split(',').map(Number),
        den: den.split(',').map(Number)
      };
      const res = await axios.post('http://localhost:5000/api/analyze', payload);
      console.log("Backend Response:", res.data); // Debugging: check your console!
      setData(res.data);
    } catch (err) {
      alert("Error connecting to backend. Is it running on port 5000?");
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '30px', maxWidth: '900px', margin: '0 auto', backgroundColor: '#1a1a1a', color: 'white', minHeight: '100vh' }}>
      <h1>Control System Analyzer</h1>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <input style={{ padding: '8px' }} placeholder="Num: 1" value={num} onChange={e => setNum(e.target.value)} />
        <input style={{ padding: '8px' }} placeholder="Den: 1, 3, 3, 4" value={den} onChange={e => setDen(e.target.value)} />
        <button onClick={handleRun} style={{ padding: '8px 20px', cursor: 'pointer' }}>
          {loading ? 'Processing...' : 'Analyze'}
        </button>
      </div>

      {data && (
        <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px' }}>
          <div style={{
            padding: '15px',
            marginBottom: '20px',
            borderRadius: '4px',
            backgroundColor: data.stability.isStable ? '#064e3b' : '#7f1d1d',
            textAlign: 'center',
            fontSize: '1.2rem',
            fontWeight: 'bold'
          }}>
            Status: {data.stability.isStable ? "STABLE" : "UNSTABLE"}
          </div>

          <h3>Root Locus Plot (s-Plane)</h3>
          <div style={{ marginBottom: '10px', color: '#aaa', fontSize: '0.9rem' }}>
            Points plotted: {data.locus ? data.locus.length : 0}
          </div>

          {data.locus && data.locus.length > 0 ? (
            <div style={{ width: '100%', height: '400px', backgroundColor: '#262626', borderRadius: '4px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#444" />
                  <XAxis
                    type="number"
                    dataKey="re"
                    name="Real"
                    stroke="#ccc"
                    domain={['auto', 'auto']}
                  >
                    <Label value="Real Axis (s)" offset={-10} position="insideBottom" fill="#ccc" />
                  </XAxis>
                  <YAxis
                    type="number"
                    dataKey="im"
                    name="Imaginary"
                    stroke="#ccc"
                    domain={['auto', 'auto']}
                  >
                    <Label value="Imaginary (jw)" angle={-90} position="insideLeft" fill="#ccc" />
                  </YAxis>
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{ backgroundColor: '#333', border: 'none', color: '#fff' }}
                  />
                  {/* Stability Boundary */}
                  <ReferenceLine x={0} stroke="#ef4444" strokeWidth={2} />
                  <ReferenceLine y={0} stroke="#666" />
                  <Scatter name="Roots" data={data.locus} fill="#818cf8" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: '20px', backgroundColor: '#333', borderRadius: '4px', color: '#ff6b6b' }}>
              No data points to plot. Check console for errors or verify backend is running on port 5000.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
