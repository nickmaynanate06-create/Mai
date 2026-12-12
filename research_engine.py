"""Free, source-linked research engine for MAI (stdlib only)."""
from __future__ import annotations
import html, json, re, time, urllib.parse, urllib.request
from html.parser import HTMLParser

UA = "MAIResearch/1.0 (personal research assistant)"

class DDGParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.items=[]; self.current=None; self.capture=None
    def handle_starttag(self, tag, attrs):
        a=dict(attrs); classes=a.get("class", "")
        if tag == "a" and "result__a" in classes:
            self.current={"title":"", "url":a.get("href", ""), "snippet":""}; self.capture="title"
        elif self.current and "result__snippet" in classes:
            self.capture="snippet"
    def handle_data(self, data):
        if self.current and self.capture in ("title", "snippet"):
            self.current[self.capture] += data
    def handle_endtag(self, tag):
        if tag == "a" and self.current and self.capture == "title":
            if self.current["title"].strip() and self.current["url"].startswith("http"):
                self.items.append(self.current)
            self.current=None; self.capture=None
        elif tag in ("div", "td") and self.current and self.capture == "snippet":
            self.capture=None

def get(url):
    req=urllib.request.Request(url, headers={"User-Agent":UA,"Accept":"text/html,application/json"})
    with urllib.request.urlopen(req, timeout=12) as r:
        return r.read(1_500_000).decode("utf-8","replace")

def clean(s): return re.sub(r"\s+", " ", html.unescape(s or "")).strip()

def web_search(query, limit=5):
    url="https://html.duckduckgo.com/html/?"+urllib.parse.urlencode({"q":query})
    p=DDGParser(); p.feed(get(url)); out=[]
    for x in p.items[:limit]:
        out.append({"title":clean(x["title"])[:240],"url":x["url"],"snippet":clean(x["snippet"])[:700] or "Open the source to inspect its content.","source":"DuckDuckGo search result"})
    return out

def wikipedia_search(query, limit=3):
    url="https://en.wikipedia.org/w/api.php?"+urllib.parse.urlencode({"action":"opensearch","search":query,"limit":limit,"namespace":0,"format":"json"})
    d=json.loads(get(url)); titles=d[1] if len(d)>1 else []; desc=d[2] if len(d)>2 else []; links=d[3] if len(d)>3 else []
    return [{"title":titles[i],"url":links[i],"snippet":desc[i] or "Open the article and inspect its references.","source":"Wikipedia search"} for i in range(min(len(titles),len(links),limit))]

def make_queries(goal):
    words=[w for w in re.sub(r"[^\w\s-]"," ",goal).split() if len(w)>2]
    core=" ".join(words[:12]) or goal[:120]
    return list(dict.fromkeys([core, f"{core} research evidence", f"{core} latest developments"]))

def research(goal):
    started=time.time(); queries=make_queries(goal); sources=[]; search_log=[]; errors=[]
    for q in queries:
        found=[]
        try: found=web_search(q,5)
        except Exception as e: errors.append(f"Web search unavailable ({type(e).__name__}).")
        if not found:
            try: found=wikipedia_search(q,3)
            except Exception as e: errors.append(f"Wikipedia fallback unavailable ({type(e).__name__}).")
        search_log.append({"query":q,"results":len(found)}); sources.extend(found)
    unique={}
    for x in sources:
        if x.get("url","").startswith("https://") and x["url"] not in unique: unique[x["url"]]=x
    ranked=list(unique.values())[:12]
    return {"goal":goal,"status":"completed" if ranked else "limited",
      "summary":f"MAI completed {len(search_log)} research searches and collected {len(ranked)} unique source leads." if ranked else "No public search results were retrieved. Check outbound internet access and retry.",
      "queries":search_log,"findings":[f"{x['title']}: {x['snippet']}" for x in ranked],"sources":ranked,
      "limitations":["Free mode gathers search-result excerpts; it does not verify claims or read every full article.","Search snippets may be incomplete or outdated. Open primary sources and cross-check important claims.","No paid language model is active, so synthesis is deliberately conservative."]+errors,
      "duration_seconds":round(time.time()-started,2)}
