# Career board

A small static site for a senior strategy job search (Associate Director / Principal roles at consulting firms, energy and climate consultancies, and in-house strategy or BD teams; Delhi NCR, Bengaluru or abroad). No backend and no accounts. Adapted from a sibling's job-tracker repo.

| Page | What it does |
|---|---|
| **Kanban** (`site/index.html`) | Backlog / This week / Doing / Waiting / Done, with labels, due dates, drag and drop and a 3-card limit on Doing. Starter cards cover referrals, headhunters, firm research, case prep and interview stories. |
| **Jobs** (`site/jobs.html`) | Roles from the twice-daily feed plus roles you add by hand, with a fit score and a status (Saved / Referral asked / Applied / Interview / Offer / Skip / Stale). A **Target firms** panel lists 38 firms with careers, Google and LinkedIn links and how many of your contacts work there. Each role has a **Draft a message** link. |
| **People** (`site/people.html`) | Contacts and referrals: how you know them, stage, last contact, follow-up date, the role it is about. Follow-ups that are due show in red. |
| **Messages** (`site/messages.html`) | Cover note, referral ask, note to a partner, headhunter note, follow-up and thank-you, built from your baseline resume and the posting. Offline templates, or Claude with your own API key. **Log as sent** updates the person on the People page. |
| **Resume** (`site/resume.html`) | Pick a baseline (Consulting or In-house strategy) and a role, see the keyword match, build a tailored one-page resume and download the PDF. Offline mode only reorders and trims; Claude mode rewrites wording. Both are checked for numbers or skills that are not in your baseline. |

Your data (board, statuses, roles you add, people, baselines, API key) is stored **in your browser**. Use Export / Import to move it between devices, or turn on Sheet sync.

## Privacy: what is public and what is not
- Only the `site/` folder is published. It holds no personal details; the workflow refuses to publish if your phone number or email turns up in it.
- `resumes/` (your two baselines) and `sheet-sync/` stay in this private repository. If you ever make the repository public, move `resumes/` somewhere private first.
- The published site has `noindex` set, but anyone with the link can open it. They see the code, the job feed and the firm list, not your data, which lives in your browser.

## Turn it on (once)
1. **Settings → Pages → Source: GitHub Actions.** Publishing Pages from a **private** repository needs a paid GitHub plan (Pro, Team or Enterprise). On the free plan, either run it locally (below), or keep the code in this private repo and publish only `site/` from a separate public repo.
2. **Actions → Refresh job feed and deploy site → Run workflow.** The first run reports which feed sources work (see "Feed sources and status" on the Jobs page).
3. On each device, open the **Resume** page and click **Import baseline file** for `resumes/baseline-consulting.json` and `resumes/baseline-inhouse.json`. (On a phone, download the two files from GitHub first.)
4. Optional: **Sheet sync**, see [`sheet-sync/README.md`](sheet-sync/README.md).
5. Optional: **Claude mode**. On the Resume page, open "Optional: rewrite with Claude" and paste an API key from console.anthropic.com. It is stored in that browser only. Tick "Use Claude when building" for resumes, and on the Messages page tick "Use Claude for messages".
6. iPhone: open the site in Safari, then **Share → Add to Home Screen**.

## How the job feed works
`scripts/fetch_jobs.py` reads the public job boards in `scripts/job_sources.json` (Workday, Greenhouse, Lever, Ashby). It keeps senior strategy titles, scores them, merges them with `curated-jobs.csv`, and writes `site/data/jobs.json` and `site/data/jds.json`. The GitHub Action runs it at about 02:10 and 08:10 IST, commits the result and redeploys. GitHub often starts scheduled runs late.

- **Fit score** (0 to 100): seniority (AD / Principal / Director / Associate Partner / Head / Chief of Staff +25, manager level +8, partner level −5), location (Delhi NCR or Bengaluru +25, Gulf / Singapore / London +18, rest of India +10), sector in the title (energy, climate, industrials +12) and dream firm (+10). Analyst, Associate, Consultant and intern titles are dropped, as are technical and support functions.
- **Live sources (tested Dec 2026):** Baringa (energy consulting), Climate Impact X (Singapore), Rondo Energy (Dubai BD), Watershed and Sylvera (London), Fervo Energy and Form Energy (US), and for India Paytm, Meesho, InMobi and CRED (corporate development, strategy and partnerships; not energy). About 55 roles a run, only a handful in India: Indian energy companies and consulting firms do not publish a readable feed. For India, use the search builder at the top of the Jobs page and add what you find with + Add a role. The Jobs page lists any source that stops working.
- **Workday sites are out.** Shell, bp, ICF, ERM, Wood Mackenzie, Hitachi Energy, Schneider Electric and Oliver Wyman's Workday careers sites sit behind a Cloudflare security check that turns away automated readers, so the script cannot read them. Check them from the Target firms panel. The Workday reader is still in the script in case a firm's site allows it.
- **Broader roles:** the feed also keeps other senior roles at these companies (manager to director level, not engineering, sales, HR, finance or legal). They are hidden until you tick **Broader roles**, and score 15 points lower.
- **Search job sites:** pick a role (16 presets or your own keywords), places (Delhi NCR, Gurugram, Noida, Bengaluru, Mumbai, Pune, Hyderabad, all India, Dubai, Abu Dhabi, Riyadh, Doha, Singapore, London, remote) and sites (LinkedIn, Naukri, iimjobs, Indeed, foundit, Instahyre, Bayt / GulfTalent / Naukrigulf, eFinancialCareers, Google Jobs, company careers sites through Google, Climatebase, Glassdoor). Your choices are remembered in the browser.
- **Search a company's own job board:** type any company on Greenhouse, Lever or Ashby (or paste one of its job links) to see its open roles, add one in a click, or **Follow** the board so its senior roles join the table each time you open the page (kept in that browser; to share across devices, add the board to `scripts/job_sources.json`).
- **Fill in from link:** in + Add a role, a Greenhouse, Lever or Ashby link fills in the role, place and full description. For other sites it fills in what the link shows.
- **Most target firms have no public feed** (McKinsey, BCG, Bain, Kearney and most Indian groups). Use the Target firms panel each week. Add roles in the browser with **+ Add a role**, or in `curated-jobs.csv` to make them show on every device. Columns: `#,Company,Role,Type,Location,Link,Status,Note`, where Type is `consult`, `energy` or `inhouse`.
- **Firms and tiers** are in `site/data/firms.json`. Set `"tier": "dream"` on your top choices.

## Run it locally
```bash
python3 scripts/test_fetch_jobs.py     # offline tests (feed script)
node scripts/test_js.js                # offline tests (resume checker, resume builder, messages)
python3 scripts/fetch_jobs.py          # refresh the feed (needs internet)
cd site && python3 -m http.server      # open http://localhost:8000
```
