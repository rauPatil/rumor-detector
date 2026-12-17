import re
from pathlib import Path
import tensorflow as tf
from fastapi import FastAPI
from pydantic import BaseModel
from tensorflow.keras.preprocessing.text import tokenizer_from_json
from tensorflow.keras.preprocessing.sequence import pad_sequences

app = FastAPI()

BASE_DIR = Path(__file__).resolve().parent
model = tf.keras.models.load_model(BASE_DIR / "bilstm_pheme_model.keras")
with (BASE_DIR / "tokenizer.json").open("r", encoding="utf-8") as f:
    tokenizer = tokenizer_from_json(f.read())

MAX_LEN = 50

def clean_tweet(text: str) -> str:
    text = text.lower()
    text = re.sub(r"http\S+|www\.\S+", " ", text)
    text = re.sub(r"@\w+", " ", text)
    text = re.sub(r"\brt\b", " ", text)
    text = re.sub(r"#", "", text)
    text = re.sub(r"[^a-z0-9'\s!?]", " ", text)
    return re.sub(r"\s+", " ", text).strip()

class TweetRequest(BaseModel):
    text: str

@app.post("/predict")
def predict(req: TweetRequest):
    cleaned = clean_tweet(req.text)
    seq = tokenizer.texts_to_sequences([cleaned])
    padded = pad_sequences(seq, maxlen=MAX_LEN, padding="pre", truncating="pre")
    prob = float(model.predict(padded, verbose=0)[0][0])
    is_rumor = prob >= 0.5
    return {
        "label": "Rumor" if is_rumor else "Non-Rumor",
        "is_rumor": int(is_rumor),
        "rumor_probability": round(prob, 4),
        "cleaned_text": cleaned,
    }
