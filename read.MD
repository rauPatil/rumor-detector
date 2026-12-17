# Rumor Detector

Rumor Detector is a proof-of-concept web application that classifies tweet text as **Rumor** or **Non-Rumor** using a saved Bidirectional LSTM (Bi-LSTM) model. Users can paste text, select an offline sample, or import a public X/Twitter post by URL. The interface displays the model's rumor probability and the preprocessed text.

The output is a model prediction, not a verified fact-check. This repository includes inference code and model artifacts; it does not include training code, the training dataset, or evaluation metrics.

## Architecture

```text
React / Vite client (5173)
          |
          v
Node.js / Express API (5001)
          |                         |
          v                         v
FastAPI / TensorFlow (8000)     FxTwitter API
          |                    (public tweet import)
          v
Saved Bi-LSTM model + tokenizer
```

| Component | Purpose |
| --- | --- |
| `client/` | React interface, sample inputs, tweet import, and prediction display |
| `server/` | Express API that validates requests, retrieves tweets, and forwards text to Python |
| `ml-service/` | FastAPI inference service using TensorFlow/Keras and NumPy |

### Main files

```text
rumor_detector/
├── client/
│   ├── src/App.jsx                 # UI and API requests
│   ├── src/App.css                 # Application styles
│   ├── package.json               # Frontend dependencies and scripts
│   └── vite.config.js             # Vite configuration
├── server/
│   ├── server.js                  # Express routes
│   └── package.json               # Backend dependencies and scripts
├── ml-service/
│   ├── app.py                     # Text preprocessing and prediction
│   ├── requirements.txt           # Python dependencies
│   ├── bilstm_pheme_model.keras   # Saved model
│   └── tokenizer.json             # Tokenizer used during inference
└── read.MD
```

## Prerequisites

- Node.js and npm. The installed Vite package declares Node.js `^20.19.0 || >=22.12.0`.
- Python 3 with `pip` and `venv`, using a version supported by TensorFlow on your operating system.
- The model and `tokenizer.json` files in `ml-service/`. Both are required at service startup.
- Internet access to install dependencies and import public tweets. Pasted text and offline samples use local inference once dependencies are installed.

No database or X API key is configured in this project.

## Initial setup

The commands below use macOS/Linux shell syntax. Start from the repository root.

### 1. Install Python dependencies

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r ml-service/requirements.txt
```

On Windows PowerShell, use `python` instead of `python3` and activate the environment with `.venv\Scripts\Activate.ps1`.

### 2. Install Node.js dependencies

```bash
cd server
npm ci
cd ../client
npm ci
cd ..
```

The server and client have separate package files and lockfiles, so install dependencies in both directories.

## Run locally

Use three terminals. Start each terminal from the repository root and keep all three processes running.

### Terminal 1: Python inference service

```bash
source .venv/bin/activate
python -m uvicorn app:app --app-dir ml-service --host 127.0.0.1 --port 8000
```

Wait for startup to finish while TensorFlow loads the model. Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### Terminal 2: Node.js API

```bash
cd server
npm run dev
```

The API listens on `http://localhost:5001`. Use `npm start` to run without nodemon's automatic restarts.

### Terminal 3: React client

```bash
cd client
npm run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173`. The explicit port matches the backend's allowed browser origins.

### Use the application

1. Paste tweet text, choose an offline sample, or enter a public X/Twitter status URL and click **Fetch tweet**.
2. Click **Predict**.
3. Review the predicted category, rumor probability, and preprocessed text.

The text field accepts up to 5,000 characters. Imported posts longer than 5,000 characters are rejected. Private, deleted, or unavailable posts cannot be imported; you can still enter text manually.

## Configuration

Defaults work for local development without environment files.

| Variable | Used by | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | React client | `http://localhost:5001` | Base URL of the Express API |
| `PORT` | Express server | `5001` | Express listening port |
| `ML_SERVICE_URL` | Express server | `http://127.0.0.1:8000` | Base URL of the Python service |

For a different API URL, create `client/.env.local`:

```dotenv
VITE_API_URL=http://localhost:5002
```

Restart Vite after changing this file. For a production frontend build, set this value before building.

Pass backend variables through the shell, for example from `server/`:

```bash
PORT=5002 ML_SERVICE_URL=http://127.0.0.1:8000 npm start
```

The Node server does not automatically load a `.env` file. Its CORS configuration allows only `http://localhost:5173` and `http://127.0.0.1:5173`. If you use another frontend origin, update the allowed origins in `server/server.js`.

## API reference

| Method | Endpoint | JSON request | Purpose |
| --- | --- | --- | --- |
| POST | `http://localhost:5001/api/analyze` | `{"text":"Tweet text"}` | Analyze text through the Node API |
| POST | `http://localhost:5001/api/predict` | `{"text":"Tweet text"}` | Alias for `/api/analyze` |
| POST | `http://localhost:5001/api/tweet` | `{"url":"https://x.com/jack/status/20"}` | Retrieve public tweet text through FxTwitter |
| POST | `http://127.0.0.1:8000/predict` | `{"text":"Tweet text"}` | Call Python inference directly |

### Check prediction requests

With both backend services running:

```bash
curl -X POST http://localhost:5001/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"text":"The city council announced that the library will reopen on Monday."}'
```

The response contains:

- `label`: `Rumor` or `Non-Rumor`.
- `is_rumor`: `1` for rumor, otherwise `0`.
- `rumor_probability`: model output rounded to four decimal places.
- `cleaned_text`: the text after preprocessing.

Actual predictions depend on the saved model. The Node API rejects missing or blank text with HTTP 400 and returns HTTP 502 if it cannot reach the inference service. Tweet import returns the fields `text`, `author`, and `url` on success.

## How prediction works

1. Lowercase the text.
2. Remove URLs, mentions, the standalone `rt` token, and hashtag markers.
3. Remove characters outside the allowed letters, digits, apostrophes, whitespace, and `!`/`?`; normalize whitespace.
4. Convert text into token IDs using `tokenizer.json`.
5. Pad or truncate the sequence to 50 tokens from the beginning. Longer sequences retain the last 50 tokens.
6. Run the saved model and classify scores greater than or equal to `0.5` as **Rumor**.

The interface presents these categories as **Potential rumor** and **Likely non-rumor**. The service analyzes text only; it does not verify sources, inspect attached media, or retrieve supporting evidence.

## Frontend build and checks

Run from `client/`:

```bash
npm run lint
npm run build
```

The build is written to `client/dist/`. To preview it using the currently allowed browser origin, stop the Vite development server and run:

```bash
npm run preview -- --port 5173 --strictPort
```

The Node and Python services must remain running. Building the frontend does not package or start either backend service. The server's `npm test` script is a placeholder that exits with an error; no automated test suite is configured in the project.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Cannot reach the analysis service | Confirm Express is running on port 5001 and Python on port 8000; check both terminal logs. |
| Python fails during startup | Confirm the virtual environment is active, dependencies installed, and both model artifacts are present in `ml-service/`. |
| TensorFlow cannot be installed | Use a Python version and platform supported by the TensorFlow package being installed, then recreate the virtual environment. |
| Model fails to load | Check TensorFlow/Keras compatibility with the saved artifact. Python dependencies use minimum versions rather than a fully pinned environment. |
| Browser reports a CORS error | Use the frontend on port 5173 or update Express's allowed origins. |
| Port 5173 is already in use | Stop the existing process or deliberately configure a different frontend port and matching CORS origin. |
| Tweet import fails | Confirm the URL is an HTTPS X/Twitter status link and the post is public. FxTwitter availability also affects imports. Try pasted text or an offline sample. |
| Prediction times out | Wait for model startup to complete and inspect Python logs. Express applies a 10-second timeout to inference requests. |
