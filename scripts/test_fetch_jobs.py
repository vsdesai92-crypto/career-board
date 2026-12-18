"""Offline tests for fetch_jobs.py (no network): python3 scripts/test_fetch_jobs.py"""
import sys, unittest
from datetime import datetime, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_jobs as F

NOW = datetime(2026, 12, 18, tzinfo=timezone.utc)


class T(unittest.TestCase):
    def test_level(self):
        L = F.level_of
        for t in ["Associate Director, Energy Transition", "Principal - Energy & Utilities", "Associate Partner, Sustainability",
                  "Director, Corporate Strategy", "Vice President - Strategy", "Head of Strategy, New Energy", "Chief of Staff to the CEO"]:
            self.assertEqual(L(t), "target", t)
        for t in ["Partner, Energy Practice", "Managing Director", "Chief Strategy Officer", "Senior Vice President, Strategy"]:
            self.assertEqual(L(t), "above", t)
        for t in ["Engagement Manager", "Senior Manager, Strategy", "Strategy Lead, Hydrogen"]:
            self.assertEqual(L(t), "near", t)
        for t in ["Business Analyst", "Associate", "Senior Consultant, Energy", "Strategy Intern"]:
            self.assertEqual(L(t), "junior", t)

    def test_classify(self):
        c = F.classify
        self.assertEqual(c("Associate Director, Energy Transition", "consult"), "consult")
        self.assertEqual(c("Principal Consultant, Decarbonisation", "energy"), "energy")
        self.assertEqual(c("Director, Corporate Strategy", "inhouse"), "inhouse")
        self.assertEqual(c("Head - Business Development, Green Hydrogen", "inhouse"), "inhouse")
        for title, kind in [("Director, Plant Operations", "inhouse"), ("Principal Software Engineer", "consult"),
                            ("Senior Manager, Talent Acquisition", "consult"), ("Associate Director, Marketing", "consult"),
                            ("Business Analyst", "consult"), ("Head of Safety", "inhouse"), ("Director of Finance Operations", "inhouse")]:
            self.assertIsNone(c(title, kind), title)

    def test_region(self):
        r = F.region_of
        self.assertEqual(r("Gurugram, Haryana"), "ncr")
        self.assertEqual(r("New Delhi"), "ncr")
        self.assertEqual(r("Bengaluru, Karnataka, India"), "blr")
        self.assertEqual(r("Mumbai, India"), "india")
        self.assertEqual(r("Lucknow"), "india")
        self.assertEqual(r("Guntur"), "india")
        self.assertEqual(r("Dubai, United Arab Emirates"), "hub")
        self.assertEqual(r("Singapore"), "hub")
        self.assertEqual(r("London, UK"), "hub")
        self.assertEqual(r("Houston, TX"), "abroad")
        self.assertEqual(r("Remote"), "remote")
        self.assertEqual(r("Remote (US)"), "abroad")
        self.assertEqual(r(""), "unknown")

    def test_score_orders_sensibly(self):
        def mk(title, loc, cat="consult"):
            j = {"title": title, "location": loc, "region": F.region_of(loc), "category": cat, "level": F.level_of(title)}
            return F.score(j)
        best = mk("Associate Director, Energy Transition", "Gurugram")
        self.assertGreater(best, mk("Associate Director, Retail", "Gurugram"))
        self.assertGreater(best, mk("Engagement Manager, Energy", "Gurugram"))
        self.assertGreater(best, mk("Associate Director, Energy Transition", "Houston, TX"))
        self.assertGreater(mk("Principal, Energy", "Dubai"), mk("Principal, Energy", "Chicago"))
        self.assertGreater(mk("Director, Energy Networks", "London", "energy"), mk("Director, Financial Services", "London", "energy"))
        for t in ["Billing Team Manager", "Finance Business Partner", "Major Incident and Change Lead", "Strategic Capacity Planner", "Business Development Representative"]:
            self.assertIsNone(F.classify(t, "energy"), t)
        self.assertEqual(F.level_of("Finance Transformation & AI Consultant - CFO Advisory"), "junior")
        self.assertEqual(F.level_of("Assistant Program Manager - Growth"), "junior")
        self.assertEqual(F.level_of("Growth Management - UPI I Exp- 4- 6 Years"), "junior")
        self.assertNotEqual(F.level_of("Growth Management - Growth PML | Experience : 5 -12 yrs"), "junior")
        for t in ["PPSL - Growth Manager - EMI", "Campaign Management- Traffic Management- Growth", "Product Management - UPI Growth"]:
            self.assertIsNone(F.classify(t, "inhouse"), t)
        self.assertEqual(F.classify("Head of Growth Strategy", "inhouse"), "inhouse")
        self.assertEqual(F.level_of("General Manager - Corporate Development"), "target")
        self.assertLessEqual(best, 100)

    def test_workday(self):
        d = {"jobPostings": [{"title": "Strategy Director", "externalPath": "/job/Gurugram/Strategy-Director_R123", "locationsText": "2 Locations", "postedOn": "Posted 3 Days Ago"},
                             {"title": "No path"}]}
        out = F.parse_workday_list(d, "acme.wd3.myworkdayjobs.com", "Careers", NOW)
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["id"], "R123")
        self.assertEqual(out[0]["url"], "https://acme.wd3.myworkdayjobs.com/en-US/Careers/job/Gurugram/Strategy-Director_R123")
        self.assertEqual(out[0]["posted"], "2026-12-15")
        F.apply_workday_detail(out[0], {"jobPostingInfo": {"location": "Gurugram", "additionalLocations": ["Bengaluru"], "jobDescription": "&lt;p&gt;Lead strategy&lt;/p&gt;", "startDate": "2026-12-14"}})
        self.assertEqual(out[0]["location"], "Gurugram; Bengaluru")
        self.assertEqual(out[0]["desc"], "Lead strategy")
        self.assertEqual(out[0]["posted"], "2026-12-14")
        self.assertEqual(F.workday_posted("Posted Today", NOW), "2026-12-18")
        self.assertEqual(F.workday_posted("Posted 30+ Days Ago", NOW), "2026-11-18")
        self.assertEqual(F.workday_posted("", NOW), "")

    def test_parsers(self):
        gh = F.parse_greenhouse({"jobs": [{"id": 1, "title": "Principal", "location": {"name": "Bengaluru"}, "absolute_url": "https://x/1", "updated_at": "2026-12-01T00:00:00Z", "content": "&lt;p&gt;Lead &lt;b&gt;market entry&lt;/b&gt;&lt;/p&gt;"}]})
        self.assertEqual(gh[0]["location"], "Bengaluru")
        self.assertEqual(gh[0]["desc"], "Lead market entry")
        lv = F.parse_lever([{"id": "a", "text": "Director, Strategy", "hostedUrl": "https://l/a", "createdAt": 1764547200000, "categories": {"location": "London"}, "workplaceType": "remote"}])
        self.assertIn("Remote", lv[0]["location"])
        ab = F.parse_ashby({"jobs": [{"id": "z", "title": "Head of Strategy", "location": "Mumbai", "jobUrl": "https://a/z", "isRemote": False, "descriptionPlain": "Plain"}]})
        self.assertEqual(ab[0]["desc"], "Plain")

    def test_build_filters_and_scores(self):
        raw = [{"id": "1", "title": "Associate Director, Energy", "location": "Gurugram", "url": "u", "posted": "", "desc": "x" * 9000},
               {"id": "2", "title": "Business Analyst", "location": "Gurugram", "url": "u", "posted": ""},
               {"id": "3", "title": "Associate Director, Energy", "location": "Houston", "url": "u", "posted": ""}]
        jobs = F.build(raw, "Acme", "greenhouse", "consult", "dream", NOW)
        self.assertEqual([j["id"] for j in jobs], ["greenhouse:acme:1", "greenhouse:acme:3"])
        self.assertGreater(jobs[0]["score"], jobs[1]["score"])
        self.assertEqual(len(jobs[0]["_desc"]), F.JD_MAX)

    def test_broader_roles(self):
        raw = [{"id": "1", "title": "Director - Programmatic Monetization", "location": "Bangalore", "url": "u", "posted": ""},
               {"id": "2", "title": "Engineering Manager - Backend", "location": "Bangalore", "url": "u", "posted": ""},
               {"id": "3", "title": "Head of Corporate Strategy", "location": "Bangalore", "url": "u", "posted": ""},
               {"id": "4", "title": "Assistant Manager - Control Tower", "location": "Bangalore", "url": "u", "posted": ""}]
        jobs = {j["id"].split(":")[-1]: j for j in F.build(raw, "Acme", "lever", "inhouse", "", NOW)}
        self.assertEqual(sorted(jobs), ["1", "3"])
        self.assertTrue(jobs["1"].get("wide"))
        self.assertNotIn("wide", jobs["3"])
        self.assertGreater(jobs["3"]["score"], jobs["1"]["score"])

    def test_linkedin(self):
        items = [{"id": "41", "url": "https://in.linkedin.com/jobs/view/x-41?trk=a", "title": "Associate Director - Strategy", "location": "Gurugram, Haryana, India",
                  "postedDate": "2026-12-18T00:00:00.000Z", "companyName": "Acme Power", "descriptionHtml": "<p>Lead strategy</p><ul><li>Energy</li></ul>"},
                 {"id": "42", "url": "", "title": "No link"}]
        raw = F.parse_linkedin(items)
        self.assertEqual(len(raw), 1)
        self.assertEqual(raw[0]["url"], "https://in.linkedin.com/jobs/view/x-41")
        self.assertIn("Energy", raw[0]["desc"])
        self.assertEqual(F.linkedin_kind("Teneo Advisory", "Director", {}), "consult")
        self.assertEqual(F.linkedin_kind("Acme Power", "Head of Strategy", {}), "inhouse")
        self.assertEqual(F.linkedin_kind("Baringa", "Director", {"baringa": "energy"}), "energy")
        self.assertEqual(F.level_of("Asst. Manager/Manager - Operations"), "junior")

    def test_linkedin_needs_token_and_runs_daily(self):
        import os
        cfg = {"linkedin": {"searches": [{"keywords": "x", "location": "India"}]}}
        os.environ.pop("APIFY_TOKEN", None)
        jobs, st, ran = F.run_linkedin(cfg, {}, [], NOW, [])
        self.assertEqual((jobs, st[0]["status"]), ([], "skipped"))
        os.environ["APIFY_TOKEN"] = "t"
        try:
            old = {"linkedin_ran_at": NOW.isoformat(), "sources": [{"name": "LinkedIn: x", "ats": "linkedin", "status": "ok", "count": 3}]}
            jobs, st, ran = F.run_linkedin(cfg, old, [], NOW, [])   # ran under 20 hours ago: no new run, old status kept
            self.assertEqual((jobs, st[0]["count"], ran), ([], 3, NOW.isoformat()))
        finally:
            os.environ.pop("APIFY_TOKEN", None)

    def test_linkedin_roles_age_out(self):
        old = [{"id": "linkedin:1", "company": "Acme", "title": "Head of Strategy", "source": "linkedin", "score": 80,
                "first_seen": "2026-12-01T00:00:00+00:00", "last_seen": "2026-12-10T00:00:00+00:00"},
               {"id": "linkedin:2", "company": "Acme", "title": "Director", "source": "linkedin", "score": 70,
                "first_seen": "2026-10-01T00:00:00+00:00", "last_seen": "2026-10-01T00:00:00+00:00"}]
        out = F.merge(old, [], {"Acme"}, NOW)
        self.assertEqual([j["id"] for j in out], ["linkedin:1"])
        self.assertNotIn("closed_on", out[0])

    def test_merge_keeps_first_seen_and_closes(self):
        old = [{"id": "g:a:1", "company": "A", "title": "t", "source": "greenhouse", "score": 50, "first_seen": "2026-12-01T00:00:00+00:00"},
               {"id": "g:b:1", "company": "B", "title": "t", "source": "greenhouse", "score": 50, "first_seen": "2026-12-01T00:00:00+00:00"},
               {"id": "shortlist:1", "company": "S", "title": "x", "source": "shortlist", "curated": True, "score": 10}]
        fresh = [{"id": "g:a:2", "company": "A", "title": "t2", "source": "greenhouse", "score": 70}]
        out = {j["id"]: j for j in F.merge(old, fresh, {"A"}, NOW)}
        self.assertIn("closed_on", out["g:a:1"])
        self.assertNotIn("closed_on", out["g:b:1"])
        self.assertNotIn("shortlist:1", out)
        self.assertEqual(out["g:a:2"]["first_seen"], NOW.isoformat(timespec="seconds"))

    def test_old_closed_dropped(self):
        old = [{"id": "g:a:1", "company": "A", "source": "greenhouse", "score": 1, "title": "t", "closed_on": "2026-11-01"}]
        self.assertEqual(F.merge(old, [], {"A"}, NOW), [])


if __name__ == "__main__":
    unittest.main(verbosity=1)
