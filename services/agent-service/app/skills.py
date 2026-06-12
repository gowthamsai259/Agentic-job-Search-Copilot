"""Lightweight, dependency-free skill extraction via a curated keyword list.

Used for the deterministic overlap component of the hybrid ATS score, and as a
fast fallback when no LLM key is configured.
"""
from __future__ import annotations

import re
from typing import List, Set

SKILL_KEYWORDS: Set[str] = {
    # languages
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang",
    "rust", "ruby", "php", "scala", "kotlin", "swift", "sql",
    # web / frameworks
    "react", "angular", "vue", "next.js", "node.js", "nestjs", "express",
    "django", "flask", "fastapi", "spring", "rails", "graphql", "rest",
    # data / ml
    "pandas", "numpy", "pytorch", "tensorflow", "scikit-learn", "spark",
    "hadoop", "airflow", "kafka", "machine learning", "deep learning", "nlp",
    "llm", "langchain", "langgraph",
    # cloud / devops
    "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ansible",
    "ci/cd", "jenkins", "github actions", "linux",
    # databases
    "postgresql", "postgres", "mysql", "mongodb", "redis", "elasticsearch",
    "rabbitmq", "dynamodb", "cassandra",
    # misc
    "microservices", "agile", "scrum", "git", "rest api", "websocket",
}


def extract_skills(text: str) -> List[str]:
    text_low = (text or "").lower()
    found: List[str] = []
    for skill in SKILL_KEYWORDS:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"
        if re.search(pattern, text_low):
            found.append(skill)
    return sorted(set(found))


def overlap_score(resume_skills: List[str], jd_text: str) -> tuple[float, List[str], List[str]]:
    jd_skills = set(extract_skills(jd_text))
    resume_set = set(resume_skills)
    if not jd_skills:
        return 0.0, [], []
    matched = sorted(resume_set & jd_skills)
    missing = sorted(jd_skills - resume_set)
    score = len(matched) / len(jd_skills)
    return score, matched, missing
