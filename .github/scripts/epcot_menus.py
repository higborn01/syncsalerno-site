#!/usr/bin/env python3
"""Finds new EPCOT festival menus and saves them for the /epcot-holidays/ page.

Reads WDW News Today's public WordPress API (no sign-in, no keys), looks for
"Full Menus ... EPCOT International <festival>" posts for this year and next,
parses booths, items, prices, new and plant-based marks, and writes
epcot-holidays/festivals/<year>-<festival>.json plus index.json.

Files marked "locked": true (checked by hand) are never overwritten.
A parse that looks wrong (too few booths or items) is skipped, not saved.
Standard library only.

  python3 .github/scripts/epcot_menus.py            # update files
  python3 .github/scripts/epcot_menus.py --dry-run  # print what it found, write nothing
"""
import datetime as dt, html, json, os, re, sys, urllib.parse, urllib.request
from html.parser import HTMLParser

API = "https://wdwnt.com/wp-json/wp/v2/posts"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "epcot-holidays", "festivals")
UA = "Mozilla/5.0 (compatible; festival-menu-checker/1.0)"
FESTIVALS = [  # id, display name, emoji, title pattern
    ("arts", "Festival of the Arts", "🎨", r"festival of the arts"),
    ("flower-garden", "Flower & Garden Festival", "🌷", r"flower (?:and|&|&amp;) garden"),
    ("food-wine", "Food & Wine Festival", "🍷", r"food (?:and|&|&amp;) wine"),
    ("holidays", "Festival of the Holidays", "🎄", r"festival of the holidays"),
]
MIN_BOOTHS, MIN_ITEMS = 8, 50
TYPICAL_END = {"arts": "02-23", "flower-garden": "06-01", "food-wine": "11-21", "holidays": "12-30"}  # used only when a post gives no end date

def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)

def find_posts(year):
    q = urllib.parse.urlencode({"search": f"full menus {year} EPCOT International", "per_page": 30,
                                "_fields": "id,date,modified,link,title"})
    found = {}
    for p in get_json(f"{API}?{q}"):
        t = html.unescape(p["title"]["rendered"]).lower()
        if "full menu" not in t or str(year) not in t or "epcot" not in t or re.search(r"recap|daily|round-?up", t):
            continue
        for fid, *_rest, pat in FESTIVALS:
            if re.search(pat, t):
                found.setdefault(fid, []).append(p)
    for fid in found:  # titles that start with "Full Menus" first, then newest
        found[fid] = sorted(found[fid], key=lambda p: (html.unescape(p["title"]["rendered"]).lower().startswith("full menu"), p["date"]), reverse=True)
    return found

class Blocks(HTMLParser):
    """Flattens the post into (tag, text, bold_text) blocks for h2-h5, p and li."""
    KEEP = {"h2", "h3", "h4", "h5", "p", "li"}
    def __init__(self):
        super().__init__(); self.out = []; self.cur = None; self.bold = 0; self.skip = 0; self.depth = 0
    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get("class") or ""
        if tag == "div" and "table-of-contents" in cls: self.skip += 1
        elif self.skip and tag == "div": self.skip += 1
        if self.skip: return
        if tag in self.KEEP:
            if tag == "li" and self.cur and self.cur[0] == "li": self._flush()  # nested list: parent first
            self.cur = [tag, "", "", self.depth]
        elif tag in ("ul", "ol"): self.depth += 1
        elif tag in ("strong", "b"): self.bold += 1
        elif tag == "br" and self.cur: self.cur[1] += "\n"; self.cur[2] += "\n" if self.bold else ""
    def handle_endtag(self, tag):
        if self.skip:
            if tag == "div": self.skip -= 1
            return
        if tag in ("strong", "b"): self.bold = max(0, self.bold - 1)
        elif tag in ("ul", "ol"):
            if self.cur and self.cur[0] == "li" and self.cur[3] >= self.depth: self._flush()
            self.depth = max(0, self.depth - 1)
        elif tag in self.KEEP and self.cur and self.cur[0] == tag:
            self._flush()
    def _flush(self):
        t = re.sub(r"[ \t  ]+", " ", self.cur[1]).strip()
        if t: self.out.append((self.cur[0], t, self.cur[2].strip(), self.cur[3]))
        self.cur = None
    def handle_data(self, d):
        if self.cur is not None and not self.skip:
            self.cur[1] += d
            if self.bold: self.cur[2] += d

PRICE = r"\$\d+(?:\.\d{1,2})?"
ITEM = re.compile(rf"^(?P<name>.+?)\s*(?:[-–—:]\s*)?(?P<price>{PRICE}(?:\s*(?:to|-|–|/)\s*{PRICE})?)\s*$")
NEW = re.compile(r"^\(?new!?\)?\s*[:!-]?\s*", re.I)
ALC = re.compile(r"\b(beer|ale|ipa|lager|pilsner|stout|porter|cider|perry|wine|ros[eé]|prosecco|champagne|cava|cr[eé]mant|moscato|riesling|sangria|margarita|martini|mule|cocktail|liqueur|vodka|tequila|mezcal|whisk(e)?y|bourbon|rum|gin|sake|soju|sh[oō]ch[uū]|schnapps|moonshine|spirited|mimosa|spritz|sour|punch with|flight|gl[uü]hwein|vin chaud|lambrusco|hefeweizen|weissbier|kristallweissbier|draft|brew(ing|ery)|aglianico|greco|tufo|amaro|limoncello|aperol|bellini|daiquiri|mojito|old fashioned|negroni|cabernet|sauvignon|pinot|chardonnay|merlot|zinfandel|malbec|syrah|shiraz|grenache|tempranillo|godello|albari[nñ]o|verdejo|assyrtiko|falanghina|gew[uü]rztraminer|blanc|noir|gris|grigio|brut|sparkling|seltzer|sherry|port|madeira|vinho|cava|mead|codder)\b", re.I)
DRINK = re.compile(r"\b(cocoa|coffee|latte|espresso|tea|milkshake|shake|soda|float|lemonade|juice|smoothie|slush(y|ie)?|refresher|punch|horchata|chai|cold brew|frapp|cider|eggnog|ponche|drink|water|boba)\b", re.I)
SWEET = re.compile(r"\b(cookie|cake|cheesecake|cupcake|brownie|blondie|churro|macaron|doughnut|donut|pie|tart|mousse|bar|pudding|fudge|candy|bark|chocolate|sundae|ice cream|gelato|soft-serve|sorbet|whip|cannoli|bolle|baklava|cobbler|truffle|nonpareils|crumb|strudel|rugelach|biscotto|biscotti|shortbread|bun|bao|beignet|cr[eê]pe|waffle|scone|eclair|[eé]clair|parfait|panna cotta|tiramisu|flan|tres leches|trifle|meringue|praline|glazed (pecans|cashews|almonds|nuts)|marshmallow|caramel|cinnamon roll|sweet roll|chocottone|panettone|stollen|kouign|madeleine|lamington|brigadeiro|halwa|kulfi|torte|buckle|crumble|bolle)\b", re.I)
MEAT = re.compile(r"\b(beef|steak|brisket|veal|pork|ham|bacon|pancetta|prosciutto|salami|pepperoni|chorizo|sausage|bratwurst|wurst|hot dog|kielbasa|carnitas|barbacoa|birria|lech[oó]n|char siu|kalua|kālua|lamb|mutton|goat|venison|bison|chicken|turkey|duck|goose|quail|poulet|pollo|meat|meatball|short rib|oxtail|pastrami|corned|reuben|jam[oó]n|jambon|fish|seafood|swine|wings?|salmon|saumon|tuna|cod|corvina|grouper|snapper|halibut|mahi|trout|tilapia|anchov\w*|sardine|shrimp|prawn|lobster|crab|krab|scallop|clam|mussel|oyster|octopus|calamari|squid|eel|caviar|roe|dashi|bonito|gelatin|lard|escargot|foie gras|gravy|poutine|bone marrow)(?:e?s)?\b", re.I)
GELATIN = re.compile(r"\b(marshmallows?|mallows?|gumm(y|ies)|jell-?o)\b", re.I)

def price_of(s):
    nums = re.findall(r"\$(\d+(?:\.\d{1,2})?)", s)
    if len(nums) == 1: return float(nums[0])
    return " / ".join(f"${float(n):.2f}".replace(".00", "") for n in nums)

def kind(name, desc):
    text = f"{name} {desc}"
    shake = re.search(r"\b(milkshake|shake|float|sundae)\b", name, re.I)
    if re.search(r"non-?alcoholic", text, re.I): return "w" if shake else "d"
    if re.search(r"\b(fries|fry)\b", name, re.I): return "s"
    food_desc = re.match(r"^(with|served|topped|in a|on a|featuring)\b", desc, re.I) or MEAT.search(text) or SWEET.search(name)
    if ALC.search(name) or (ALC.search(desc) and (DRINK.search(name) or not food_desc)): return "a"
    if shake and not ALC.search(name): return "w"
    if DRINK.search(name) and not SWEET.search(name): return "d"
    if MEAT.search(name): return "s"
    if SWEET.search(name): return "w"
    return "s"

def parse(content):
    p = Blocks(); p.feed(content)
    areas, area, booth, item = [], None, None, None
    def new_area(name):
        nonlocal area
        area = {"area": name, "booths": []}; areas.append(area)
    label = ""  # a list item like "Wine flight:" that heads a nested list
    for tag, text, bold, depth in p.out:
        low = text.lower()
        if tag == "h2":
            if "menu" in low and "festival" in low: continue
            new_area(text); booth = item = None; continue
        if tag == "h3" and re.search(r"\bmenu$", text, re.I) and not re.search(PRICE, text) and len(text) < 90:
            if area is None: new_area("Around the park")
            isnew = bool(NEW.match(text)) and low.startswith("new")
            bname = re.sub(r"\s+(festival\s+)?menu$", "", NEW.sub("", text) if isnew else text, flags=re.I).strip()
            booth = {"name": bname, "where": "", "items": []}
            if isnew: booth["isNew"] = 1
            area["booths"].append(booth); item = None; continue
        loc = re.match(r"^(?P<b>.*?)\n?\s*location\s*:?\s*(?P<w>.+)$", text, re.I | re.S)
        is_booth = False
        if loc and len(text) < 160:
            bname = loc.group("b").strip() or (booth and not booth["items"] and booth["name"])
            if bname:
                if booth and booth["name"] == bname and not booth["items"]:
                    booth["where"] = clean_where(loc.group("w")); continue
                is_booth, where = True, clean_where(loc.group("w"))
            elif booth and not booth["items"]:
                booth["where"] = clean_where(loc.group("w")); continue
        elif (tag in ("p", "h3") and bold and bold.strip() == text.strip() and not re.search(PRICE, text)
              and len(text) < 90 and not text[:1].islower()):
            bname, where, is_booth = text, "", True
        if is_booth:
            if area is None: new_area("Around the park")
            isnew = bool(re.search(r"\(\s*new\s*\)|^new!?\s", bname, re.I))
            bname = re.sub(r"\s*\(\s*new\s*\)\s*", "", NEW.sub("", bname) if bname.lower().startswith("new") else bname, flags=re.I).strip()
            booth = {"name": bname, "where": where, "items": []}
            if isnew: booth["isNew"] = 1
            area["booths"].append(booth); item = None; continue
        if booth is None: continue
        m = ITEM.match(text) if tag in ("h3", "h4", "h5", "li", "p") and "\n" not in text else None
        nm_only = tag in ("h4", "h5") and not m
        if tag == "li" and depth <= 1: label = ""
        if tag == "li" and not m and text.endswith(":"):
            label = text[:-1].strip(); continue
        li_only = tag == "li" and not m and "\n" not in text
        if m or nm_only or li_only:
            raw = (m.group("name") if m else text).strip(" –-—")
            desc0 = ""
            if li_only:
                c = raw.find(":")
                if 0 < c < 90: raw, desc0 = raw[:c].strip(), raw[c + 1:].strip()
                else:  # "Wiener Schnitzel with breaded veal cutlet ..." -> name + description
                    w = re.search(r"\s(with|featuring|paired with|on a|served)\s", raw)
                    if w and w.start() > 3: raw, desc0 = raw[:w.start()].strip(), raw[w.start():].strip()
            marks = re.findall(r"\((?:non-?alcoholic|plant-based|vegan)\)", raw, re.I)
            raw = re.sub(r"\s*\((?:non-?alcoholic|plant-based|vegan|introduced[^)]*)\)", "", raw, flags=re.I).strip()
            desc0 = re.sub(r"\s*\(introduced[^)]*\)", "", desc0, flags=re.I).strip()
            desc0 = " ".join([desc0] + marks + ([f"({label})"] if label and depth > 1 else [])).strip()
            isnew = bool(NEW.match(raw)) and raw.lower().startswith("new")
            name = NEW.sub("", raw).strip() if isnew else raw
            item = {"n": name, "p": price_of(m.group("price")) if m else "", "desc": desc0}
            if isnew: item["new"] = 1
            booth["items"].append(item); continue
        if item is not None and tag == "p":
            item["desc"] = (item["desc"] + " " + text).strip()
    # finish items
    for a in areas:
        for b in a["booths"]:
            names = [it["n"] for it in b["items"]]
            for it in b["items"]:
                d = it.pop("desc", "")
                it["t"] = kind(it["n"], d)
                if names.count(it["n"]) > 1:  # same name twice in a booth: tell them apart
                    it["n"] += " (with alcohol)" if it["t"] == "a" else " (no alcohol)" if it["t"] == "d" else f" ({it['p']})"
                text = f"{it['n']} {d}" + (f" {b['name']}" if it["t"] == "s" and MEAT.search(b["name"]) else "")  # e.g. flavors at a wing booth
                if re.search(r"plant[- ]based|\bvegan\b", text, re.I): it["vegan"] = it["veg"] = 1
                elif not MEAT.search(text) and not GELATIN.search(text): it["veg"] = 1
                if not it["p"]: it["p"] = "price not listed"
                if d: it["d"] = d[:200]
    areas = [{"area": a["area"], "booths": [b for b in a["booths"] if b["items"]]} for a in areas]
    return [a for a in areas if a["booths"]]

def clean_where(w):
    return re.split(r"\n|\(available", w, flags=re.I)[0].strip(" :")

MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december"
def dates(content, year):
    text = re.sub(r"<[^>]+>", " ", html.unescape(content))
    m = re.search(rf"({MONTHS})\s+(\d{{1,2}})(?:,?\s*(\d{{4}}))?\s*(?:through|to|until|–|-)\s*({MONTHS})\s+(\d{{1,2}}),?\s*(\d{{4}})", text, re.I)
    if not m:  # "...which begins on August 27." (no end date given)
        b = re.search(rf"\b(?:begins|starts|kicks off|returns)\s+(?:on\s+)?({MONTHS})\s+(\d{{1,2}})", text, re.I)
        if not b: return None, None
        return dt.datetime.strptime(f"{b.group(1)} {b.group(2)} {year}", "%B %d %Y").date().isoformat(), None
    end_y = int(m.group(6)); start_y = int(m.group(3) or end_y)
    f = lambda mo, d, y: dt.datetime.strptime(f"{mo} {d} {y}", "%B %d %Y").date().isoformat()
    s, e = f(m.group(1), m.group(2), start_y), f(m.group(4), m.group(5), end_y)
    if s > e: s = f(m.group(1), m.group(2), start_y - 1)
    return s, e

def main():
    dry = "--dry-run" in sys.argv
    only = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--only=")), None)
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, "index.json")
    index = json.load(open(idx_path)) if os.path.exists(idx_path) else {"festivals": []}
    by_id = {f["id"]: f for f in index["festivals"]}
    today = dt.date.today(); changed = []; problems = []
    for year in (today.year, today.year + 1):
        try:
            posts = find_posts(year)
        except Exception as e:
            problems.append(f"search {year}: {e}"); continue
        for fid, name, emoji, _ in FESTIVALS:
            cands = posts.get(fid) or []
            key = f"{year}-{fid}"
            if not cands or (only and only != key): continue
            post = cands[0]
            path = os.path.join(OUT, key + ".json")
            old = json.load(open(path)) if os.path.exists(path) else None
            if old and old.get("locked") and not dry:
                print(f"{key}: hand-checked file, left alone"); continue
            if old and old.get("sourceModified") == post["modified"] and not dry:
                print(f"{key}: no change since {post['modified']}"); continue
            best = None
            for post in cands[:4]:
                try:
                    full = get_json(f"{API}/{post['id']}?_fields=content,modified")
                    areas = parse(full["content"]["rendered"])
                    start, end = dates(full["content"]["rendered"], year)
                except Exception as e:
                    print(f"{key}: could not read {post['link']}: {e}"); continue
                nb = sum(len(a["booths"]) for a in areas); ni = sum(len(b["items"]) for a in areas for b in a["booths"])
                if best is None or ni > best[3]: best = (post, areas, (start, end), ni, nb)
                if nb >= MIN_BOOTHS and ni >= MIN_ITEMS: break
            if best is None:
                problems.append(f"{key}: no post could be read"); continue
            post, areas, (start, end), ni, nb = best
            if start and not end: end = f"{year}-{TYPICAL_END[fid]}"  # estimate
            nv = sum(1 for a in areas for b in a["booths"] for i in b["items"] if i.get("vegan"))
            print(f"{key}: {nb} booths, {ni} items, {nv} plant-based, dates {start} to {end}, from {post['link']}")
            if dry:
                for a in areas:
                    print(" ##", a["area"])
                    for b in a["booths"]:
                        print("   *", b["name"], "|", b["where"], "| NEW" if b.get("isNew") else "")
                        for i in b["items"]:
                            flags = "".join(k for k in ("new", "veg", "vegan") if i.get(k))
                            print(f"      - [{i['t']}] {i['n']} | {i['p']} | {flags}")
                continue
            if end and end < today.isoformat():
                print(f"{key}: festival already over, not added"); continue
            if nb < MIN_BOOTHS or ni < MIN_ITEMS or not start:
                problems.append(f"{key}: parse looks wrong ({nb} booths, {ni} items, dates {start}), not saved"); continue
            data = {"id": key, "name": name, "year": year, "start": start, "end": end, "emoji": emoji,
                    "key": f"epcotEats{key}", "source": f"WDW News Today full menus ({post['date'][:10]}), read by script",
                    "sourceLink": post["link"], "sourceModified": post["modified"],
                    "vegNote": "Vegan = marked plant-based in the published menus. Vegetarian = no meat or fish words in the menu text (a program's guess, not Disney's label).",
                    "areas": areas}
            with open(path, "w") as f: json.dump(data, f, ensure_ascii=False, indent=0)
            by_id[key] = {"id": key, "name": name, "year": year, "start": start, "end": end, "emoji": emoji, "file": key + ".json"}
            changed.append(key)
    if not dry:
        index["festivals"] = sorted(by_id.values(), key=lambda f: f["start"])
        index["checked"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
        with open(idx_path, "w") as f: json.dump(index, f, ensure_ascii=False, indent=1)
    print("updated:", ", ".join(changed) or "nothing")
    for p in problems: print("PROBLEM:", p)
    return 1 if problems else 0

if __name__ == "__main__":
    sys.exit(main())
