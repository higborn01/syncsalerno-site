// scan.js - Gemini (through Firebase AI Logic): photo scan (photo of a shelf -> list of items) and recipe ideas.
// Free: uses the Gemini Developer API's free tier on Firebase's no-cost Spark plan. No API key lives on the phone -
// Firebase holds the Gemini key on its side. Turn it on once in the Firebase console: AI Logic -> Get started -> Gemini Developer API.
// It loads its OWN newer copy of Firebase (13.2.0, under a separate app name), so the sign-in + sync code in data.js is untouched.

const SDK = "https://www.gstatic.com/firebasejs/13.2.0/";  // newer Firebase library (the AI part needs it)
// Free Gemini models to try, best first. If one is busy (or Google retired it), the next one is tried automatically.
// (2.5 models were retired for new projects; change these names if Google renames them again.)
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
const TIMEOUT_MS = 45000;                                 // give each model 45 s - a swamped model can take minutes just to say "busy"
const MAX_SIDE = 1600;                                    // shrink photos so the longest side is at most this many pixels

let ai = null, backend = null;                            // the loaded Firebase AI library + connection (set up on first scan)
const models = {};                                        // 'job:model name' -> ready-to-use model (each set up the first time it's needed)

async function getModel(name, config, job, schema) {      // load Firebase AI once, then set up the named model for this job
  const key = job + ":" + name;                           // e.g. 'scan:gemini-3.8-flash' - each job wants its own JSON shape
  if (models[key]) return models[key];                    // already done
  if (!ai) {                                              // first use: load the library
    let initializeApp;
    [{ initializeApp }, ai] = await Promise.all([         // download both parts at once
      import(SDK + "firebase-app.js"), import(SDK + "firebase-ai.js")]);
    const app = initializeApp(config, "scan");            // a separate Firebase app named "scan" (doesn't touch the sync one)
    backend = ai.getAI(app, { backend: new ai.GoogleAIBackend() });  // GoogleAIBackend = Gemini Developer API (the free one)
  }
  return (models[key] = ai.getGenerativeModel(backend, {  // the model, set to always answer with our JSON shape
    model: name,
    generationConfig: {
      responseMimeType: "application/json",               // reply with JSON only
      responseSchema: schema(ai.Schema),                  // this job's JSON shape (built with Firebase's Schema helpers)
    },
  }, { timeout: TIMEOUT_MS }));                           // request options: give up after TIMEOUT_MS
}

async function shrink(file) {                             // photo file -> small JPEG as base64 text
  const url = URL.createObjectURL(file);                  // temporary address for the file
  try {
    const img = new Image();                              // an off-screen picture
    img.src = url;
    await img.decode();                                   // wait until it's loaded (browsers turn phone photos the right way up)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));  // shrink only, never enlarge
    const canvas = document.createElement("canvas");      // off-screen drawing surface
    canvas.width = Math.round(img.naturalWidth * scale);  // new size
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);  // draw the photo smaller
    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];  // JPEG as text; drop the 'data:image/jpeg;base64,' start
  } finally {
    URL.revokeObjectURL(url);                             // tidy up the temporary address
  }
}

function prompt(existingNames) {                          // the instructions sent with the photo
  return [
    "This is a photo of a home pantry, fridge or freezer. List every food or cooking item you can see.",
    "- One entry per kind of item. qty = how many packages/containers you can count (best guess, at least 1).",
    "- unit = the package word: can, jar, bag, box, bottle, carton, pack, loaf ... ('' if none fits).",
    "- Use short, plain grocery names like 'black beans' or 'peanut butter' - no brand names.",
    "- If an item is the same thing as one of these names already in my pantry list, use that exact name: " +
      [...existingNames].sort((a, b) => a.localeCompare(b)).join("; "),
    "- Skip anything that isn't food or a cooking ingredient. If you can't read a label, make your best guess.",
  ].join("\n");
}

function count(raw) {                                     // Gemini's count -> a safe number (same rules as the desktop app)
  if (raw == null || raw === "") return 1;                // missing or blank -> 1 (== null catches both null and undefined)
  const n = Number(raw);                                  // 3 -> 3, '2' -> 2, 0 -> 0
  return Number.isFinite(n) ? Math.max(0, n) : 1;         // not a real number (e.g. 'a few') -> 1; never negative; a real 0 stays 0
}

async function ask(parts, config, job, schema, what) {    // send parts to Gemini, trying each model in turn; returns its JSON answer
  let result = null, lastMsg = "";                        // what = 'scan the photo' etc., for error messages
  for (const name of MODELS) {                            // try each model in turn
    try {
      const m = await getModel(name, config, job, schema);  // that model, ready to go
      result = await m.generateContent(parts);            // ask!
      break;                                              // got an answer - stop trying
    } catch (e) {                                         // turn Firebase's errors into plain words
      console.error(name, e);                             // full details in the browser console
      lastMsg = String(e.message || e);
      if (/api-not-enabled/i.test(lastMsg))               // AI Logic not switched on: no point trying other models
        throw Object.assign(new Error("Gemini isn't switched on yet: Firebase console → AI Logic → Get started → Gemini Developer API."), { stop: true });  // stop = other photos would fail too
      const tryNext = /high demand|overloaded|UNAVAILABLE|\b50[03]\b|timeout|timed out|abort|no longer available|not found|\b404\b|429|quota|RESOURCE_EXHAUSTED/i;
      if (!tryNext.test(lastMsg)) throw new Error(`Couldn't ${what}: ` + lastMsg.slice(0, 160));  // a different problem: stop here
    }                                                     // busy / retired / over its limit: loop on to the next model
  }
  if (!result) {                                          // every model was busy or over its limit
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(lastMsg))    // over the free limit: other photos would fail too, so stop = true
      throw Object.assign(new Error("Gemini's free limit was reached - wait a minute and try again."), { stop: true });
    throw new Error("Gemini is busy right now - try again in a few minutes.");  // Google's servers are swamped (not your fault)
  }
  try { return JSON.parse(result.response.text()); }     // the JSON answer
  catch (e) {                                             // half-finished or broken answer (e.g. Gemini ran out of room)
    console.error(e);                                     // details in the browser console
    throw new Error("Gemini's answer came back cut off or jumbled - try again.");
  }
}

export async function scanPhoto(file, config, existingNames, categories) {  // photo -> list of items (app.js calls this)
  const data = await shrink(file);                        // small JPEG
  const parts = [prompt(existingNames), { inlineData: { data, mimeType: "image/jpeg" } }];  // instructions + photo
  const schema = (S) => S.array({ items: S.object({ properties: {  // the answer's shape: a list of objects, each with:
    name: S.string(),                                     //   'black beans'
    category: S.enumString({ enum: categories }),         //   one of our shelf names
    qty: S.number(),                                      //   3
    unit: S.string(),                                     //   'can'
  } }) });
  const items = await ask(parts, config, "scan", schema, "scan the photo");  // the JSON list
  return items.map((it) => ({                             // tidy each item
    name: String(it.name || "").trim(),                   // trimmed name
    category: categories.includes(it.category) ? it.category : "Other",  // unknown shelf -> Other
    qty: count(it.qty),                                   // how many (missing -> 1; a real 0 stays 0)
    unit: String(it.unit || "").trim(),                   // package word
  })).filter((it) => it.name);                            // drop blanks
}

// ---------------------------------------------------------------- recipe ideas
const IDEA_CATEGORIES = ["Dinner", "Lunch", "Breakfast", "Side", "Snack", "Dessert"];

function ideasPrompt(have, wish) {                        // the instructions for recipe ideas
  return [
    "Suggest 5 different recipes for a vegetarian household that cooks for 2 people on a budget and shops at Walmart.",
    "- Strictly vegetarian: no meat, poultry, fish or seafood, and nothing made from them - no anchovies, fish sauce, " +
      "oyster sauce, Worcestershire sauce, bonito or dashi, gelatin, lard, or meat stock (use vegetable broth). Eggs and dairy are fine.",
    "- Use mostly what they already have (listed below). Each recipe may need at most 3 things they don't have, " +
      "and those should be cheap and easy to find at Walmart.",
    "- Don't list salt, black pepper, cooking oil or water - they always have those.",
    "- ingredients: item = a plain grocery name (if it's something they have, copy their name for it exactly); " +
      "amount = how much for 2 servings, like '1 can' or '2 cups'.",
    "- steps = short, clear instructions in order. minutes = total time from start to eating.",
    wish ? "- They're in the mood for: " + wish : "- Mix it up: different cuisines, mostly dinners.",
    "What they have: " + [...have].sort((a, b) => a.localeCompare(b)).join("; "),
  ].join("\n");
}

export async function suggestRecipes(config, have, wish) {  // recipe ideas built around what's in stock (app.js calls this)
  const schema = (S) => S.array({ items: S.object({ properties: {  // the answer's shape: a list of recipes, each with:
    name: S.string(),                                     //   'Black Bean Tacos'
    category: S.enumString({ enum: IDEA_CATEGORIES }),    //   Dinner, Lunch...
    minutes: S.number(),                                  //   25
    ingredients: S.array({ items: S.object({ properties: { item: S.string(), amount: S.string() } }) }),  //   [{item: 'black beans', amount: '1 can'}]
    steps: S.array({ items: S.string() }),                //   ['Warm the beans...', ...]
  } }) });
  const recipes = await ask([ideasPrompt(have, wish)], config, "ideas", schema, "get recipe ideas");  // ask Gemini
  return recipes.map((r) => ({                            // tidy each recipe
    name: String(r.name || "").trim(),
    category: IDEA_CATEGORIES.includes(r.category) ? r.category : "Dinner",
    minutes: Math.round(Number(r.minutes)) || 0,          // not a number -> 0 (then no time is shown)
    ingredients: (r.ingredients || []).map((i) => ({ item: String(i.item || "").trim(), amount: String(i.amount || "").trim() }))
      .filter((i) => i.item),                             // drop blank ingredients
    steps: (r.steps || []).map((s) => String(s).trim()).filter(Boolean),  // drop blank steps
  })).filter((r) => r.name && r.ingredients.length);      // drop recipes with no name or no ingredients
}
