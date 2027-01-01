"""Collect examples of recurring promotions for the local phrase model."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
out = Path(sys.argv[2])

def rows(name):
    with (root / "data" / f"{name}.jsonl").open() as f:
        for line in f:
            if line.strip():
                yield json.loads(line)

# Label only repeated promotional formats examined in the development sample.
# The learner does not receive author identities or these expressions.
def family(text):
    c = text.casefold()
    if c.count("kensbookinfo.blogspot.com/") >= 10:
        return "aggregator"
    if c.count("https://") >= 2 and "telegram" in c and any(
        name in c for name in ("telenhanh.com/", "tg-ff.com/", "tatabutg.com/", "estafettg.com/")
    ):
        return "download-" + next(host for host in ("telenhanh.com", "tg-ff.com", "tatabutg.com", "estafettg.com") if host + "/" in c)
    if "payhip.com/" in c and "btc" in c and ("bots" in c or "delivery" in c):
        return "paid-bots"
    if "mtg-arbitrage-desk.loca.lt/" in c and any(x in c for x in ("btc", "demo", "pay after", "build")):
        return "services"
    if "dubclub.win/" in c and re.search(r'plays?|potds?|picks|trial|card|sportsbetting',c):
        return "sports"
    if "紫薇联盟" in c and "握手" in c and "点位" in c:
        return "handshake"
    if "gumroad. apps de negocio" in c and "http" in c:
        return "resale"
    if "n4ked.net/" in c and "#nsfw" in c and "views" in c:
        return "clip"
    if "#nsfw" in c and c.count("://") >= 5 and "【" in c and ("cdn.sshs.rip/" in c or "yt4.googleusercontent.com/" in c):
        return "gallery"
    if "invinoveritas" in c and "api.babyblueviper.com" in c and ("if you" in c or "free registration" in c):
        return "outreach"
    if "none-hierarchy-immediate-dale.trycloudflare.com" in c and ("invoice" in c or "self-hosted" in c):
        return "invoicing"
    if "yesodi.com" in c and ("founder" in c or "networking" in c or "b2b" in c):
        return "partners"
    if "playguides2026.mataroa.blog/" in c and "spotlight" in c:
        return "gambling"
    if "escrow-first" in c and "usdc" in c and "disclosed ai" in c:
        return "contract"
    if "earningenterprises.com/" in c:
        return "affiliate"
    return None

if __name__ == "__main__":
    seen = {e["id"] for name in ("current", "current-replies", "following", "threads", "ranked",
            "reviewed", "final-review", "window-review", "holdout-review", "notes") for e in rows(name)}
    counts = Counter()
    with (out / "data" / "campaigns.jsonl").open("w") as f:
        for name in ("public", "history", "topics", "audit", "extra", "fresh", "check", "benchmark"):
            for event in rows(name):
                if event["id"] in seen:
                    continue
                seen.add(event["id"])
                group = family(event["content"])
                if group:
                    counts[group] += 1
                    f.write(json.dumps(dict(id=event["id"], content=event["content"], family=group),
                                       ensure_ascii=False) + "\n")
    print(counts, sum(counts.values()))
