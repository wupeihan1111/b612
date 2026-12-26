// 把單字庫整理成 data/lookup.json，給 LINE 機器人查「書裡有沒有這個字」。單字庫有改就重跑一次。
// 用法（在專案資料夾）：osascript -l JavaScript tools/make_lookup.js "$PWD"
ObjC.import("Foundation");
function run([root]) {
  const read = p => $.NSString.stringWithContentsOfFileEncodingError(root + "/" + p, 4, null).js;
  const app = read("js/app.js"), from = app.indexOf("const DECKS = "), to = app.indexOf("// Each person sets their own exam date");
  if (from < 0 || to < 0) throw new Error("js/app.js 的單字庫程式位置變了，請更新這支工具");
  // 直接用網站自己的程式算 id，兩邊才會一樣
  const [DECKS, WORDS] = new Function("window", ["words", "days03-10", "book"].map(f => read(`data/${f}.js`)).join("\n") + "\n" + app.slice(from, to) + "\nreturn [DECKS, BOOK_WORDS]")({});
  const title = {}; DECKS.forEach(d => title[d.id] = d.title);
  const out = {};
  WORDS.forEach(w => out[w.w.toLowerCase()] = { id: w.id, unit: title[w.deck], w: w.w, pos: w.pos, zh: w.zh, ex: w.ex, exZh: w.exZh, tip: w.tip || "" });
  $(JSON.stringify(out)).writeToFileAtomicallyEncodingError(root + "/data/lookup.json", true, 4, null);
  return Object.keys(out).length + " 個字";
}
