// scan.js - photo scan: send a photo of a shelf to Gemini (through Firebase AI Logic) and get back a list of items.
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
const models = {};                                        // model name -> ready-to-use model (each set up the first time it's needed)

async function getModel(name, config, categories) {       // load Firebase AI once, then set up the named model
  if (models[name]) return models[name];                  // already done
  if (!ai) {                                              // first scan: load the library
    let initializeApp;
    [{ initializeApp }, ai] = await Promise.all([         // download both parts at once
      import(SDK + "firebase-app.js"), import(SDK + "firebase-ai.js")]);
    const app = initializeApp(config, "scan");            // a separate Firebase app named "scan" (doesn't touch the sync one)
    backend = ai.getAI(app, { backend: new ai.GoogleAIBackend() });  // GoogleAIBackend = Gemini Developer API (the free one)
  }
  const { Schema } = ai;                                  // helpers that describe the JSON shape we want back
  return (models[name] = ai.getGenerativeModel(backend, { // the model, set to always answer with our JSON shape
    model: name,
    generationConfig: {
      responseMimeType: "application/json",               // reply with JSON only
      responseSchema: Schema.array({ items: Schema.object({ properties: {  // a list of objects, each with:
        name: Schema.string(),                            //   'black beans'
        category: Schema.enumString({ enum: categories }), //   one of our shelf names
        qty: Schema.number(),                             //   3
        unit: Schema.string(),                            //   'can'
      } }) }),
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

export async function scanPhoto(file, config, existingNames, categories) {  // the one function app.js calls
  const data = await shrink(file);                        // small JPEG
  const parts = [prompt(existingNames), { inlineData: { data, mimeType: "image/jpeg" } }];  // instructions + photo
  let result = null, lastMsg = "";
  for (const name of MODELS) {                            // try each model in turn
    try {
      const m = await getModel(name, config, categories); // that model, ready to go
      result = await m.generateContent(parts);            // ask!
      break;                                              // got an answer - stop trying
    } catch (e) {                                         // turn Firebase's errors into plain words
      console.error(name, e);                             // full details in the browser console
      lastMsg = String(e.message || e);
      if (/api-not-enabled/i.test(lastMsg))               // AI Logic not switched on: no point trying other models
        throw Object.assign(new Error("Photo scan isn't switched on yet: Firebase console → AI Logic → Get started → Gemini Developer API."), { stop: true });  // stop = other photos would fail too
      const tryNext = /high demand|overloaded|UNAVAILABLE|\b50[03]\b|timeout|timed out|abort|no longer available|not found|\b404\b|429|quota|RESOURCE_EXHAUSTED/i;
      if (!tryNext.test(lastMsg)) throw new Error("Couldn't scan the photo: " + lastMsg.slice(0, 160));  // a different problem: stop here
    }                                                     // busy / retired / over its limit: loop on to the next model
  }
  if (!result) {                                          // every model was busy or over its limit
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(lastMsg))    // over the free limit: other photos would fail too, so stop = true
      throw Object.assign(new Error("Gemini's free limit was reached - wait a minute and try again."), { stop: true });
    throw new Error("Gemini is busy right now - try again in a few minutes.");  // Google's servers are swamped (not your fault)
  }
  const items = JSON.parse(result.response.text());       // the JSON list
  return items.map((it) => ({                             // tidy each item
    name: String(it.name || "").trim(),                   // trimmed name
    category: categories.includes(it.category) ? it.category : "Other",  // unknown shelf -> Other
    qty: count(it.qty),                                   // how many (missing -> 1; a real 0 stays 0)
    unit: String(it.unit || "").trim(),                   // package word
  })).filter((it) => it.name);                            // drop blanks
}
