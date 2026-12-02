"""Refresh only the public benchmark data embedded in an Atlas HTML file."""
import argparse
import csv
import io
import json
import math
import re
import statistics
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, time, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile
import time as clock
from zoneinfo import ZoneInfo

MARKER = re.compile(r'(<script id="atlas-benchmark-data" type="application/json">)(.*?)(</script>)', re.S)

def fetch(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=20) as response:
                return response.read().decode("utf-8-sig")
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 2:
                raise
            try:
                delay = float(error.headers.get("Retry-After", "6"))
            except ValueError:
                delay = 6
            if delay > 20:
                raise
            clock.sleep(max(1, delay) + 0.2)
    raise RuntimeError("Fetch retry exhausted")

def fred(series, through):
    query = urllib.parse.urlencode({"id":series,"cosd":through-timedelta(days=42),"coed":through})
    rows = csv.DictReader(io.StringIO(fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?"+query)))
    if not rows.fieldnames or series not in rows.fieldnames:
        raise ValueError(f"Source response lacks the expected FRED series {series}")
    points = {}
    for row in rows:
        stamp = row.get("observation_date") or row.get("DATE")
        if not stamp or not date.fromisoformat(stamp) <= through:
            continue
        try:
            amount = float(row[series])
        except (ValueError, TypeError):
            continue
        if math.isfinite(amount):
            points[stamp] = amount
    return sorted(points.items())[-20:], "U.S. EIA via FRED"

def power(zone, timezone, through):
    query = urllib.parse.urlencode({"bzn":zone,"start":through-timedelta(days=20),"end":through})
    raw = json.loads(fetch("https://api.energy-charts.info/price?"+query))
    if raw["unit"].replace(" ","") != "EUR/MWh":
        raise ValueError("Unexpected electricity price unit")
    tz = ZoneInfo(timezone)
    raw_points = sorted(zip(raw["unix_seconds"],raw["price"],strict=True))
    gaps = [b[0]-a[0] for a,b in zip(raw_points,raw_points[1:]) if b[0]>a[0]]
    if not gaps:
        raise ValueError("Insufficient intervals")
    nominal = min(3600, int(statistics.median(gaps)))
    grouped = {}
    for i,(stamp,value) in enumerate(raw_points):
        if value is None or not math.isfinite(value):
            continue
        following = raw_points[i+1][0] if i+1<len(raw_points) else stamp+nominal
        gap = following-stamp
        if not 0<gap<=3600:
            continue
        day = datetime.fromtimestamp(stamp,tz).date()
        if day > through:
            continue
        day_end = datetime.combine(day+timedelta(days=1),time(),tz).timestamp()
        duration = min(gap,day_end-stamp)
        total, seconds = grouped.get(day,(0,0))
        grouped[day] = (total+value*duration,seconds+duration)
    points = []
    for day,(total,seconds) in sorted(grouped.items()):
        length = (datetime.combine(day+timedelta(days=1),time(),tz).timestamp()
                  - datetime.combine(day,time(),tz).timestamp())
        if seconds == length:
            points.append((day.isoformat(),round(total/seconds,3)))
    return points[-20:], str(raw.get("license_info") or "")[:450]

def sync(row, through):
    series=row["provider"]
    if series not in {"fred","power"}:
        return row, False, None
    try:
        if series=="fred":
            points, attribution=fred(row["series"],through)
        else:
            points, attribution=power(row["series"],row["tz"],through)
        if len(points)<2:
            raise ValueError("Fewer than two valid observations")
        old=row.get("history",[])
        if old and old[-1][0]>points[-1][0]:
            return row, False, None
        normalized=[list(pair) for pair in points]
        if old==normalized and row.get("attribution")==attribution:
            return row,False,None
        return {**row,"history":normalized,"attribution":attribution},True,None
    except Exception as error:
        return row,False,f'{row["id"]}: {error}'

def refresh(file, through):
    text=file.read_text(encoding="utf-8")
    match=MARKER.search(text)
    if not match or len(list(MARKER.finditer(text)))!=1:
        raise ValueError("Expected exactly one Atlas benchmark data block")
    payload=json.loads(match.group(2))
    original=payload["rows"]
    with ThreadPoolExecutor(max_workers=5) as pool:
        jobs={i:pool.submit(sync,row,through) for i,row in enumerate(original) if row["provider"]=="fred"}
        checks=[]
        for i,row in enumerate(original):
            checks.append(jobs[i].result() if i in jobs else sync(row,through))
    rows=[item[0] for item in checks]
    changed=sum(item[1] for item in checks)
    errors=[item[2] for item in checks if item[2]]
    public_count=sum(row["provider"] in {"fred","power"} for row in original)
    if len(errors)==public_count:
        raise RuntimeError("No public feed could be verified: "+", ".join(errors))
    if changed:
        payload["rows"]=rows
        payload["updatedAt"]=datetime.now(ZoneInfo("America/New_York")).isoformat(timespec="minutes")
        block=json.dumps(payload,separators=(",",":"),ensure_ascii=False).replace("<","\\u003c")
        updated=text[:match.start(2)]+block+text[match.end(2):]
        with NamedTemporaryFile(mode="w",encoding="utf-8",dir=file.parent,delete=False) as target:
            target.write(updated)
        Path(target.name).replace(file)
    return {"updated":changed,"withObservations":sum(bool(r.get("history")) for r in rows),
            "publicSeries":public_count,"failures":errors}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html",type=Path)
    parser.add_argument("--through",type=date.fromisoformat,default=datetime.now(ZoneInfo("America/New_York")).date())
    args=parser.parse_args()
    print(json.dumps(refresh(args.html,args.through),ensure_ascii=False))
