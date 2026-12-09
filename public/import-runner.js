(async () => {
  const key = new URLSearchParams(location.search).get("key");
  if (!key) { document.body.textContent = "Missing import key"; return; }
  let encoded = "", fileStatus = 0, contentType = "";
  try {
    const file = await fetch("/import-data.gz.b64", { cache: "no-store" });
    fileStatus = file.status;
    contentType = file.headers.get("content-type") || "";
    encoded = (await file.text()).trim();
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      throw new Error("Bad base64 source: status=" + fileStatus + ", type=" + contentType + ", length=" + encoded.length + ", start=" + encoded.slice(0,40));
    }
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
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
    document.body.textContent = "IMPORT_ERROR: " + String(error) + " | fileStatus=" + fileStatus + " type=" + contentType + " len=" + encoded.length + " start=" + encoded.slice(0,40) + " end=" + encoded.slice(-40);
  }
})();