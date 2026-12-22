// Tell Bing / Yandex / Seznam (IndexNow) that pages changed. Run after a deploy:
//   node scripts/indexnow.mjs            (all URLs in the live sitemap)
//   node scripts/indexnow.mjs /blog/x    (just these paths)
const KEY = "b6e32d4a7f77e46e71a6efbc6313bd6c";
const HOST = "sampathake.in";
const paths = process.argv.slice(2);
let urls;
if (paths.length) urls = paths.map((p) => `https://${HOST}${p}`);
else {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
console.log(res.status, res.statusText, "·", urls.length, "URLs submitted");
