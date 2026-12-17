"""Refresh the activity tables and latest Medium articles in README.md.

Uses the GitHub search API with `is:public`, so private repositories never
appear. Runs from .github/workflows/activity.yml; can also be run locally:
    GITHUB_TOKEN=$(gh auth token) python .github/scripts/update_activity.py
"""
import json
import os
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import parsedate_to_datetime
from pathlib import Path

USER = os.environ.get("GH_USER", "degerahmet")
README = Path(__file__).resolve().parents[2] / "README.md"
PR_LIMIT = 8
COMMIT_LIMIT = 6
SKIP_REPOS = {f"{USER}/{USER}"}  # this profile repo
MEDIUM_USER = os.environ.get("MEDIUM_USER", "ahmetdeger")
ARTICLE_LIMIT = 5


def search(kind: str, query: str, sort: str, per_page: int = 30) -> list:
    params = urllib.parse.urlencode(
        {"q": query, "sort": sort, "order": "desc", "per_page": per_page}
    )
    req = urllib.request.Request(f"https://api.github.com/search/{kind}?{params}")
    req.add_header("Accept", "application/vnd.github+json")
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)["items"]


def esc(text: str, limit: int = 80) -> str:
    text = text.strip().replace("|", "\\|").replace("<", "&lt;").replace(">", "&gt;")
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def day(iso: str) -> str:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).strftime("%b %d, %Y")


def repo_link(full_name: str) -> str:
    return f"[{full_name}](https://github.com/{full_name})"


def pr_table() -> str:
    items = search("issues", f"author:{USER} is:pr is:public", "created")
    rows = ["| Repository | Pull request | Status | Opened |", "|---|---|---|---|"]
    for it in items:
        repo = it["repository_url"].split("/repos/")[1]
        if repo in SKIP_REPOS:
            continue
        if it.get("pull_request", {}).get("merged_at"):
            status = "🟣 Merged"
        elif it["state"] == "open":
            status = "🟢 Open"
        else:
            status = "⚪ Closed"
        rows.append(
            f"| {repo_link(repo)} | [{esc(it['title'])}]({it['html_url']}) "
            f"| {status} | {day(it['created_at'])} |"
        )
        if len(rows) - 2 >= PR_LIMIT:
            break
    return "\n".join(rows)


def commit_table() -> str:
    items = search("commits", f"author:{USER} is:public merge:false", "author-date", 50)
    rows = ["| Repository | Commit | Date |", "|---|---|---|"]
    for it in items:
        repo = it["repository"]["full_name"]
        if repo in SKIP_REPOS:
            continue
        msg = it["commit"]["message"].splitlines()[0]
        sha = it["sha"][:7]
        rows.append(
            f"| {repo_link(repo)} | [`{sha}`]({it['html_url']}) {esc(msg, 70)} "
            f"| {day(it['commit']['author']['date'])} |"
        )
        if len(rows) - 2 >= COMMIT_LIMIT:
            break
    return "\n".join(rows)


def article_table() -> str:
    req = urllib.request.Request(
        f"https://medium.com/feed/@{MEDIUM_USER}",
        headers={"User-Agent": "Mozilla/5.0 (profile-readme-updater)"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        root = ET.fromstring(resp.read())
    rows = ["| Article | Topics | Published |", "|---|---|---|"]
    for item in root.iter("item"):
        title = item.findtext("title", "")
        link = item.findtext("link", "").split("?")[0]
        tags = [c.text for c in item.findall("category") if c.text][:3]
        published = parsedate_to_datetime(item.findtext("pubDate")).strftime("%b %d, %Y")
        topics = " ".join(f"`{esc(tag, 30)}`" for tag in tags)
        rows.append(f"| [{esc(title, 90)}]({link}) | {topics} | {published} |")
        if len(rows) - 2 >= ARTICLE_LIMIT:
            break
    return "\n".join(rows)


def replace_block(text: str, name: str, body: str) -> str:
    pattern = re.compile(
        rf"(<!-- {name}:START -->)(.*?)(<!-- {name}:END -->)", re.DOTALL
    )
    if not pattern.search(text):
        raise SystemExit(f"marker {name} not found in README.md")
    return pattern.sub(lambda m: f"{m.group(1)}\n{body}\n{m.group(3)}", text)


def main() -> None:
    text = README.read_text(encoding="utf-8")
    text = replace_block(text, "RECENT_PRS", pr_table())
    text = replace_block(text, "RECENT_COMMITS", commit_table())
    try:
        text = replace_block(text, "MEDIUM_ARTICLES", article_table())
    except (OSError, ET.ParseError) as err:  # keep the last good list if Medium is down
        print(f"Medium feed skipped: {err}")
    README.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
