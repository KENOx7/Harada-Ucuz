// Marketlərdən gələn mətn heç vaxt innerHTML ilə yazılmır (XSS olmasın).
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    // aria-* və data-* DOM xassəsi yox, atributdur.
    if (/^(aria|data)-/.test(key)) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export function picture(url) {
  return url
    ? el("img", { src: url, alt: "", loading: "lazy", className: "picture" })
    : el("div", { className: "picture muted", textContent: "şəkil yoxdur" });
}

export async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw Object.assign(new Error(data?.error?.message ?? "Xəta"), { status: res.status });
  return data;
}
