#!/usr/bin/env python3
"""Refresh site/data/jobs.json for the job tracker page.

Reads public job feeds (Workday, Greenhouse, Lever, Ashby) listed in scripts/job_sources.json,
keeps senior strategy roles (Associate Director / Principal and near it) at consulting firms,
energy consultancies and in-house strategy / BD teams, merges them with the hand-kept list
(curated-jobs.csv) and writes the result. Standard library only.

    python3 scripts/fetch_jobs.py              # live refresh
    python3 scripts/fetch_jobs.py --no-network # rebuild from the curated list only (keeps old live jobs)

LinkedIn: with APIFY_TOKEN set (a GitHub Actions secret), the searches under "linkedin" in
job_sources.json run once a day through an Apify LinkedIn jobs scraper. Without it they are skipped.
"""
import csv, html as _html, json, os, re, sys, urllib.request, urllib.parse, urllib.error
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "jobs.json"
JDS_OUT = ROOT / "site" / "data" / "jds.json"
SOURCES = ROOT / "scripts" / "job_sources.json"
SHORTLIST = ROOT / "curated-jobs.csv"
JD_MAX = 7000
UA = "career-board-job-feed/1.0 (personal job tracker)"
KEEP_CLOSED_DAYS = 10
WORKDAY_PAGES = 5          # 20 postings a page, per search term
LINKEDIN_EVERY_HOURS = 20  # the feed runs twice a day; LinkedIn searches run once (they cost per result)
LINKEDIN_KEEP_DAYS = 21    # LinkedIn has no "still open" check here: a role drops off this long after it was last found
WORKDAY_DETAILS = 40       # descriptions fetched per Workday board (only for roles that pass the title filter)

TYPES = ("consult", "energy", "inhouse")

# ---- seniority. 'target' = what he is after; 'near' = one step below, still shown; 'above' = partner / C-level.
LVL_TARGET = re.compile(r"associate director|associate partner|\bprincipal\b|\bdirector\b|vice president|\bvp\b|\bavp\b|head of|\bhead\b|general manager|chief of staff|expert partner", re.I)
LVL_ABOVE = re.compile(r"\bpartner\b|managing director|\bsvp\b|\bevp\b|senior vice president|executive vice president|chief (?!of staff)\w+ officer|\bceo\b|\bcfo\b|\bcoo\b|\bcso\b", re.I)
LVL_NEAR = re.compile(r"senior manager|engagement manager|project leader|case team leader|\bmanager\b|\blead\b", re.I)
LVL_JUNIOR = re.compile(r"\brepresentative\b|\bintern(ship)?\b|\bgraduate\b|\btrainee\b|\bapprentice\b|\bjunior\b|\banalyst\b|\bassociate\b|\bconsultant\b|\bexecutive\b|\bcoordinator\b|\bspecialist\b|\bassistant\b|\bfellow\b", re.I)

# ---- function. Roles at consulting firms that are not client-facing strategy work, and anything technical.
NOT_STRATEGY = re.compile(r"engineer|developer|software|programmer|\bit\b|information technology|cyber|security|devops|data scientist|machine learning|"
                          r"recruit|talent acquisition|human resources|\bhr\b|people partner|payroll|accountant|accounting|tax\b|audit|treasury|"
                          r"legal|counsel|paralegal|compliance officer|marketing|communications|brand|designer|graphic|visual|editor|writer|"
                          r"administrative|receptionist|facilities|office manager|executive assistant|knowledge|librarian|"
                          r"sales executive|account executive|inside sales|customer success|customer service|technician|operator|driver|warehouse|"
                          r"plant|maintenance|electrical|mechanical|civil|safety|hse|drilling|geolog|process engineer|lab\b|laboratory|"
                          r"supply chain|sourcing|procurement|planner|scheduler|land\b|contracts|strategic finance|fp&a|payable|receivable|data advisor|"
                          r"representative|\bsdr\b|\bbdr\b|account manager|sales manager|sales operations|campaign|content\b|traffic|affiliates|product manag|program management|programme management|analytics lead|billing|business partner|incident|architect|business analyst|operations lead|food & beverage|\bf&b\b|hospital|clinical|investment banking|survey|product owner", re.I)
STRAT_WORDS = re.compile(r"strategy|strategist|strategic (planning|initiatives|partnerships|projects|growth)|corporate development|business development|\bbd\b|m&a|mergers|acquisitions|chief of staff|growth strategy|head of growth|transformation|"
                         r"commercial|new business|new energ|investment|portfolio|ventures?|partnerships?|market development|business planning|"
                         r"decarboni[sz]ation|energy transition|sustainability|value creation|consult|advisory", re.I)
SECTOR = re.compile(r"energy|power|utilit|oil|gas\b|lng|renewable|solar|wind|hydrogen|climate|sustainab|decarboni|net[ -]zero|carbon|esg|"
                    r"metal|mining|steel|alumin|chemical|industrial|manufactur|infrastructure|cleantech|transition|battery|storage|mobility|\bev\b|natural resources", re.I)

NCR = re.compile(r"gurgaon|gurugram|noida|new delhi|delhi|\bncr\b|faridabad", re.I)
BLR = re.compile(r"bengaluru|bangalore", re.I)
INDIA = re.compile(r"india|mumbai|pune|hyderabad|chennai|kolkata|ahmedabad|kochi|jaipur|chandigarh|vadodara|lucknow|ludhiana|guntur|vellore|bihar|patna|indore|bhopal|nagpur|surat|coimbatore|visakhapatnam|vizag|bhubaneswar|goa|thiruvananthapuram|trivandrum|mysuru|mysore|kerala|karnataka|maharashtra|tamil nadu|gujarat|punjab|uttar pradesh|rajasthan|telangana|haryana|andhra|odisha|madhya pradesh|west bengal|dehradun|kanpur|raipur|ranchi|guwahati|\bind\b", re.I)
HUBS = re.compile(r"dubai|abu dhabi|\buae\b|united arab emirates|riyadh|jeddah|dammam|saudi|\bksa\b|doha|qatar|singapore|london|united kingdom|\buk\b", re.I)
REMOTE_WORDS = re.compile(r"remote|anywhere|distributed|global|worldwide|work from home|wfh", re.I)


def level_of(title):
    """target | near | above | junior | unknown."""
    t = re.sub(r"cfo advisory|ceo office", " ", title or "", flags=re.I)
    if re.search(r"associate partner|expert partner|chief of staff", t, re.I):
        return "target"
    m = re.search(r"(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:\+\s*)?(?:yrs|years)", t, re.I)
    if m and int(m.group(2)) < 8:  # the title itself says the role is for fewer than 8 years
        return "junior"
    if re.search(r"(assistant|asst\.?) (program |project |product )?manager|associate manager|deputy manager|\bapm\b", t, re.I):
        return "junior"
    if LVL_ABOVE.search(t):
        return "above"
    if LVL_TARGET.search(t):
        return "target"
    if LVL_NEAR.search(t):
        return "near"
    if LVL_JUNIOR.search(t):
        return "junior"
    return "unknown"


def classify(title, kind):
    """Return the category (the board's type) if the title is a senior strategy role worth showing, else None."""
    t = title or ""
    if NOT_STRATEGY.search(t):
        return None
    lvl = level_of(t)
    if lvl == "junior":
        return None
    if kind == "inhouse" and not STRAT_WORDS.search(t):
        return None
    if kind in ("consult", "energy") and lvl == "unknown" and not STRAT_WORDS.search(t):
        return None
    return kind if kind in TYPES else "other"


def region_of(location):
    """ncr | blr | india | hub (Gulf, Singapore, London) | remote | abroad | unknown."""
    loc = location or ""
    if NCR.search(loc):
        return "ncr"
    if BLR.search(loc):
        return "blr"
    if INDIA.search(loc):
        return "india"
    if HUBS.search(loc):
        return "hub"
    if REMOTE_WORDS.search(loc):
        rest = re.sub(r"[()\-,/&|]+", " ", REMOTE_WORDS.sub(" ", loc)).strip()
        return "remote" if not rest or re.fullmatch(r"(apac|asia|asia pacific|emea|middle east|\s)+", rest, re.I) else "abroad"
    return "abroad" if loc.strip() else "unknown"


def score(job, tier=""):
    s = 35
    s += {"target": 25, "near": 8, "above": -5, "unknown": 0}.get(job.get("level", "unknown"), 0)
    s += {"ncr": 25, "blr": 25, "india": 10, "hub": 18, "remote": 6, "abroad": -5, "unknown": 0}.get(job["region"], 0)
    if SECTOR.search(job["title"]):
        s += 12
    elif job["category"] == "inhouse":  # in-house boards are energy / climate companies; consultancies must say the sector
        s += 8
    if tier == "dream":
        s += 10
    return max(0, min(100, s))


def http_json(url, timeout=25, body=None, headers=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"User-Agent": UA, "Accept": "application/json", **(headers or {})}
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def iso(v):
    """Best-effort conversion of a feed date (ISO string or epoch millis) to ISO-8601, else ''."""
    if v in (None, ""):
        return ""
    try:
        if isinstance(v, (int, float)):
            return datetime.fromtimestamp(v / 1000, timezone.utc).isoformat(timespec="seconds")
        return str(v)
    except Exception:
        return ""


def html_to_text(v):
    """Turn a feed's description (HTML, possibly escaped) into plain text with line breaks."""
    t = _html.unescape(str(v or ""))
    t = re.sub(r"(?i)<\s*(br|/p|/div|/li|/h\d|/ul|/ol|/tr)\s*/?>", "\n", t)
    t = re.sub(r"(?i)<\s*li[^>]*>", "- ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = _html.unescape(t).replace("\xa0", " ")
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\s*\n\s*", "\n", t)
    return t.strip()


# ---- per-ATS parsers: each returns a list of {id,title,location,url,posted,desc}
def parse_greenhouse(d):
    return [{"id": str(j["id"]), "title": j.get("title", ""), "location": (j.get("location") or {}).get("name", ""),
             "url": j.get("absolute_url", ""), "posted": iso(j.get("updated_at")), "desc": html_to_text(j.get("content"))} for j in d.get("jobs", [])]


def lever_desc(j):
    parts = [j.get("descriptionPlain") or html_to_text(j.get("description"))]
    for L in j.get("lists") or []:
        parts.append((L.get("text") or "") + "\n" + html_to_text(L.get("content")))
    parts.append(j.get("additionalPlain") or html_to_text(j.get("additional")))
    return "\n".join(p for p in parts if p).strip()


def parse_lever(d):
    out = []
    for j in d if isinstance(d, list) else []:
        cats = j.get("categories") or {}
        loc = cats.get("location") or ""
        if j.get("workplaceType") == "remote" and "remote" not in loc.lower():
            loc = (loc + " (Remote)").strip()
        out.append({"id": str(j.get("id")), "title": j.get("text", ""), "location": loc,
                    "url": j.get("hostedUrl", ""), "posted": iso(j.get("createdAt")), "desc": lever_desc(j)})
    return out


def parse_ashby(d):
    out = []
    for j in d.get("jobs", []):
        loc = j.get("location") or ""
        if j.get("isRemote") and "remote" not in loc.lower():
            loc = (loc + " (Remote)").strip()
        out.append({"id": str(j.get("id")), "title": j.get("title", ""), "location": loc,
                    "url": j.get("jobUrl", ""), "posted": iso(j.get("publishedAt")),
                    "desc": j.get("descriptionPlain") or html_to_text(j.get("descriptionHtml"))})
    return out


def workday_posted(text, now):
    """'Posted Today' / 'Posted Yesterday' / 'Posted 3 Days Ago' / 'Posted 30+ Days Ago' -> ISO date, else ''."""
    t = (text or "").lower()
    if "today" in t:
        d = 0
    elif "yesterday" in t:
        d = 1
    else:
        m = re.search(r"(\d+)\+?\s*days?", t)
        if not m:
            return ""
        d = int(m.group(1))
    return (now - timedelta(days=d)).date().isoformat()


def parse_workday_list(d, host, site, now):
    out = []
    for j in d.get("jobPostings", []) or []:
        path = j.get("externalPath") or ""
        if not path:
            continue
        out.append({"id": path.rsplit("_", 1)[-1] if "_" in path else path, "title": j.get("title", ""),
                    "location": j.get("locationsText", ""), "url": f"https://{host}/en-US/{site}{path}",
                    "posted": workday_posted(j.get("postedOn"), now), "desc": "", "_path": path})
    return out


def apply_workday_detail(r, d):
    """Fill location and description from a Workday job detail response."""
    info = (d or {}).get("jobPostingInfo") or {}
    locs = [info.get("location") or ""] + list(info.get("additionalLocations") or [])
    loc = "; ".join(x for x in locs if x)
    if loc:
        r["location"] = loc
    r["desc"] = html_to_text(info.get("jobDescription"))
    if info.get("startDate"):
        r["posted"] = str(info["startDate"])[:10]
    if info.get("externalUrl"):
        r["url"] = info["externalUrl"]
    return r


def fetch_workday(b, now):
    host, tenant, site = b["host"], b["tenant"], b["site"]
    base = f"https://{host}/wday/cxs/{tenant}/{site}"
    seen, raw = set(), []
    for q in b.get("search") or ["strategy", "business development"]:
        for page in range(WORKDAY_PAGES):
            d = http_json(base + "/jobs", body={"appliedFacets": {}, "limit": 20, "offset": page * 20, "searchText": q})
            got = parse_workday_list(d, host, site, now)
            for r in got:
                if r["_path"] not in seen:
                    seen.add(r["_path"])
                    raw.append(r)
            if len(got) < 20:
                break
    kind = b.get("type", "")
    keep = [r for r in raw if classify(r["title"], kind)]
    for r in keep[:WORKDAY_DETAILS]:
        try:
            apply_workday_detail(r, http_json(base + r["_path"]))
        except Exception:
            pass  # keep the list entry without a description
    return keep


# ---- LinkedIn through Apify (valig/linkedin-jobs-scraper: public job search, no LinkedIn login)
def parse_linkedin(items):
    out = []
    for j in items or []:
        if not j.get("title") or not j.get("url"):
            continue
        desc = html_to_text(j.get("descriptionHtml") or "") or (j.get("description") or "")
        out.append({"id": str(j.get("id") or j["url"]), "title": j["title"].strip(), "location": j.get("location") or "",
                    "url": j["url"].split("?")[0], "posted": iso(j.get("postedDate")), "desc": desc,
                    "company": (j.get("companyName") or "").strip(), "li_level": j.get("experienceLevel") or ""})
    return out


def linkedin_kind(company, title, firm_types):
    t = firm_types.get(company.lower())
    if t:
        return t
    if re.search(r"consult|advisory|advisors|partners\b|\bllp\b", company, re.I) or re.search(r"\bconsult", title, re.I):
        return "consult"
    return "inhouse"


def fetch_linkedin(cfg, token, firm_types, tiers, now):
    """Run each search through the Apify actor; returns (jobs, status rows)."""
    actor = cfg.get("actor", "valig~linkedin-jobs-scraper")
    limit = int(cfg.get("limit", 25))
    jobs, status, seen = [], [], set()
    for s in cfg.get("searches", []):
        name = f"LinkedIn: {s['keywords']}, {s['location']}"
        st = {"name": name, "ats": "linkedin", "status": "ok", "count": 0, "error": ""}
        body = {"keywords": s["keywords"], "location": s["location"], "datePosted": cfg.get("datePosted", "r86400"), "limit": limit,
                "titleExclude": cfg.get("titleExclude", []), "urlParam": [{"key": k, "value": v} for k, v in cfg.get("urlParam", {}).items()]}
        url = f"https://api.apify.com/v2/acts/{actor}/run-sync-get-dataset-items?timeout=240&maxItems={limit}"
        try:
            raw = parse_linkedin(http_json(url, timeout=300, body=body, headers={"Authorization": f"Bearer {token}"}))
            for r in raw:
                if r["id"] in seen:
                    continue
                seen.add(r["id"])
                kind = linkedin_kind(r["company"], r["title"], firm_types)
                for j in build([r], r["company"] or "Unknown", "linkedin", kind, tiers.get(r["company"].lower(), ""), now):
                    j["id"] = f"linkedin:{r['id']}"
                    jobs.append(j)
                    st["count"] += 1
        except urllib.error.HTTPError as e:
            st.update(status="error", error=f"HTTP {e.code} from Apify (check the APIFY_TOKEN secret and your Apify credit)")
        except Exception as e:
            st.update(status="error", error=f"{type(e).__name__}: {e}"[:160])
        status.append(st)
    return jobs, status


ATS = {
    "greenhouse": (lambda t: f"https://boards-api.greenhouse.io/v1/boards/{t}/jobs?content=true", parse_greenhouse),
    "lever": (lambda t: f"https://api.lever.co/v0/postings/{t}?mode=json", parse_lever),
    "ashby": (lambda t: f"https://api.ashbyhq.com/posting-api/job-board/{t}", parse_ashby),
}


WIDE_OUT = re.compile(r"engineer|developer|devops|\bdba\b|data scien|machine learning|\bml\b|\bai\b engineer|security|investigation|\bhr\b|hrbp|human resources|people partner|talent|recruit|"
                      r"compensation|payroll|industrial relations|legal|counsel|compliance|regulatory|\btax|accounting|audit|reporting|controller|treasury|credit|risk|collection|"
                      r"\bkam\b|key account|account manag|account director|sales|marketing|brand|copy|design|product manager|product marketing|\bpm\b|"
                      r"finance|fne|fulfil|last mile|logistics|warehouse|transportation|facilit|workspace|executive assistant|trainer|production|"
                      r"customer|support|service desk|it manager|qa\b|quality assurance|test|technician|field|site manager|plant|construction|drilling|geolog|scientist|"
                      r"billing|incident|architect|technical|supply|procurement|purchase|sourcing|category manager|hotel|campaign|affiliate|employee relations|\bvp, people|quality|"
                      r"commissioning|maintenance|safety|ehs|hse|electrical|mechanical|permitting|interconnection|program management|programme management|project manag", re.I)


def wide_ok(title):
    """Broader net, shown only when asked for: senior roles that are not plainly another function
    (engineering, sales, HR, finance, legal, operations on the ground)."""
    t = title or ""
    return level_of(t) in ("target", "near") and not WIDE_OUT.search(t)


def build(raw, company, ats, kind, tier, now):
    """Filter raw postings to target roles and attach category, level, region and fit score.
    Senior roles outside strategy are kept too, marked wide, with a lower score."""
    jobs = []
    for r in raw:
        cat = classify(r["title"], kind)
        wide = False
        if not cat:
            if not wide_ok(r["title"]):
                continue
            cat, wide = (kind if kind in TYPES else "other"), True
        j = {"id": f"{ats}:{company}:{r['id']}".lower().replace(" ", "-"), "company": company, "title": r["title"],
             "location": r["location"], "region": region_of(r["location"]), "category": cat, "level": level_of(r["title"]),
             "url": r["url"], "posted": r["posted"], "source": ats, "curated": False, "_desc": (r.get("desc") or "")[:JD_MAX]}
        j["score"] = score(j, tier)
        if wide:
            j["wide"] = True
            j["score"] = max(0, j["score"] - 15)
        jobs.append(j)
    return jobs


def load_shortlist(tiers):
    """Roles kept by hand in curated-jobs.csv (columns: #,Company,Role,Type,Location,Link,Status,Note)."""
    jobs = []
    if not SHORTLIST.exists():
        return jobs
    with open(SHORTLIST, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if not (r.get("Company") or "").strip() or not (r.get("Role") or "").strip():
                continue
            title, kind = r["Role"].strip(), (r.get("Type") or "consult").strip().lower()
            loc = r.get("Location", "")
            j = {"id": f"shortlist:{r['#']}", "company": r["Company"].strip(), "title": title, "location": loc,
                 "region": region_of(loc), "category": kind if kind in TYPES else "other", "level": level_of(title),
                 "url": r.get("Link", ""), "posted": "", "source": "shortlist", "curated": True,
                 "note": " · ".join(x for x in [f"#{r['#']}", r.get("Status", ""), r.get("Note", "")] if x)}
            j["score"] = score(j, tiers.get(j["company"].lower(), ""))
            jobs.append(j)
    return jobs


def merge(old_jobs, fresh, healthy_companies, now):
    """Keep first_seen for roles we've seen; mark roles that vanished from a feed that answered as closed."""
    old = {j["id"]: j for j in old_jobs}
    out, seen = {}, set()
    for j in fresh:
        prev = old.get(j["id"], {})
        j["first_seen"] = prev.get("first_seen") or now.isoformat(timespec="seconds")
        j["last_seen"] = now.isoformat(timespec="seconds")
        seen.add(j["id"])
        out[j["id"]] = j
    for jid, j in old.items():
        if jid in seen or j.get("curated"):
            continue
        if j.get("source") == "linkedin":
            last = j.get("last_seen") or j.get("first_seen")
            if last and now - datetime.fromisoformat(last) > timedelta(days=LINKEDIN_KEEP_DAYS):
                continue
            out[jid] = j
            continue
        if j.get("company") in healthy_companies:  # that company's feed answered and the role is gone -> closed
            j.setdefault("closed_on", now.date().isoformat())
        closed = j.get("closed_on")
        if closed and (now.date() - datetime.fromisoformat(closed).date()) > timedelta(days=KEEP_CLOSED_DAYS):
            continue
        out[jid] = j
    return sorted(out.values(), key=lambda j: (-j.get("score", 0), j["company"], j["title"]))


def firm_tiers():
    """name (lower case) -> tier, from site/data/firms.json, so hand-kept roles get the dream bonus too."""
    p = ROOT / "site" / "data" / "firms.json"
    try:
        firms = json.loads(p.read_text(encoding="utf-8")).get("firms", [])
    except Exception:
        return {}
    out = {}
    for f in firms:
        for n in (f.get("name"), f.get("short")):
            if n:
                out[n.lower()] = f.get("tier", "")
    return out


def firm_types():
    """name (lower case) -> consult | energy | inhouse, from site/data/firms.json."""
    try:
        firms = json.loads((ROOT / "site" / "data" / "firms.json").read_text(encoding="utf-8")).get("firms", [])
    except Exception:
        return {}
    return {n.lower(): f.get("type", "") for f in firms for n in (f.get("name"), f.get("short")) if n and f.get("type")}


def run_linkedin(cfg, old, fresh, now, argv):
    """LinkedIn searches, at most once every LINKEDIN_EVERY_HOURS. Returns (jobs, status rows, ran_at)."""
    li = cfg.get("linkedin")
    if not li or not li.get("searches"):
        return [], [], old.get("linkedin_ran_at", "")
    token = os.environ.get("APIFY_TOKEN", "").strip()
    if not token:
        return [], [{"name": "LinkedIn (Apify)", "ats": "linkedin", "status": "skipped", "count": 0,
                     "error": "add an APIFY_TOKEN secret in GitHub to turn this on"}], old.get("linkedin_ran_at", "")
    last = old.get("linkedin_ran_at")
    if last and "--linkedin" not in argv and now - datetime.fromisoformat(last) < timedelta(hours=LINKEDIN_EVERY_HOURS):
        return [], [s for s in old.get("sources", []) if s.get("ats") == "linkedin"], last
    jobs, status = fetch_linkedin(li, token, firm_types(), firm_tiers(), now)
    have = {(j["company"].lower(), j["title"].lower()) for j in fresh}
    jobs = [j for j in jobs if (j["company"].lower(), j["title"].lower()) not in have]
    return jobs, status, now.isoformat(timespec="seconds")


def main(argv):
    now = datetime.now(timezone.utc)
    cfg = json.loads(SOURCES.read_text(encoding="utf-8"))
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"jobs": []}
    tiers = firm_tiers()
    fresh, status = [], []
    offline = "--no-network" in argv
    if not offline:
        for b in cfg.get("boards", []):
            name, ats, kind = b["company"], b["ats"], b.get("type", "")
            tier = b.get("tier") or tiers.get(name.lower(), "")
            st = {"name": name, "ats": ats, "status": "ok", "count": 0, "error": ""}
            try:
                if ats == "workday":
                    raw = fetch_workday(b, now)
                else:
                    url, parse = ATS[ats]
                    raw = parse(http_json(url(b["token"])))
                jobs = build(raw, name, ats, kind, tier, now)
                st["count"] = len(jobs)
                fresh += jobs
            except urllib.error.HTTPError as e:
                st.update(status="error", error=f"HTTP {e.code} (check the board details)")
            except Exception as e:  # network, JSON, anything: log and carry on with other boards
                st.update(status="error", error=f"{type(e).__name__}: {e}"[:160])
            status.append(st)
    else:
        status = old.get("sources", [])
        fresh = [j for j in old.get("jobs", []) if not j.get("curated") and not j.get("closed_on")]
    li_ran = old.get("linkedin_ran_at", "")
    if not offline:
        li_jobs, li_status, li_ran = run_linkedin(cfg, old, fresh, now, argv)
        fresh += li_jobs
        status += li_status
    fresh += load_shortlist(tiers)
    healthy = {st["name"] for st in status if st["status"] == "ok"} if not offline else set()
    jds = {}
    for j in fresh:
        d = j.pop("_desc", "")
        if d:
            jds[j["id"]] = d
    merged = merge(old.get("jobs", []), fresh, healthy, now)
    for j in merged:  # old rows get the current rules too
        if not j.get("curated"):
            j["region"] = region_of(j.get("location", ""))
    # Descriptions live in their own file (only roles in his locations, to keep the page light).
    old_jds = json.loads(JDS_OUT.read_text(encoding="utf-8")).get("jds", {}) if JDS_OUT.exists() else {}
    keep = {j["id"] for j in merged if j.get("region") in ("ncr", "blr", "india", "hub", "remote") and not j.get("closed_on")}
    all_jds = {k: v for k, v in {**old_jds, **jds}.items() if k in keep}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    JDS_OUT.write_text(json.dumps({"generated_at": now.isoformat(timespec="seconds"), "jds": all_jds}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    OUT.write_text(json.dumps({"generated_at": now.isoformat(timespec="seconds"), "linkedin_ran_at": li_ran, "sources": status, "jobs": merged}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    bad = [s for s in status if s["status"] == "error"]
    print(f"{len(merged)} roles written; {len(status) - len(bad)} feeds ok, {len(bad)} failed")
    for s in bad:
        print(f"  FAILED {s['name']} ({s['ats']}): {s['error']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
