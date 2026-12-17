import express from "express";
import cors from "cors";

const app = express();
app.use(cors({
  origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
  methods: ["POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
}));
app.use(express.json());

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

app.post("/api/tweet", async (req, res) => {
  let id;
  try {
    const url = new URL(req.body?.url);
    if (url.protocol !== "https:" || !["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"].includes(url.hostname)) throw new Error();
    id = url.pathname.match(/^\/(?:[\w]+|i\/web)\/status\/(\d{1,25})\/?$/)?.[1];
    if (!id) throw new Error();
  } catch {
    return res.status(400).json({ error: "Enter a valid https://x.com/username/status/123 tweet link." });
  }
  try {
    const response = await fetch(`https://api.fxtwitter.com/status/${id}`, {
      headers: { "User-Agent": "RumorDetectorPOC/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return res.status(502).json({ error: "The tweet provider could not retrieve this post. It may be private, deleted, or temporarily unavailable." });
    const data = await response.json();
    if (data.code !== 200 || typeof data.tweet?.text !== "string" || !data.tweet.text.trim()) {
      return res.status(502).json({ error: "No public tweet text was available for this link." });
    }
    if (data.tweet.text.length > 5000) return res.status(422).json({ error: "This post exceeds the demo’s 5,000-character limit. Paste a shorter excerpt manually." });
    return res.json({ text: data.tweet.text, author: data.tweet.author?.screen_name || "", url: `https://x.com/i/web/status/${id}` });
  } catch {
    return res.status(502).json({ error: "Could not reach the tweet provider. Try again or use a sample tweet." });
  }
});

app.post(["/api/analyze", "/api/predict"], async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Please provide tweet text." });
  }

  try {
    const mlRes = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.trim() }),
      signal: AbortSignal.timeout(10000),
    });

    const data = await mlRes.json();
    if (!mlRes.ok) {
      return res.status(mlRes.status).json(data);
    }

    return res.json(data);
  } catch (err) {
    console.error("ML service error:", err.message);
    return res.status(502).json({ error: "Failed to reach Python inference service." });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Node server listening on http://localhost:${PORT}`);
});
