from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User
from app.schemas.schemas import AIAnalysisOut, AIAnalyzeRequest
from app.services.ai_pipeline import (
    TORCH_AVAILABLE,
    analyze_bug,
    detect_duplicates,
    evaluate_models_on_db,
    recommend_developers,
)

router = APIRouter(prefix="/api/ai", tags=["AI & NLP Engine"])


@router.post("/analyze", response_model=AIAnalysisOut)
def run_full_analysis(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return analyze_bug(
        title=payload.title,
        description=payload.description,
        error_log=payload.error_log,
        steps_to_reproduce=payload.steps_to_reproduce,
        db=db,
        exclude_bug_id=payload.exclude_bug_id,
    )


@router.post("/classify")
def classify_bug(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    res = analyze_bug(
        payload.title, payload.description, payload.error_log, payload.steps_to_reproduce, db, payload.exclude_bug_id
    )
    return {
        "predicted_category": res["predicted_category"],
        "confidence": res["category_confidence"],
        "keywords": res["keywords"],
        "model_mode": res["model_mode"],
        "model_version": res["model_version"],
        "is_baseline_or_demo": res["is_baseline_or_demo"],
        "mode_notice": res["mode_notice"],
    }


@router.post("/detect-duplicates")
def detect_bug_duplicates(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    text = f"{payload.title} {payload.description} {payload.error_log} {payload.steps_to_reproduce}"
    matches = detect_duplicates(
        text, db, exclude_bug_id=payload.exclude_bug_id, top_k=8, min_score=0.05
    )
    return {
        "algorithm": "TF-IDF + Cosine Similarity",
        "matches": matches,
    }


@router.post("/predict-severity")
def predict_bug_severity(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    res = analyze_bug(
        payload.title, payload.description, payload.error_log, payload.steps_to_reproduce, db, payload.exclude_bug_id
    )
    return {
        "predicted_severity": res["predicted_severity"],
        "confidence": res["severity_confidence"],
        "predicted_priority": res["predicted_priority"],
        "model_mode": res["model_mode"],
        "model_version": res["model_version"],
        "is_baseline_or_demo": res["is_baseline_or_demo"],
        "mode_notice": res["mode_notice"],
    }


@router.post("/recommend-developer")
def recommend_bug_developer(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    res = analyze_bug(
        payload.title, payload.description, payload.error_log, payload.steps_to_reproduce, db, payload.exclude_bug_id
    )
    text = f"{payload.title} {payload.description} {payload.error_log}"
    devs = recommend_developers(text, res["predicted_category"], db, top_k=5)
    return {
        "predicted_category": res["predicted_category"],
        "recommendations": devs,
    }


@router.get("/evaluate")
def evaluate_ai_models(
    target: str = Query(default="category", pattern="^(category|severity)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return evaluate_models_on_db(db, target=target)


@router.get("/model-status")
def model_status(_: User = Depends(get_current_user)):
    return {
        "torch_available": TORCH_AVAILABLE,
        "deep_learning_architectures": ["Bi-LSTM + Attention", "Text-CNN", "LSTM", "GRU"],
        "duplicate_engine": "Scikit-learn TF-IDF + Cosine Similarity",
        "active_mode": "Scikit-learn TF-IDF ML / NLP Baseline + PyTorch DL Benchmark" if TORCH_AVAILABLE else "Scikit-learn TF-IDF ML / NLP Keyword Baseline",
    }
