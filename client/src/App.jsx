import { useState } from 'react';
import './App.css';

const samples = [
  { name: 'Breaking news', text: 'Reports are circulating that all flights have been cancelled nationwide. No official statement has been released yet.' },
  { name: 'Public announcement', text: 'The city council announced that the public library will reopen on Monday following scheduled maintenance.' },
  { name: 'Viral claim', text: 'Someone told me that drinking hot water every hour can prevent every viral infection. Share this with everyone!' },
];

function Mark({ small = false }) {
  return <span className={`brand-mark ${small ? 'small' : ''}`} aria-hidden="true"><i /><i /><i /></span>;
}

export default function App() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [count, setCount] = useState(0);
  const [tweetUrl, setTweetUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [source, setSource] = useState(null);

  async function fetchTweet(url = tweetUrl) {
    if (fetching || loading || !url.trim()) return;
    setFetching(true); setFetchError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/api/tweet`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }), signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to fetch tweet.');
      updateText(data.text); setSource(data);
    } catch (err) {
      setFetchError(err.message === 'Failed to fetch' ? 'Cannot reach the Node server. Start it on port 5001.' : err.message);
    } finally { setFetching(false); }
  }


  function updateText(value) { setText(value); setResult(null); setError(''); setSource(null); }
  async function handleAnalyze(e) {
    e.preventDefault();
    if (!text.trim() || loading || fetching) return;
    setLoading(true); setResult(null); setError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/api/analyze`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }), signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Analysis failed. Please try again.');
      if (!Number.isFinite(data.rumor_probability) || data.rumor_probability < 0 || data.rumor_probability > 1) throw new Error('The model returned an invalid result. Please try again.');
      setResult(data); setCount(n => n + 1);
    } catch (err) {
      setError(err.name === 'TimeoutError' ? 'The analysis timed out. Please try again.' : err.message === 'Failed to fetch' ? 'Cannot reach the analysis service. Make sure the Node server (5001) and Python service (8000) are running.' : err.message);
    } finally { setLoading(false); }
  }
  const probability = result ? Math.round(result.rumor_probability * 100) : 0;
  const isRumor = result && result.rumor_probability >= 0.5;

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <main className="poc-main">
        <section className="workspace" id="analyzer" aria-label="Rumor analyzer">
          <form className="input-panel" onSubmit={handleAnalyze}>
            <div className="panel-heading"><div><span className="step">01</span><h2>Tweet input</h2></div><span className="tiny-label">Bi-LSTM · POC</span></div>
            <div className="tweet-import">
              <label htmlFor="tweet-url">Import from X / Twitter</label>
              <div className="tweet-url-row"><input id="tweet-url" type="url" value={tweetUrl} disabled={loading || fetching} onChange={e => { setTweetUrl(e.target.value); setFetchError(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); fetchTweet(); } }} placeholder="https://x.com/user/status/…" /><button type="button" onClick={() => fetchTweet()} disabled={loading || fetching || !tweetUrl.trim()}>{fetching ? 'Fetching…' : 'Fetch tweet'}</button></div>
              <div className="samples live-samples"><button type="button" disabled={loading || fetching} onClick={() => { const url = 'https://x.com/jack/status/20'; setTweetUrl(url); fetchTweet(url); }}>Load public sample tweet ↗</button></div>
              <p>No X account needed. Fetches a historical public tweet live; use the offline samples below for longer claims.</p>
              {fetchError && <p className="fetch-error" role="alert">{fetchError}</p>}
              {source && <a href={source.url} target="_blank" rel="noreferrer">Loaded {source.author ? `@${source.author}` : 'tweet'} · View original ↗</a>}
            </div>
            <label htmlFor="claim">Enter a tweet</label>
            <p className="field-hint">Select a sample tweet or enter your own text.</p>
            <div className="textarea-wrap"><textarea id="claim" value={text} disabled={loading || fetching} maxLength={5000} onChange={e => updateText(e.target.value)} placeholder="Type or paste a tweet here…" /><div className="input-meta"><span>↳ Plain text works best</span><span>{text.length.toLocaleString()} / 5,000</span></div></div>
            <div className="sample-label">OFFLINE SAMPLE TWEETS</div>
            <div className="samples">{samples.map(sample => <button key={sample.name} type="button" disabled={loading || fetching} onClick={() => updateText(sample.text)}>{sample.name}<span>↗</span></button>)}</div>
            <button className="analyze-button" disabled={loading || fetching || !text.trim()} type="submit">{loading ? <><span className="spinner" /> Running prediction…</> : <><span>Predict</span><span>↗</span></>}</button>
            <div className="input-foot"><span>Model: Bidirectional LSTM</span><button type="button" disabled={loading || fetching || !text} onClick={() => updateText('')}>Clear</button></div>
          </form>

          <div className={`result-panel ${isRumor ? 'is-rumor' : ''}`} aria-live="polite" aria-busy={loading}>
            <div className="panel-heading"><div><span className="step">02</span><h2>Prediction</h2></div><span className="status-pill">{loading ? 'PROCESSING' : result ? 'COMPLETE' : error ? 'TRY AGAIN' : 'AWAITING INPUT'}</span></div>
            {error ? <div className="empty-state error-state"><span className="error-icon">!</span><h3>Prediction failed</h3><p role="alert">{error}</p><button className="retry-button" onClick={handleAnalyze}>Try again ↗</button></div> : result ? <div className="result-content" key={count}>
              <div className="result-overline">MODEL PREDICTION</div><h3>{isRumor ? 'Potential rumor' : 'Likely non-rumor'}<span>{isRumor ? '↗' : '✓'}</span></h3>
              <p className="result-description">{isRumor ? 'The model found patterns associated with rumor-like text.' : 'The model found patterns associated with non-rumor text.'}</p>
              <div className="probability"><span>Rumor probability</span><strong>{probability}<small>%</small></strong></div>
              <div className="meter" role="meter" aria-label="Rumor probability" aria-valuemin={0} aria-valuemax={100} aria-valuenow={probability}><div style={{ width: `${probability}%` }} /></div><div className="meter-labels"><span>Lower likelihood</span><span>Higher likelihood</span></div>
              <div className="processed"><span>PREPROCESSED TEXT</span><p>{result.cleaned_text || text}</p></div>
              <p className="result-note">A prediction, not a fact-check. Verify the claim with reliable sources before sharing.</p>
            </div> : <div className={`empty-state ${loading ? 'is-loading' : ''}`}>
              <div className="orbital"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" /><div className="orb-core"><Mark small /></div><span className="orbit-dot" /></div>
              <h3>{loading ? 'Analyzing tweet…' : 'Ready for prediction'}</h3><p>{loading ? 'Running the tweet through the Bi-LSTM model.' : 'Select a sample or enter a tweet, then click Predict.'}</p>
              <div className="waiting-bars"><i /><i /><i /><i /><i /></div>
            </div>}
            <div className="result-footer"><span className="mini-dot" /> {count ? `${count} ${count === 1 ? 'tweet' : 'tweets'} analyzed this session` : 'No predictions yet'}<span>✦</span></div>
          </div>
        </section>

      </main>
    </div>
  );
}
