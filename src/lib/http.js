const cors = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:cors});
const norm = s => String(s||"").trim().toLowerCase();

export { cors, json, norm };
