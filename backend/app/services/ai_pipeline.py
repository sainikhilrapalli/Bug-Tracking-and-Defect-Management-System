import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.model_selection import train_test_split
from sqlalchemy.orm import Session

from app.models.models import Bug, User

# Optional PyTorch Deep Learning support (Bi-LSTM + Attention, CNN, LSTM, GRU)
try:
    import torch
    import torch.nn as nn
    TORCH_AVAILABLE = True
except ImportError:
    torch = None
    nn = None
    TORCH_AVAILABLE = False

CATEGORIES = [
    "Authentication & Security",
    "UI/UX",
    "Database",
    "API & Backend",
    "Performance",
    "Integration",
    "Functional",
]

SEVERITIES = ["Critical", "High", "Medium", "Low"]

CATEGORY_KEYWORDS: Dict[str, List[str]] = {
    "Authentication & Security": [
        "login", "auth", "jwt", "token", "password", "session", "oauth", "csrf",
        "xss", "sql injection", "unauthorized", "forbidden", "401", "403", "rbac", "hash",
    ],
    "UI/UX": [
        "button", "layout", "css", "responsive", "mobile", "modal", "sidebar",
        "overlap", "alignment", "dark mode", "theme", "tooltip", "dropdown", "render", "ui",
    ],
    "Database": [
        "postgres", "postgresql", "sql", "query", "migration", "foreign key",
        "deadlock", "constraint", "timeout", "sqlalchemy", "connection pool", "index", "schema",
    ],
    "API & Backend": [
        "endpoint", "api", "500", "502", "rest", "json", "payload", "fastapi",
        "traceback", "exception", "serialization", "validation", "cors", "webhook",
    ],
    "Performance": [
        "slow", "latency", "memory", "cpu", "leak", "freeze", "hang", "lag",
        "timeout", "throughput", "pagination", "cache", "bottleneck",
    ],
    "Integration": [
        "upload", "s3", "email", "smtp", "git", "webhook", "third party", "export",
        "csv", "pdf", "notification", "storage",
    ],
    "Functional": [
        "submit", "calculate", "filter", "search", "sort", "report", "status",
        "workflow", "duplicate", "assign", "incorrect", "wrong", "missing",
    ],
}

SEVERITY_SIGNALS: Dict[str, List[str]] = {
    "Critical": [
        "crash", "data loss", "security", "breach", "sql injection", "corruption",
        "down", "unusable", "500", "fatal", "panic", "production", "cannot login", "leak",
    ],
    "High": [
        "error", "exception", "fail", "broken", "blocked", "timeout", "deadlock",
        "403", "401", "traceback", "unable", "incorrect calculation",
    ],
    "Medium": [
        "slow", "delay", "filter", "pagination", "warning", "mismatch", "refresh",
        "validation", "missing label",
    ],
    "Low": [
        "typo", "alignment", "padding", "color", "tooltip", "cosmetic", "minor", "spacing",
    ],
}

SEVERITY_TO_PRIORITY = {
    "Critical": "Urgent",
    "High": "High",
    "Medium": "Medium",
    "Low": "Low",
}


if TORCH_AVAILABLE:
    class BiLSTMAttentionClassifier(nn.Module):
        """Bidirectional LSTM with Bahdanau/Additive Attention for bug text classification."""

        def __init__(self, vocab_size: int, embed_dim: int, hidden_dim: int, num_classes: int):
            super().__init__()
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
            self.bilstm = nn.LSTM(
                embed_dim, hidden_dim, batch_first=True, bidirectional=True, num_layers=1
            )
            self.attn_proj = nn.Linear(hidden_dim * 2, hidden_dim)
            self.attn_score = nn.Linear(hidden_dim, 1, bias=False)
            self.dropout = nn.Dropout(0.3)
            self.fc = nn.Linear(hidden_dim * 2, num_classes)

        def forward(self, x):
            embedded = self.embedding(x)
            lstm_out, _ = self.bilstm(embedded)
            energy = torch.tanh(self.attn_proj(lstm_out))
            weights = torch.softmax(self.attn_score(energy), dim=1)
            context = torch.sum(weights * lstm_out, dim=1)
            return self.fc(self.dropout(context))

    class TextCNNClassifier(nn.Module):
        """1D CNN benchmark architecture for bug report classification."""

        def __init__(self, vocab_size: int, embed_dim: int, num_classes: int):
            super().__init__()
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
            self.conv = nn.Conv1d(embed_dim, 64, kernel_size=3, padding=1)
            self.fc = nn.Linear(64, num_classes)

        def forward(self, x):
            emb = self.embedding(x).permute(0, 2, 1)
            feat = torch.relu(self.conv(emb))
            pooled = torch.max(feat, dim=2).values
            return self.fc(pooled)

    class LSTMClassifier(nn.Module):
        """Standard unidirectional LSTM benchmark classifier."""

        def __init__(self, vocab_size: int, embed_dim: int, hidden_dim: int, num_classes: int):
            super().__init__()
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
            self.lstm = nn.LSTM(embed_dim, hidden_dim, batch_first=True)
            self.fc = nn.Linear(hidden_dim, num_classes)

        def forward(self, x):
            emb = self.embedding(x)
            _, (hidden, _) = self.lstm(emb)
            return self.fc(hidden[-1])

    class GRUClassifier(nn.Module):
        """Standard GRU benchmark classifier."""

        def __init__(self, vocab_size: int, embed_dim: int, hidden_dim: int, num_classes: int):
            super().__init__()
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)
            self.gru = nn.GRU(embed_dim, hidden_dim, batch_first=True)
            self.fc = nn.Linear(hidden_dim, num_classes)

        def forward(self, x):
            emb = self.embedding(x)
            _, hidden = self.gru(emb)
            return self.fc(hidden[-1])


def preprocess_text(text: str) -> str:
    """Clean, normalize, and remove common English stopwords from bug text."""
    lowered = text.lower()
    cleaned = re.sub(r"[^a-z0-9_./:\-\s]", " ", lowered)
    tokens = [
        tok for tok in cleaned.split()
        if len(tok) > 1 and tok not in ENGLISH_STOP_WORDS
    ]
    return " ".join(tokens)


def extract_keywords(text: str, corpus: Optional[List[str]] = None, top_k: int = 8) -> List[str]:
    """Extract salient NLP keywords using TF-IDF (or term frequency when corpus is small)."""
    processed = preprocess_text(text)
    if not processed:
        return []
    docs = [preprocess_text(d) for d in (corpus or []) if preprocess_text(d)]
    docs.append(processed)
    if len(docs) >= 2:
        vec = TfidfVectorizer(ngram_range=(1, 2), max_features=300)
        matrix = vec.fit_transform(docs)
        scores = matrix[-1].toarray().flatten()
        terms = vec.get_feature_names_out()
        ranked = sorted(
            [(terms[i], float(scores[i])) for i in range(len(terms)) if scores[i] > 0],
            key=lambda x: x[1],
            reverse=True,
        )
        return [term for term, _ in ranked[:top_k]]
    counts = Counter(processed.split())
    return [term for term, _ in counts.most_common(top_k)]


def detect_duplicates(
    query_text: str,
    db: Session,
    exclude_bug_id: Optional[int] = None,
    top_k: int = 5,
    min_score: float = 0.08,
) -> List[Dict[str, Any]]:
    """Compare bug text against existing PostgreSQL bugs using TF-IDF & cosine similarity."""
    query = db.query(Bug)
    if exclude_bug_id is not None:
        query = query.filter(Bug.id != exclude_bug_id)
    existing_bugs = query.order_by(Bug.id.desc()).all()
    if not existing_bugs:
        return []

    query_clean = preprocess_text(query_text)
    if not query_clean:
        return []

    corpus = [
        preprocess_text(f"{b.title} {b.description} {b.error_log} {b.steps_to_reproduce}")
        for b in existing_bugs
    ]
    non_empty_pairs = [(b, doc) for b, doc in zip(existing_bugs, corpus) if doc]
    if not non_empty_pairs:
        return []

    docs = [doc for _, doc in non_empty_pairs] + [query_clean]
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
    tfidf_matrix = vectorizer.fit_transform(docs)
    sims = cosine_similarity(tfidf_matrix[-1], tfidf_matrix[:-1]).flatten()

    matches: List[Dict[str, Any]] = []
    for idx, score in enumerate(sims):
        score_f = float(score)
        if score_f >= min_score:
            bug = non_empty_pairs[idx][0]
            matches.append(
                {
                    "bug_id": bug.id,
                    "bug_code": bug.bug_code,
                    "title": bug.title,
                    "status": bug.status,
                    "severity": bug.severity,
                    "similarity_score": round(score_f, 4),
                    "similarity_percent": round(score_f * 100, 1),
                }
            )
    matches.sort(key=lambda item: item["similarity_score"], reverse=True)
    return matches[:top_k]


def _baseline_score_classification(text: str) -> Tuple[str, float, str, float]:
    """Deterministic NLP keyword-signal baseline when insufficient labeled data is available."""
    lowered = text.lower()

    cat_scores: Dict[str, int] = {}
    for cat, terms in CATEGORY_KEYWORDS.items():
        cat_scores[cat] = sum(1 for t in terms if t in lowered)
    best_cat = max(cat_scores, key=lambda k: cat_scores[k])
    cat_hits = cat_scores[best_cat]
    if cat_hits == 0:
        best_cat = "Functional"
        cat_conf = 0.42
    else:
        total_hits = max(1, sum(cat_scores.values()))
        cat_conf = min(0.86, 0.48 + 0.38 * (cat_hits / total_hits) + 0.04 * min(cat_hits, 4))

    sev_scores: Dict[str, int] = {}
    for sev, terms in SEVERITY_SIGNALS.items():
        sev_scores[sev] = sum(1 for t in terms if t in lowered)
    best_sev = max(sev_scores, key=lambda k: sev_scores[k])
    sev_hits = sev_scores[best_sev]
    if sev_hits == 0:
        best_sev = "Medium"
        sev_conf = 0.45
    else:
        total_sev = max(1, sum(sev_scores.values()))
        sev_conf = min(0.85, 0.50 + 0.35 * (sev_hits / total_sev) + 0.04 * min(sev_hits, 4))

    return best_cat, round(cat_conf, 4), best_sev, round(sev_conf, 4)


def _ml_predict_from_db(
    text: str, db: Session
) -> Optional[Tuple[str, float, str, float, str]]:
    """Train on-demand TF-IDF + LogisticRegression on historical DB bugs when >=12 labeled records exist."""
    bugs = db.query(Bug).all()
    if len(bugs) < 12:
        return None

    texts = [preprocess_text(f"{b.title} {b.description} {b.error_log}") for b in bugs]
    cats = [b.category for b in bugs]
    sevs = [b.severity for b in bugs]
    if len(set(cats)) < 2 or len(set(sevs)) < 2:
        return None

    query_proc = preprocess_text(text)
    if not query_proc:
        return None

    vec = TfidfVectorizer(ngram_range=(1, 2), max_features=1200)
    X = vec.fit_transform(texts)
    q = vec.transform([query_proc])

    cat_clf = LogisticRegression(max_iter=500, class_weight="balanced")
    cat_clf.fit(X, cats)
    cat_probs = cat_clf.predict_proba(q)[0]
    cat_idx = int(np.argmax(cat_probs))
    pred_cat = str(cat_clf.classes_[cat_idx])
    cat_conf = float(cat_probs[cat_idx])

    sev_clf = LogisticRegression(max_iter=500, class_weight="balanced")
    sev_clf.fit(X, sevs)
    sev_probs = sev_clf.predict_proba(q)[0]
    sev_idx = int(np.argmax(sev_probs))
    pred_sev = str(sev_clf.classes_[sev_idx])
    sev_conf = float(sev_probs[sev_idx])

    return (
        pred_cat,
        round(cat_conf, 4),
        pred_sev,
        round(sev_conf, 4),
        f"tfidf-logreg-db-n{len(bugs)}",
    )


def recommend_developers(
    text: str,
    predicted_category: str,
    db: Session,
    top_k: int = 3,
) -> List[Dict[str, Any]]:
    """Score active developers by expertise overlap, historical fixes in category, and workload."""
    developers = (
        db.query(User)
        .filter(User.role == "Developer", User.is_active.is_(True))
        .all()
    )
    if not developers:
        return []

    processed_tokens = set(preprocess_text(text).split())
    cat_tokens = set(preprocess_text(predicted_category).split())
    all_bugs = db.query(Bug).all()

    recommendations: List[Dict[str, Any]] = []
    for dev in developers:
        exp_tokens = set(preprocess_text(dev.expertise or "").split())
        keyword_overlap = len(processed_tokens & exp_tokens) + (2 * len(cat_tokens & exp_tokens))

        dev_bugs = [b for b in all_bugs if b.assigned_developer_id == dev.id]
        active_workload = sum(
            1 for b in dev_bugs if b.status not in ("Closed", "Verified", "Rejected", "Duplicate")
        )
        resolved_all = [b for b in dev_bugs if b.status in ("Fixed", "Verified", "Closed")]
        resolved_same_cat = sum(1 for b in resolved_all if b.category == predicted_category)

        expertise_score = min(1.0, keyword_overlap / 5.0) if keyword_overlap > 0 else 0.15
        history_score = min(1.0, resolved_same_cat / 3.0)
        workload_penalty = 1.0 / (1.0 + 0.35 * active_workload)

        raw_score = (0.50 * expertise_score) + (0.30 * history_score) + (0.20 * workload_penalty)
        match_score = round(min(0.99, max(0.1, raw_score)), 4)

        reasons = []
        if keyword_overlap > 0:
            matched_terms = sorted((processed_tokens | cat_tokens) & exp_tokens)[:4]
            reasons.append(f"Expertise match ({', '.join(matched_terms)})")
        if resolved_same_cat > 0:
            reasons.append(f"{resolved_same_cat} resolved in {predicted_category}")
        reasons.append(f"{active_workload} active bugs")

        recommendations.append(
            {
                "developer_id": dev.id,
                "name": dev.name,
                "email": dev.email,
                "expertise": dev.expertise,
                "match_score": match_score,
                "active_workload": active_workload,
                "resolved_count": len(resolved_all),
                "reason": " | ".join(reasons),
            }
        )

    recommendations.sort(key=lambda d: (d["match_score"], -d["active_workload"]), reverse=True)
    return recommendations[:top_k]


def analyze_bug(
    title: str,
    description: str,
    error_log: str,
    steps_to_reproduce: str,
    db: Session,
    exclude_bug_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Run full NLP preprocessing, duplicate detection, classification, severity, and developer ranking."""
    combined_raw = f"{title} {description} {error_log} {steps_to_reproduce}".strip()
    preprocessed = preprocess_text(combined_raw)

    db_texts = [f"{b.title} {b.description}" for b in db.query(Bug).limit(100).all()]
    keywords = extract_keywords(combined_raw, corpus=db_texts, top_k=8)
    similar_bugs = detect_duplicates(combined_raw, db, exclude_bug_id=exclude_bug_id, top_k=5)

    ml_result = _ml_predict_from_db(combined_raw, db)
    if ml_result is not None:
        pred_cat, cat_conf, pred_sev, sev_conf, version = ml_result
        model_mode = "tfidf_ml_baseline"
        is_demo_or_baseline = True
        mode_notice = (
            f"Using Scikit-learn TF-IDF + LogisticRegression trained on current database bugs ({version}). "
            "No external deep-learning checkpoint is loaded; predictions are baseline ML outputs and remain separate from user-confirmed fields."
        )
    else:
        pred_cat, cat_conf, pred_sev, sev_conf = _baseline_score_classification(combined_raw)
        model_mode = "heuristic_cold_start_baseline"
        version = "nlp-keyword-baseline-v1"
        is_demo_or_baseline = True
        mode_notice = (
            "Database has fewer than 12 multi-class bugs or no trained Bi-LSTM checkpoint loaded. "
            "Displaying transparent NLP keyword-signal baseline predictions (demo/baseline mode, not a trained deep neural model)."
        )

    pred_priority = SEVERITY_TO_PRIORITY.get(pred_sev, "Medium")
    overall_conf = round((cat_conf + sev_conf) / 2.0, 4)
    recommended_devs = recommend_developers(combined_raw, pred_cat, db, top_k=3)

    return {
        "preprocessed_text": preprocessed,
        "keywords": keywords,
        "predicted_category": pred_cat,
        "category_confidence": cat_conf,
        "predicted_severity": pred_sev,
        "severity_confidence": sev_conf,
        "predicted_priority": pred_priority,
        "overall_confidence": overall_conf,
        "model_mode": model_mode,
        "model_version": version,
        "is_baseline_or_demo": is_demo_or_baseline,
        "mode_notice": mode_notice,
        "similar_bugs": similar_bugs,
        "recommended_developers": recommended_devs,
    }


def evaluate_models_on_db(db: Session, target: str = "category") -> Dict[str, Any]:
    """
    Evaluate real Scikit-learn baseline (and PyTorch Bi-LSTM+Attention / CNN / LSTM / GRU if PyTorch is installed
    and dataset size permits) on actual labeled bugs stored in the database.
    Never fabricates metrics: returns real holdout split scores or explains why dataset is too small.
    """
    bugs = db.query(Bug).all()
    if len(bugs) < 10:
        return {
            "status": "insufficient_data",
            "sample_count": len(bugs),
            "target": target,
            "torch_available": TORCH_AVAILABLE,
            "message": "At least 10 labeled bug records are required to compute a train/test evaluation split.",
            "models": [],
        }

    texts = [preprocess_text(f"{b.title} {b.description} {b.error_log}") for b in bugs]
    labels = [b.category if target == "category" else b.severity for b in bugs]
    label_counts = Counter(labels)
    valid_labels = {k for k, v in label_counts.items() if v >= 2}
    filtered = [(t, y) for t, y in zip(texts, labels) if y in valid_labels and t]
    if len(filtered) < 8 or len(valid_labels) < 2:
        return {
            "status": "insufficient_class_diversity",
            "sample_count": len(bugs),
            "target": target,
            "torch_available": TORCH_AVAILABLE,
            "message": "Need at least 2 classes with >=2 samples each to run a stratified evaluation.",
            "models": [],
        }

    X_txt = [x for x, _ in filtered]
    y_lbl = [y for _, y in filtered]
    classes = sorted(list(set(y_lbl)))

    test_size = max(0.25, len(classes) / len(X_txt) + 0.05)
    test_size = min(0.4, test_size)
    X_train, X_test, y_train, y_test = train_test_split(
        X_txt, y_lbl, test_size=test_size, random_state=42, stratify=y_lbl
    )

    vec = TfidfVectorizer(ngram_range=(1, 2), max_features=1000)
    X_tr_vec = vec.fit_transform(X_train)
    X_te_vec = vec.transform(X_test)

    clf = LogisticRegression(max_iter=500, class_weight="balanced")
    clf.fit(X_tr_vec, y_train)
    y_pred = clf.predict(X_te_vec)

    acc = float(accuracy_score(y_test, y_pred))
    prec, rec, f1, _ = precision_recall_fscore_support(
        y_test, y_pred, average="weighted", zero_division=0
    )
    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()

    model_results = [
        {
            "model_name": "TF-IDF + Logistic Regression (Database Baseline)",
            "architecture": "Scikit-learn Linear Baseline",
            "accuracy": round(acc, 4),
            "precision": round(float(prec), 4),
            "recall": round(float(rec), 4),
            "f1_score": round(float(f1), 4),
            "confusion_matrix": cm,
            "labels": classes,
            "train_samples": len(X_train),
            "test_samples": len(X_test),
        }
    ]

    if TORCH_AVAILABLE and len(X_train) >= 12:
        vocab: Dict[str, int] = {"<PAD>": 0, "<UNK>": 1}
        for doc in X_train:
            for tok in doc.split():
                if tok not in vocab:
                    vocab[tok] = len(vocab)
        label_to_idx = {c: i for i, c in enumerate(classes)}
        max_len = 48

        def encode(docs: List[str]):
            seqs = []
            for d in docs:
                ids = [vocab.get(t, 1) for t in d.split()[:max_len]]
                ids += [0] * (max_len - len(ids))
                seqs.append(ids)
            return torch.tensor(seqs, dtype=torch.long)

        X_tr_t = encode(X_train)
        y_tr_t = torch.tensor([label_to_idx[y] for y in y_train], dtype=torch.long)
        X_te_t = encode(X_test)

        torch.manual_seed(42)
        dl_specs = [
            ("Bi-LSTM + Attention (PyTorch)", "Bidirectional LSTM + Additive Attention", BiLSTMAttentionClassifier(len(vocab), 32, 32, len(classes))),
            ("Text-CNN (PyTorch)", "1D Convolutional Network", TextCNNClassifier(len(vocab), 32, len(classes))),
            ("LSTM (PyTorch)", "Unidirectional LSTM", LSTMClassifier(len(vocab), 32, 32, len(classes))),
            ("GRU (PyTorch)", "Gated Recurrent Unit", GRUClassifier(len(vocab), 32, 32, len(classes))),
        ]
        loss_fn = nn.CrossEntropyLoss()
        for name, arch, net in dl_specs:
            opt = torch.optim.Adam(net.parameters(), lr=0.01)
            net.train()
            for _ in range(25):
                opt.zero_grad()
                out = net(X_tr_t)
                loss = loss_fn(out, y_tr_t)
                loss.backward()
                opt.step()
            net.eval()
            with torch.no_grad():
                logits = net(X_te_t)
                preds_idx = torch.argmax(logits, dim=1).tolist()
            y_dl_pred = [classes[i] for i in preds_idx]
            dl_acc = float(accuracy_score(y_test, y_dl_pred))
            dl_p, dl_r, dl_f1, _ = precision_recall_fscore_support(
                y_test, y_dl_pred, average="weighted", zero_division=0
            )
            dl_cm = confusion_matrix(y_test, y_dl_pred, labels=classes).tolist()
            model_results.append(
                {
                    "model_name": name,
                    "architecture": arch,
                    "accuracy": round(dl_acc, 4),
                    "precision": round(float(dl_p), 4),
                    "recall": round(float(dl_r), 4),
                    "f1_score": round(float(dl_f1), 4),
                    "confusion_matrix": dl_cm,
                    "labels": classes,
                    "train_samples": len(X_train),
                    "test_samples": len(X_test),
                }
            )

    return {
        "status": "evaluated_on_db_demo_records",
        "sample_count": len(filtered),
        "target": target,
        "torch_available": TORCH_AVAILABLE,
        "notice": (
            "Metrics below are computed live on the current database's labeled demonstration records "
            "(not external published research benchmarks). "
            + (
                "PyTorch Bi-LSTM+Attention, CNN, LSTM, and GRU architectures were trained and evaluated."
                if TORCH_AVAILABLE
                else "PyTorch is not installed in this environment, so only the Scikit-learn baseline was evaluated; Bi-LSTM+Attention, CNN, LSTM, and GRU modules are implemented in ai_pipeline.py and activate automatically when torch is installed."
            )
        ),
        "models": model_results,
    }
