from fastapi import FastAPI, UploadFile, File, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import shutil, os, json
from pathlib import Path
from typing import Optional
from datetime import datetime
import pandas as pd

from data_loader import get_df, load_excel, reload_latest, UPLOAD_DIR

HISTORY_FILE = UPLOAD_DIR / "upload_history.json"


def _load_history():
    if HISTORY_FILE.exists():
        with open(HISTORY_FILE, "r") as f:
            return json.load(f)
    return []


def _save_history(records):
    with open(HISTORY_FILE, "w") as f:
        json.dump(records, f, indent=2)


def _build_snapshot(df: pd.DataFrame, filename: str) -> dict:
    """Build a compact KPI snapshot from a dataframe."""
    total_skus   = int(df["Item Details"].nunique()) if "Item Details" in df.columns else 0
    total_qty    = float(df["QTY"].sum()) if "QTY" in df.columns else 0
    total_amount = float(df["AMOUNT"].sum()) if "AMOUNT" in df.columns else 0
    avg_mrp      = float(df["MRP"].mean()) if "MRP" in df.columns else 0
    neg_stock    = int((df["QTY"] < 0).sum()) if "QTY" in df.columns else 0
    top_div = None
    col = "DIVISION G" if "DIVISION G" in df.columns else "Division"
    if col in df.columns:
        grp = df.groupby(col)["AMOUNT"].sum()
        if not grp.empty:
            top_div = str(grp.idxmax())
    avg_margin = 0.0
    if "MRP" in df.columns and "COST PRICE" in df.columns:
        m = df[df["MRP"] > 0]
        if len(m):
            avg_margin = float(((m["MRP"] - m["COST PRICE"]) / m["MRP"] * 100).mean())
    return {
        "filename": filename,
        "uploaded_at": datetime.now().isoformat(timespec="seconds"),
        "rows": len(df),
        "total_skus": total_skus,
        "total_qty": round(total_qty, 0),
        "total_amount": round(total_amount, 2),
        "avg_mrp": round(avg_mrp, 2),
        "negative_stock": neg_stock,
        "top_division": top_div,
        "avg_margin_pct": round(avg_margin, 1),
    }

app = FastAPI(title="Excel Stock Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def safe_val(v):
    """Convert numpy/nan types to JSON-safe Python types."""
    if pd.isna(v):
        return None
    if hasattr(v, "item"):
        return v.item()
    return v


# ─── Upload ────────────────────────────────────────────────────────────────────

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(400, "Only .xlsx / .xls files are supported")
    dest = UPLOAD_DIR / file.filename
    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    df = load_excel(str(dest))
    snapshot = _build_snapshot(df, file.filename)
    history = _load_history()
    history.insert(0, snapshot)
    _save_history(history[:50])
    return {"message": "Loaded successfully", "rows": len(df), "columns": list(df.columns), "snapshot": snapshot}


@app.get("/upload-history")
def upload_history():
    return _load_history()


# ─── Summary KPIs ──────────────────────────────────────────────────────────────

@app.get("/summary")
def summary():
    df = get_df()
    if df.empty:
        return {}
    total_skus = int(df["Item Details"].nunique()) if "Item Details" in df.columns else 0
    total_qty = float(df["QTY"].sum()) if "QTY" in df.columns else 0
    total_amount = float(df["AMOUNT"].sum()) if "AMOUNT" in df.columns else 0
    avg_mrp = float(df["MRP"].mean()) if "MRP" in df.columns else 0
    neg_stock = int((df["QTY"] < 0).sum()) if "QTY" in df.columns else 0
    total_rows = len(df)
    return {
        "total_skus": total_skus,
        "total_qty": round(total_qty, 2),
        "total_amount": round(total_amount, 2),
        "avg_mrp": round(avg_mrp, 2),
        "negative_stock_items": neg_stock,
        "total_rows": total_rows,
    }


# ─── Stock by Division ─────────────────────────────────────────────────────────

@app.get("/stock-by-division")
def stock_by_division():
    df = get_df()
    col = "DIVISION G" if "DIVISION G" in df.columns else "Division"
    if col not in df.columns or df.empty:
        return []
    grp = (
        df[df[col].notna() & (df[col].str.strip() != "")]
        .groupby(col)
        .agg(qty=("QTY", "sum"), amount=("AMOUNT", "sum"), items=("Item Details", "count"))
        .reset_index()
        .rename(columns={col: "division"})
        .sort_values("amount", ascending=False)
        .head(20)
    )
    return grp.to_dict(orient="records")


# ─── Stock by Category ─────────────────────────────────────────────────────────

@app.get("/stock-by-category")
def stock_by_category():
    df = get_df()
    if "Category" not in df.columns or df.empty:
        return []
    grp = (
        df[df["Category"].notna() & (df["Category"].str.strip() != "")]
        .groupby("Category")
        .agg(qty=("QTY", "sum"), amount=("AMOUNT", "sum"))
        .reset_index()
        .rename(columns={"Category": "category"})
        .sort_values("amount", ascending=False)
        .head(15)
    )
    return grp.to_dict(orient="records")


# ─── MRP vs Cost ───────────────────────────────────────────────────────────────

@app.get("/mrp-vs-cost")
def mrp_vs_cost():
    df = get_df()
    col = "DIVISION G" if "DIVISION G" in df.columns else "Division"
    if col not in df.columns or df.empty:
        return []
    grp = (
        df[df[col].notna() & (df[col].str.strip() != "")]
        .groupby(col)
        .agg(avg_mrp=("MRP", "mean"), avg_cost=("COST PRICE", "mean"))
        .reset_index()
        .rename(columns={col: "division"})
        .sort_values("avg_mrp", ascending=False)
        .head(20)
    )
    grp["margin_pct"] = ((grp["avg_mrp"] - grp["avg_cost"]) / grp["avg_mrp"].replace(0, float("nan")) * 100).round(1)
    return grp.fillna(0).to_dict(orient="records")


# ─── Top Items ─────────────────────────────────────────────────────────────────

@app.get("/top-items")
def top_items(by: str = Query("amount", enum=["amount", "qty"]), n: int = Query(20, le=50)):
    df = get_df()
    if df.empty or "Item Details" not in df.columns:
        return []
    col_map = {"amount": "AMOUNT", "qty": "QTY"}
    sort_col = col_map.get(by, "AMOUNT")
    if sort_col not in df.columns:
        return []
    result = (
        df[["Item Details", "AMOUNT", "QTY", "MRP", "DIVISION G" if "DIVISION G" in df.columns else "Division"]]
        .copy()
        .sort_values(sort_col, ascending=False)
        .head(n)
    )
    result.columns = [c.strip() for c in result.columns]
    records = []
    for _, row in result.iterrows():
        records.append({k: safe_val(v) for k, v in row.items()})
    return records


# ─── Filters ───────────────────────────────────────────────────────────────────

@app.get("/filters")
def filters():
    df = get_df()
    if df.empty:
        return {}

    def uniq(col):
        if col not in df.columns:
            return []
        return sorted([str(v) for v in df[col].dropna().unique() if str(v).strip()])

    return {
        "division": uniq("DIVISION G"),
        "division2": uniq("Division"),
        "section": uniq("Section"),
        "category": uniq("Category"),
        "mrp_range": uniq("MRP RANGE"),
        "material_centre": uniq("Material Centre"),
        "vendor": uniq("VENDOR"),
    }


# ─── Items Table ───────────────────────────────────────────────────────────────

@app.get("/items")
def items(
    search: Optional[str] = None,
    division: Optional[str] = None,
    section: Optional[str] = None,
    category: Optional[str] = None,
    mrp_range: Optional[str] = None,
    material_centre: Optional[str] = None,
    negative_only: bool = False,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, le=200),
):
    df = get_df()
    if df.empty:
        return {"total": 0, "page": page, "page_size": page_size, "data": []}

    mask = pd.Series([True] * len(df), index=df.index)

    if search:
        s = search.lower()
        mask &= (
            df.get("Item Details", pd.Series(dtype=str)).fillna("").str.lower().str.contains(s, na=False)
            | df.get("BARCODE", pd.Series(dtype=str)).fillna("").str.lower().str.contains(s, na=False)
        )
    if division:
        col = "DIVISION G" if "DIVISION G" in df.columns else "Division"
        mask &= df[col].fillna("").str.lower() == division.lower()
    if section and "Section" in df.columns:
        mask &= df["Section"].fillna("").str.lower() == section.lower()
    if category and "Category" in df.columns:
        mask &= df["Category"].fillna("").str.lower() == category.lower()
    if mrp_range and "MRP RANGE" in df.columns:
        mask &= df["MRP RANGE"].fillna("").str.lower() == mrp_range.lower()
    if material_centre and "Material Centre" in df.columns:
        mask &= df["Material Centre"].fillna("").str.lower() == material_centre.lower()
    if negative_only and "QTY" in df.columns:
        mask &= df["QTY"] < 0

    filtered = df[mask]
    total = len(filtered)
    start = (page - 1) * page_size
    end = start + page_size
    page_df = filtered.iloc[start:end]

    display_cols = [
        "Item Details", "BARCODE", "QTY", "MRP", "COST PRICE", "AMOUNT",
        "DIVISION G", "Division", "Section", "Category", "MRP RANGE",
        "Material Centre", "Total Qty.", "Unit", "VENDOR", "Tax", "PRICE WO GST",
    ]
    cols = [c for c in display_cols if c in page_df.columns]
    page_df = page_df[cols]

    records = []
    for _, row in page_df.iterrows():
        records.append({k: safe_val(v) for k, v in row.items()})

    return {"total": total, "page": page, "page_size": page_size, "data": records}


# ─── Analytics ─────────────────────────────────────────────────────────────────

@app.get("/analytics/margins")
def margins():
    df = get_df()
    col = "DIVISION G" if "DIVISION G" in df.columns else "Division"
    if col not in df.columns or df.empty:
        return []
    grp = (
        df[df[col].notna() & (df[col].str.strip() != "")]
        .groupby(col)
        .apply(lambda g: pd.Series({
            "total_amount": g["AMOUNT"].sum(),
            "total_cost": (g["COST PRICE"] * g["QTY"].abs()).sum(),
            "avg_mrp": g["MRP"].mean(),
            "avg_cost": g["COST PRICE"].mean(),
            "items": len(g),
        }))
        .reset_index()
        .rename(columns={col: "division"})
    )
    grp["margin_pct"] = ((grp["avg_mrp"] - grp["avg_cost"]) / grp["avg_mrp"].replace(0, float("nan")) * 100).round(1)
    grp["profit"] = (grp["total_amount"] - grp["total_cost"]).round(2)
    return grp.fillna(0).sort_values("margin_pct", ascending=False).to_dict(orient="records")


@app.get("/analytics/tax-breakdown")
def tax_breakdown():
    df = get_df()
    if "Tax" not in df.columns or df.empty:
        return []
    grp = (
        df.groupby("Tax")
        .agg(items=("Item Details", "count"), total_amount=("AMOUNT", "sum"))
        .reset_index()
        .rename(columns={"Tax": "tax_rate"})
        .sort_values("total_amount", ascending=False)
    )
    return grp.to_dict(orient="records")


@app.get("/analytics/negative-stock")
def negative_stock():
    df = get_df()
    if "QTY" not in df.columns or df.empty:
        return []
    neg = df[df["QTY"] < 0].copy()
    display_cols = ["Item Details", "BARCODE", "QTY", "MRP", "AMOUNT", "DIVISION G", "Material Centre"]
    cols = [c for c in display_cols if c in neg.columns]
    records = []
    for _, row in neg[cols].head(100).iterrows():
        records.append({k: safe_val(v) for k, v in row.items()})
    return records


@app.get("/analytics/vendor-analysis")
def vendor_analysis():
    df = get_df()
    if "VENDOR" not in df.columns or df.empty:
        return []
    grp = (
        df[df["VENDOR"].notna() & (df["VENDOR"].str.strip() != "")]
        .groupby("VENDOR")
        .agg(items=("Item Details", "count"), total_qty=("QTY", "sum"), total_amount=("AMOUNT", "sum"))
        .reset_index()
        .rename(columns={"VENDOR": "vendor"})
        .sort_values("total_amount", ascending=False)
        .head(30)
    )
    return grp.to_dict(orient="records")
