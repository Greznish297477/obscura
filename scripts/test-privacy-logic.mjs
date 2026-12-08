// Эмуляция Rust-логики privacy.rs для проверки семантики матчинга.
const ads = new Set(["doubleclick.net","googlesyndication.com","adservice.google.com","adnxs.com","taboola.com","outbrain.com","criteo.com","moatads.com","zedo.com","openx.net","rubiconproject.com","pubmatic.com","casalemedia.com","adform.net","amazon-adsystem.com","smartadserver.com","yieldmo.com","bidswitch.net","sovrn.com","indexww.com"]);
const trackers = new Set(["google-analytics.com","googletagmanager.com","connect.facebook.net","facebook.com/tr","scorecardresearch.com","quantserve.com","hotjar.com","mixpanel.com","segment.io","amplitude.com","newrelic.com","appsflyer.com","branch.io","mouseflow.com","fullstory.com","clarity.ms","mc.yandex.ru","counter.yadro.ru"]);
const fingerprint = new Set(["fpjs.io","fingerprintjs.com"]);
const malware = new Set(["coin-hive.com","coinhive.com"]);

function parts(url) {
  const lower = url.toLowerCase();
  let base = lower.split("?")[0].split("#")[0];
  let noScheme = base;
  for (const p of ["https://","http://"]) if (noScheme.startsWith(p)) noScheme = noScheme.slice(p.length);
  if (noScheme.startsWith("www.")) noScheme = noScheme.slice(4);
  const segs = noScheme.split("/");
  const host = (segs[0] || "").split(":")[0];
  const firstPath = segs[1] || "";
  const hostPath = firstPath ? `${host}/${firstPath}` : host;
  return [host, hostPath];
}

function hit(set, host, hostPath) {
  for (const d of set) {
    if (host === d || host.endsWith("." + d) || hostPath === d) return true;
  }
  return false;
}

function classify(url) {
  const [host, hostPath] = parts(url);
  const cats = [];
  if (hit(malware, host, hostPath)) cats.push("malware");
  if (hit(ads, host, hostPath)) cats.push("ads");
  if (hit(trackers, host, hostPath)) cats.push("trackers");
  if (hit(fingerprint, host, hostPath)) cats.push("fingerprint");
  return cats;
}

const cases = [
  ["https://doubleclick.net/pixel", ["ads"]],
  ["https://www.google-analytics.com/collect", ["trackers"]],
  ["https://coin-hive.com/", ["malware"]],
  ["https://example.com/", []],
  ["https://www.wikipedia.org/", []],
  ["https://facebook.com/tr?id=1", ["trackers"]],
  ["https://sub.doubleclick.net/x", ["ads"]],
  ["https://clarity.ms/tag", ["trackers"]],
  ["https://mc.yandex.ru/watch", ["trackers"]],
  ["https://fpjs.io/v3", ["fingerprint"]],
];

let fail = 0;
for (const [url, expected] of cases) {
  const got = classify(url);
  const ok = JSON.stringify(got) === JSON.stringify(expected);
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${url}  -> [${got}]  (expected [${expected}])`);
}
console.log(fail === 0 ? "\nВСЕ ТЕСТЫ ПРОЙДЕНЫ" : `\n${fail} ПРОВАЛОВ`);
process.exit(fail === 0 ? 0 : 1);
