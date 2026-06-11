from fastapi import FastAPI, UploadFile, File, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import shutil, os, json
from pathlib import Path
from typing import Optional
from datetime import datetime
import pandas as pd
from sqlalchemy import text

from data_loader import load_excel, get_active_upload_id, UPLOAD_DIR
from db import engine

HISTORY_FILE = UPLOAD_DIR / "upload_history.json"


def _load_history():
    if HISTORY_FILE.exists():
        with open(HISTORY_FILE, "r") as f:
            return json.load(f)
    return []


def _save_history(records):
    with open(HISTORY_FILE, "w") as f:
        json.dump(records, f, indent=2)


def _build_snapshot(df: pd.DataFrame, filename: str, uid: str) -> dict:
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
        "upload_id":     uid,
        "filename":      filename,
        "uploaded_at":   datetime.now().isoformat(timespec="seconds"),
        "rows":          len(df),
        "total_skus":    total_skus,
        "total_qty":     round(total_qty, 0),
        "total_amount":  round(total_amount, 2),
        "avg_mrp":       round(avg_mrp, 2),
        "negative_stock":neg_stock,
        "top_division":  top_div,
        "avg_margin_pct":round(avg_margin, 1),
    }

app = FastAPI(title="Excel Stock Dashboard API")

_origins = os.environ.get("ALLOWED_ORIGINS", "*")
_allow_origins = [o.strip() for o in _origins.split(",")] if _origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


def safe_val(v):
    """Convert numpy/nan/None to JSON-safe Python types."""
    if v is None:
        return None
    try:
        if pd.isna(v):
            return None
    except Exception:
        pass
    if hasattr(v, "item"):
        return v.item()
    return v


def active_uid() -> str:
    uid = get_active_upload_id()
    if not uid:
        raise HTTPException(404, "No data loaded. Please upload an Excel file first.")
    return uid


# ─── Upload ────────────────────────────────────────────────────────────────────

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    if not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(400, "Only .xlsx / .xls files are supported")
    dest = UPLOAD_DIR / file.filename
    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    df, uid = load_excel(str(dest))
    snapshot = _build_snapshot(df, file.filename, uid)
    with engine.begin() as conn:
        conn.execute(text("""
            INSERT INTO upload_history
                (upload_id, filename, uploaded_at, rows, total_skus, total_qty,
                 total_amount, avg_mrp, negative_stock, top_division, avg_margin_pct)
            VALUES
                (:upload_id,:filename,:uploaded_at,:rows,:total_skus,:total_qty,
                 :total_amount,:avg_mrp,:negative_stock,:top_division,:avg_margin_pct)
            ON CONFLICT (upload_id) DO UPDATE SET
                filename=EXCLUDED.filename, uploaded_at=EXCLUDED.uploaded_at
        """), {
            "upload_id":     uid,
            "filename":      snapshot["filename"],
            "uploaded_at":   snapshot["uploaded_at"],
            "rows":          snapshot["rows"],
            "total_skus":    snapshot["total_skus"],
            "total_qty":     snapshot["total_qty"],
            "total_amount":  snapshot["total_amount"],
            "avg_mrp":       snapshot["avg_mrp"],
            "negative_stock":snapshot["negative_stock"],
            "top_division":  snapshot["top_division"],
            "avg_margin_pct":snapshot["avg_margin_pct"],
        })
    return {"message": "Loaded successfully", "rows": len(df), "columns": list(df.columns), "snapshot": snapshot}


@app.get("/upload-history")
def upload_history():
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT upload_id,filename,uploaded_at,rows,total_skus,total_qty,total_amount,avg_mrp,negative_stock,top_division,avg_margin_pct FROM upload_history ORDER BY uploaded_at DESC LIMIT 50")
        ).fetchall()
    return [
        {"upload_id":r[0],"filename":r[1],"uploaded_at":str(r[2]),"rows":r[3],
         "total_skus":r[4],"total_qty":float(r[5] or 0),"total_amount":float(r[6] or 0),
         "avg_mrp":float(r[7] or 0),"negative_stock":r[8],"top_division":r[9],
         "avg_margin_pct":float(r[10] or 0)}
        for r in rows
    ]


# ─── Summary KPIs ──────────────────────────────────────────────────────────────

@app.get("/summary")
def summary():
    uid = active_uid()
    with engine.connect() as conn:
        r = conn.execute(text("""
            SELECT
                COUNT(DISTINCT item_details)  AS total_skus,
                COALESCE(SUM(qty),0)          AS total_qty,
                COALESCE(SUM(amount),0)       AS total_amount,
                COALESCE(AVG(mrp),0)          AS avg_mrp,
                COUNT(*) FILTER (WHERE qty<0) AS neg_stock,
                COUNT(*)                      AS total_rows
            FROM stock_data WHERE upload_id=:uid
        """), {"uid": uid}).fetchone()
    return {
        "total_skus":           int(r[0]),
        "total_qty":            round(float(r[1]), 2),
        "total_amount":         round(float(r[2]), 2),
        "avg_mrp":              round(float(r[3]), 2),
        "negative_stock_items": int(r[4]),
        "total_rows":           int(r[5]),
    }


# ─── Stock by Division ─────────────────────────────────────────────────────────

@app.get("/stock-by-division")
def stock_by_division():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT
                COALESCE(division_g, division, 'Other') AS division,
                SUM(qty)    AS qty,
                SUM(amount) AS amount,
                COUNT(*)    AS items
            FROM stock_data
            WHERE upload_id=:uid
              AND COALESCE(division_g, division) IS NOT NULL
              AND TRIM(COALESCE(division_g, division)) != ''
            GROUP BY 1 ORDER BY amount DESC LIMIT 20
        """), {"uid": uid}).fetchall()
    return [{"division":r[0],"qty":float(r[1] or 0),"amount":float(r[2] or 0),"items":int(r[3])} for r in rows]


# ─── Stock by Category ─────────────────────────────────────────────────────────

@app.get("/stock-by-category")
def stock_by_category():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT category, SUM(qty) AS qty, SUM(amount) AS amount
            FROM stock_data
            WHERE upload_id=:uid AND category IS NOT NULL AND TRIM(category)!=''
            GROUP BY 1 ORDER BY amount DESC LIMIT 15
        """), {"uid": uid}).fetchall()
    return [{"category":r[0],"qty":float(r[1] or 0),"amount":float(r[2] or 0)} for r in rows]


# ─── MRP vs Cost ───────────────────────────────────────────────────────────────

@app.get("/mrp-vs-cost")
def mrp_vs_cost():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT
                COALESCE(division_g, division, 'Other') AS division,
                AVG(mrp)        AS avg_mrp,
                AVG(cost_price) AS avg_cost
            FROM stock_data
            WHERE upload_id=:uid AND COALESCE(division_g,division) IS NOT NULL
            GROUP BY 1 ORDER BY avg_mrp DESC LIMIT 20
        """), {"uid": uid}).fetchall()
    result = []
    for r in rows:
        avg_mrp  = float(r[1] or 0)
        avg_cost = float(r[2] or 0)
        margin   = round((avg_mrp - avg_cost) / avg_mrp * 100, 1) if avg_mrp else 0
        result.append({"division":r[0],"avg_mrp":round(avg_mrp,2),"avg_cost":round(avg_cost,2),"margin_pct":margin})
    return result


# ─── Top Items ─────────────────────────────────────────────────────────────────

@app.get("/top-items")
def top_items(by: str = Query("amount", enum=["amount", "qty"]), n: int = Query(20, le=50)):
    uid = active_uid()
    sort_col = "amount" if by == "amount" else "qty"
    with engine.connect() as conn:
        rows = conn.execute(text(f"""
            SELECT item_details, amount, qty, mrp,
                   COALESCE(division_g, division) AS "DIVISION G"
            FROM stock_data WHERE upload_id=:uid
            ORDER BY {sort_col} DESC LIMIT :n
        """), {"uid": uid, "n": n}).fetchall()
    return [
        {"Item Details":r[0],"AMOUNT":safe_val(r[1]),"QTY":safe_val(r[2]),
         "MRP":safe_val(r[3]),"DIVISION G":r[4]}
        for r in rows
    ]


# ─── Filters ───────────────────────────────────────────────────────────────────

@app.get("/filters")
def filters():
    uid = active_uid()
    def uniq(col):
        with engine.connect() as conn:
            rows = conn.execute(text(
                f"SELECT DISTINCT {col} FROM stock_data WHERE upload_id=:uid AND {col} IS NOT NULL AND TRIM({col})!='' ORDER BY {col}"
            ), {"uid": uid}).fetchall()
        return [r[0] for r in rows]
    return {
        "division":        uniq("division_g"),
        "division2":       uniq("division"),
        "section":         uniq("section"),
        "category":        uniq("category"),
        "mrp_range":       uniq("mrp_range"),
        "material_centre": uniq("material_centre"),
        "vendor":          uniq("vendor"),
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
    uid = active_uid()
    conditions = ["upload_id = :uid"]
    params: dict = {"uid": uid, "offset": (page - 1) * page_size, "limit": page_size}

    if search:
        conditions.append("(item_details ILIKE :search OR barcode ILIKE :search)")
        params["search"] = f"%{search}%"
    if division:
        conditions.append("LOWER(COALESCE(division_g,division,'')) = LOWER(:division)")
        params["division"] = division
    if section:
        conditions.append("LOWER(COALESCE(section,'')) = LOWER(:section)")
        params["section"] = section
    if category:
        conditions.append("LOWER(COALESCE(category,'')) = LOWER(:category)")
        params["category"] = category
    if mrp_range:
        conditions.append("LOWER(COALESCE(mrp_range,'')) = LOWER(:mrp_range)")
        params["mrp_range"] = mrp_range
    if material_centre:
        conditions.append("LOWER(COALESCE(material_centre,'')) = LOWER(:material_centre)")
        params["material_centre"] = material_centre
    if negative_only:
        conditions.append("qty < 0")

    where = " AND ".join(conditions)
    with engine.connect() as conn:
        total = conn.execute(text(f"SELECT COUNT(*) FROM stock_data WHERE {where}"), params).scalar()
        rows  = conn.execute(text(f"""
            SELECT item_details, barcode, qty, mrp, cost_price, amount,
                   division_g, division, section, category, mrp_range,
                   material_centre, total_qty, unit, vendor, tax, price_wo_gst
            FROM stock_data WHERE {where}
            ORDER BY amount DESC NULLS LAST
            LIMIT :limit OFFSET :offset
        """), params).fetchall()

    keys = ["Item Details","BARCODE","QTY","MRP","COST PRICE","AMOUNT",
            "DIVISION G","Division","Section","Category","MRP RANGE",
            "Material Centre","Total Qty.","Unit","VENDOR","Tax","PRICE WO GST"]
    data = [{k: safe_val(v) for k, v in zip(keys, r)} for r in rows]
    return {"total": total, "page": page, "page_size": page_size, "data": data}


# ─── Analytics ─────────────────────────────────────────────────────────────────

@app.get("/analytics/margins")
def margins():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT
                COALESCE(division_g, division, 'Other') AS division,
                SUM(amount)                             AS total_amount,
                SUM(cost_price * ABS(qty))              AS total_cost,
                AVG(mrp)                                AS avg_mrp,
                AVG(cost_price)                         AS avg_cost,
                COUNT(*)                                AS items
            FROM stock_data
            WHERE upload_id=:uid AND COALESCE(division_g,division) IS NOT NULL
            GROUP BY 1
        """), {"uid": uid}).fetchall()
    result = []
    for r in rows:
        avg_mrp  = float(r[3] or 0)
        avg_cost = float(r[4] or 0)
        total_amount = float(r[1] or 0)
        total_cost   = float(r[2] or 0)
        margin = round((avg_mrp - avg_cost) / avg_mrp * 100, 1) if avg_mrp else 0
        result.append({"division":r[0],"total_amount":round(total_amount,2),
            "total_cost":round(total_cost,2),"avg_mrp":round(avg_mrp,2),
            "avg_cost":round(avg_cost,2),"items":int(r[5]),
            "margin_pct":margin,"profit":round(total_amount-total_cost,2)})
    return sorted(result, key=lambda x: x["margin_pct"], reverse=True)


@app.get("/analytics/tax-breakdown")
def tax_breakdown():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT tax, COUNT(*) AS items, SUM(amount) AS total_amount
            FROM stock_data WHERE upload_id=:uid AND tax IS NOT NULL
            GROUP BY 1 ORDER BY total_amount DESC
        """), {"uid": uid}).fetchall()
    return [{"tax_rate":r[0],"items":int(r[1]),"total_amount":float(r[2] or 0)} for r in rows]


@app.get("/analytics/negative-stock")
def negative_stock():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT item_details, barcode, qty, mrp, amount,
                   COALESCE(division_g,division) AS division_g, material_centre
            FROM stock_data WHERE upload_id=:uid AND qty < 0
            ORDER BY qty ASC LIMIT 100
        """), {"uid": uid}).fetchall()
    keys = ["Item Details","BARCODE","QTY","MRP","AMOUNT","DIVISION G","Material Centre"]
    return [{k: safe_val(v) for k, v in zip(keys, r)} for r in rows]


@app.get("/analytics/vendor-analysis")
def vendor_analysis():
    uid = active_uid()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT vendor, COUNT(*) AS items, SUM(qty) AS total_qty, SUM(amount) AS total_amount
            FROM stock_data
            WHERE upload_id=:uid AND vendor IS NOT NULL AND TRIM(vendor)!=''
            GROUP BY 1 ORDER BY total_amount DESC LIMIT 30
        """), {"uid": uid}).fetchall()
    return [{"vendor":r[0],"items":int(r[1]),"total_qty":float(r[2] or 0),"total_amount":float(r[3] or 0)} for r in rows]
