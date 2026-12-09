(async () => {
  const key = new URLSearchParams(location.search).get("key");
  if (!key) { document.body.textContent = "Missing import key"; return; }
  let encoded = "", fileStatus = 0, contentType = "";
  try {
    const file = await fetch("/import-data.gz.b64", { cache: "no-store" });
    fileStatus = file.status;
    contentType = file.headers.get("content-type") || "";
    encoded = (await file.text()).trim();
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const bytes = [];
    let accumulator = 0, bits = 0;
    for (const ch of encoded.replace(/=+$/, "")) {
      const value = alphabet.indexOf(ch);
      if (value < 0) throw new Error("Invalid base64 character: " + ch);
      accumulator = (accumulator << 6) | value;
      bits += 6;
      if (bits >= 8) { bits -= 8; bytes.push((accumulator >> bits) & 255); }
    }
    const stream = new Blob([Uint8Array.from(bytes)]).stream().pipeThrough(new DecompressionStream("gzip"));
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