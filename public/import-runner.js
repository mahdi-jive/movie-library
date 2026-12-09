(async () => {
  const key = new URLSearchParams(location.search).get("key");
  if (!key) { document.body.textContent = "Missing import key"; return; }
  try {
    const encoded = await (await fetch("/import-data.gz.b64", { cache: "no-store" })).text();
    const bytes = Uint8Array.from(atob(encoded.trim()), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const films = JSON.parse(await new Response(stream).text());
    const results = [];
    for (const film of films) {
      const endpoint = "/__bulk-import?key=" + encodeURIComponent(key) + "&data=" + encodeURIComponent(JSON.stringify(film));
      const response = await fetch(endpoint, { cache: "no-store" });
      let result;
      try { result = await response.json(); } catch { result = { error: await response.text() }; }
      results.push({ title: film.title_original, status: response.status, result });
    }
    document.body.innerHTML = "";
    const output = document.createElement("pre");
    output.textContent = JSON.stringify({ total: films.length, results }, null, 2);
    document.body.appendChild(output);
  } catch (error) {
    document.body.textContent = "IMPORT_ERROR: " + String(error);
  }
})();