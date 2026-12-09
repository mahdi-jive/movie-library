(() => {
  const params = new URLSearchParams(location.search);
  const key = params.get("key");
  const data = params.get("data");
  if (!key || !data) return;
  fetch("/__bulk-import?key=" + encodeURIComponent(key) + "&data=" + encodeURIComponent(data))
    .then(async response => {
      const body = await response.text();
      document.body.innerHTML = "";
      const output = document.createElement("pre");
      output.textContent = response.status + " " + body;
      document.body.appendChild(output);
    })
    .catch(error => { document.body.textContent = String(error); });
})();