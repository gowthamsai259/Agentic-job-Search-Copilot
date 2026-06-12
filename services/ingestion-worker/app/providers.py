"""Python job provider adapters used by the ingestion worker.

Mirror the NestJS Job Service adapters; this worker owns scheduled bulk
ingestion + embedding generation. All upstream calls happen here (never on the
user request path).
"""
from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Callable, Dict, List

import httpx

logger = logging.getLogger("providers")

TIMEOUT = 20.0


def _strip_html(html: str) -> str:
    text = re.sub(r"<[^>]*>", " ", html or "")
    text = re.sub(r"&[a-z]+;", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def fetch_remotive() -> List[Dict]:
    try:
        r = httpx.get("https://remotive.com/api/remote-jobs", timeout=TIMEOUT)
        r.raise_for_status()
        jobs = r.json().get("jobs", [])
        return [
            {
                "source": "remotive",
                "externalId": str(j["id"]),
                "title": j.get("title", ""),
                "company": j.get("company_name", ""),
                "location": j.get("candidate_required_location") or "Remote",
                "remote": True,
                "url": j.get("url", ""),
                "description": _strip_html(j.get("description", "")),
                "tags": j.get("tags", []),
                "salary": j.get("salary") or None,
                "postedAt": j.get("publication_date"),
                "attribution": "Jobs by Remotive (https://remotive.com)",
            }
            for j in jobs
        ]
    except Exception as exc:
        logger.warning("Remotive fetch failed: %s", exc)
        return []


def fetch_arbeitnow() -> List[Dict]:
    try:
        r = httpx.get(
            "https://www.arbeitnow.com/api/job-board-api", timeout=TIMEOUT
        )
        r.raise_for_status()
        jobs = r.json().get("data", [])
        out = []
        for j in jobs:
            created = j.get("created_at")
            out.append(
                {
                    "source": "arbeitnow",
                    "externalId": j.get("slug", ""),
                    "title": j.get("title", ""),
                    "company": j.get("company_name", ""),
                    "location": j.get("location")
                    or ("Remote" if j.get("remote") else "Unknown"),
                    "remote": bool(j.get("remote")),
                    "url": j.get("url", ""),
                    "description": _strip_html(j.get("description", "")),
                    "tags": (j.get("tags") or []) + (j.get("job_types") or []),
                    "salary": None,
                    "postedAt": datetime.fromtimestamp(
                        created, tz=timezone.utc
                    ).isoformat()
                    if created
                    else None,
                    "attribution": "Jobs by Arbeitnow (https://www.arbeitnow.com)",
                }
            )
        return out
    except Exception as exc:
        logger.warning("Arbeitnow fetch failed: %s", exc)
        return []


def fetch_jobicy() -> List[Dict]:
    try:
        r = httpx.get(
            "https://jobicy.com/api/v2/remote-jobs",
            params={"count": 50},
            timeout=TIMEOUT,
        )
        r.raise_for_status()
        jobs = r.json().get("jobs", [])
        out = []
        for j in jobs:
            smin, smax = j.get("annualSalaryMin"), j.get("annualSalaryMax")
            out.append(
                {
                    "source": "jobicy",
                    "externalId": str(j.get("id")),
                    "title": j.get("jobTitle", ""),
                    "company": j.get("companyName", ""),
                    "location": j.get("jobGeo") or "Remote",
                    "remote": True,
                    "url": j.get("url", ""),
                    "description": _strip_html(
                        j.get("jobDescription") or j.get("jobExcerpt") or ""
                    ),
                    "tags": (j.get("jobIndustry") or []) + (j.get("jobType") or []),
                    "salary": f"{j.get('salaryCurrency', '')} {smin}-{smax}".strip()
                    if smin and smax
                    else None,
                    "postedAt": j.get("pubDate"),
                    "attribution": "Jobs by Jobicy (https://jobicy.com)",
                }
            )
        return out
    except Exception as exc:
        logger.warning("Jobicy fetch failed: %s", exc)
        return []


def fetch_remoteok() -> List[Dict]:
    try:
        r = httpx.get(
            "https://remoteok.com/api",
            timeout=TIMEOUT,
            headers={"User-Agent": "job-copilot/1.0"},
        )
        r.raise_for_status()
        data = r.json()
        out = []
        for j in data:
            if not isinstance(j, dict) or not j.get("position"):
                continue
            ext = j.get("id") or j.get("slug")
            smin, smax = j.get("salary_min"), j.get("salary_max")
            out.append(
                {
                    "source": "remoteok",
                    "externalId": str(ext),
                    "title": j.get("position", ""),
                    "company": j.get("company", "Unknown"),
                    "location": j.get("location") or "Remote",
                    "remote": True,
                    "url": j.get("url")
                    or f"https://remoteok.com/remote-jobs/{ext}",
                    "description": _strip_html(j.get("description", "")),
                    "tags": j.get("tags", []),
                    "salary": f"${smin}-{smax}" if smin and smax else None,
                    "postedAt": j.get("date"),
                    "attribution": "Jobs by RemoteOK (https://remoteok.com)",
                }
            )
        return out
    except Exception as exc:
        logger.warning("RemoteOK fetch failed: %s", exc)
        return []


def fetch_himalayas() -> List[Dict]:
    try:
        r = httpx.get(
            "https://himalayas.app/jobs/api",
            params={"limit": 50},
            timeout=TIMEOUT,
        )
        r.raise_for_status()
        jobs = r.json().get("jobs", [])
        out = []
        for idx, j in enumerate(jobs):
            pub = j.get("pubDate")
            locs = j.get("locationRestrictions") or []
            out.append(
                {
                    "source": "himalayas",
                    "externalId": j.get("guid") or f"{idx}-{j.get('title')}",
                    "title": j.get("title", ""),
                    "company": j.get("companyName", "Unknown"),
                    "location": ", ".join(locs) if locs else "Remote",
                    "remote": True,
                    "url": j.get("applicationLink") or "https://himalayas.app/jobs",
                    "description": _strip_html(j.get("description", "")),
                    "tags": j.get("categories", []),
                    "salary": None,
                    "postedAt": datetime.fromtimestamp(
                        pub, tz=timezone.utc
                    ).isoformat()
                    if pub
                    else None,
                    "attribution": "Jobs by Himalayas (https://himalayas.app)",
                }
            )
        return out
    except Exception as exc:
        logger.warning("Himalayas fetch failed: %s", exc)
        return []


ALL_PROVIDERS: List[Callable[[], List[Dict]]] = [
    fetch_remotive,
    fetch_arbeitnow,
    fetch_jobicy,
    fetch_remoteok,
    fetch_himalayas,
]
