const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://switchrsite.xyz")
  .trim()
  .replace(/\/+$/, "");
const normalizedSiteUrl = /^https?:\/\//i.test(rawSiteUrl)
  ? rawSiteUrl
  : `https://${rawSiteUrl}`;
const parsedUrl = new URL(normalizedSiteUrl);
const host = parsedUrl.host;
const baseUrl = `${parsedUrl.protocol}//${host}`;

const payload = {
  host,
  key: "f513dbbf346f48a88ae041219951d186",
  keyLocation: `${baseUrl}/f513dbbf346f48a88ae041219951d186.txt`,
  urlList: [
    `${baseUrl}/`,
    `${baseUrl}/convert`,
    `${baseUrl}/convert/images`,
    `${baseUrl}/convert/video`,
    `${baseUrl}/convert/audio`,
    `${baseUrl}/convert/documents`,
    `${baseUrl}/convert/data`,
    `${baseUrl}/pdf-tools`,
    `${baseUrl}/compress`,
    `${baseUrl}/tools`,
    `${baseUrl}/tools/enhance`,
    `${baseUrl}/tools/archive`,
    `${baseUrl}/about`,
    `${baseUrl}/faq`,
    `${baseUrl}/privacy`,
    `${baseUrl}/terms`,
    `${baseUrl}/contact`,
  ],
};

async function submitIndexNow() {
  console.log("📡 Submitting all URLs to IndexNow (Bing, Yandex, Seznam, Naver)...");
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
    });
    if (res.status === 200 || res.status === 202) {
      console.log(`✅ Success (HTTP ${res.status} ${res.statusText}): All URLs accepted for instant indexing!`);
    } else {
      console.error(`⚠️ Response HTTP ${res.status}: ${res.statusText}`);
      const text = await res.text();
      if (text) console.error(text);
    }
  } catch (err) {
    console.error("❌ Failed to submit to IndexNow:", err);
  }
}

submitIndexNow();
