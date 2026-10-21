#!/usr/bin/env python3
"""Event Desk price refresh.

Usage: python3 refresh.py <in_dir> <out_dir>

<in_dir> holds the artifact database's `events` and `calcs` collections as JSON
files (one file per document, anywhere below <in_dir>, inside folders named
`events` and `calcs`), e.g. as saved by ArtifactData list with out_dir.

Writes one JSON file per document to update into <out_dir>:
  market__quotes.json        -> collection "market", doc "quotes"
  chains__<calcId>.json      -> collection "chains", doc "<calcId>"
and prints a manifest (collection, doc_id, file) as JSON on the last line.
"""
import datetime as dt
import glob
import json
import math
import os
import sys

# Optional manual utility. Install yfinance before running; no automatic installation.
import yfinance as yf


def load_docs(in_dir, name):
    docs = {}
    for f in glob.glob(os.path.join(in_dir, "**", name, "*.json"), recursive=True):
        try:
            body = json.load(open(f))
        except Exception:
            continue
        if isinstance(body, dict) and "data" in body and isinstance(body["data"], dict) and len(body) <= 4:
            body = body["data"]
        docs[os.path.splitext(os.path.basename(f))[0]] = body
    return docs


def num(x):
    try:
        v = float(x)
        return None if math.isnan(v) else round(v, 4)
    except Exception:
        return None


def chain_rows(df, lo, hi):
    rows = []
    for _, r in df.iterrows():
        k = num(r.strike)
        if k is None or k < lo or k > hi:
            continue
        b, a = num(r.bid) or 0.0, num(r.ask) or 0.0
        if a <= 0 and b <= 0:
            continue
        rows.append([k, round(b, 2), round(a, 2)])
    rows.sort(key=lambda x: x[0])
    return rows


def atm_straddle(tk, exp, spot):
    try:
        ch = tk.option_chain(exp)
    except Exception:
        return None
    c, p = ch.calls, ch.puts
    if c.empty or p.empty:
        return None
    common = sorted(set(c.strike) & set(p.strike), key=lambda k: abs(k - spot))
    if not common:
        return None
    k = common[0]
    cr, pr = c[c.strike == k].iloc[0], p[p.strike == k].iloc[0]
    mid = lambda r: (r.bid + r.ask) / 2 if r.bid > 0 and r.ask > 0 else r.lastPrice
    return {"expiry": exp, "K": float(k), "straddle": round(float(mid(cr) + mid(pr)), 3)}


def main():
    in_dir, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    events = load_docs(in_dir, "events")
    calcs = load_docs(in_dir, "calcs")
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    manifest = []

    tickers = set()
    for e in events.values():
        for t in e.get("tickers") or []:
            if isinstance(t, str) and t.strip():
                tickers.add(t.strip().upper())
    for c in calcs.values():
        if c.get("ticker"):
            tickers.add(str(c["ticker"]).upper())

    quotes = {}
    for t in sorted(tickers):
        try:
            h = yf.Ticker(t).history(period="5d", auto_adjust=False)
            if len(h) == 0:
                continue
            px = float(h.Close.iloc[-1])
            prev = float(h.Close.iloc[-2]) if len(h) > 1 else None
            quotes[t] = {"px": round(px, 4), "chg": round((px / prev - 1) * 100, 2) if prev else None,
                         "day": str(h.index[-1].date())}
        except Exception as ex:  # keep going on one bad ticker
            print("quote failed", t, ex, file=sys.stderr)
    qpath = os.path.join(out_dir, "market__quotes.json")
    json.dump({"asOf": now, "q": quotes}, open(qpath, "w"))
    manifest.append({"collection": "market", "doc_id": "quotes", "file": qpath})

    for cid, c in calcs.items():
        t = str(c.get("ticker") or "").upper()
        if not t:
            continue
        tk = yf.Ticker(t)
        spot = (quotes.get(t) or {}).get("px")
        if spot is None:
            continue
        doc = {"asOf": now, "ticker": t, "spot": spot, "expiry": None, "c": [], "p": [], "pre": None, "back": None}
        try:
            listed = list(tk.options)
        except Exception:
            listed = []
        exp = c.get("expiry")
        if exp and exp in listed:
            ch = tk.option_chain(exp)
            doc["expiry"] = exp
            doc["c"] = chain_rows(ch.calls, spot * 0.75, spot * 1.25)
            doc["p"] = chain_rows(ch.puts, spot * 0.75, spot * 1.25)
            pre = c.get("preExpiry")
            if pre and pre in listed:
                doc["pre"] = atm_straddle(tk, pre, spot)
            back = c.get("backExpiry")
            if back and back in listed:
                bch = tk.option_chain(back)
                doc["back"] = {"expiry": back, "c": chain_rows(bch.calls, spot * 0.9, spot * 1.1),
                               "p": chain_rows(bch.puts, spot * 0.9, spot * 1.1)}
        elif exp:
            doc["note"] = "No listed expiry " + exp + " for " + t
        else:
            doc["note"] = "No options expiry set" if listed else "No listed options for " + t
        cpath = os.path.join(out_dir, "chains__" + cid + ".json")
        json.dump(doc, open(cpath, "w"))
        manifest.append({"collection": "chains", "doc_id": cid, "file": cpath})

    print(json.dumps(manifest))


if __name__ == "__main__":
    main()
