import { api, el, picture } from "/common.js";

const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem("token");

function side(offer) {
  return el(
    "div",
    {},
    picture(offer.imageUrl),
    el("div", { className: "name", textContent: offer.name }),
    el("div", {}, el("a", { href: offer.sourceUrl, target: "_blank", rel: "noopener", textContent: offer.store })),
    el("div", { className: "muted", textContent: `${offer.size ?? "ölçü yoxdur"} · ${offer.price ?? "—"} ₼` }),
  );
}

function reviewCard(review) {
  const label =
    review.kind === "AUTO" ? "Bot birləşdirib. Eyni məhsuldur?" : `${review.score}% oxşar. Eyni məhsuldur?`;
  const note = el("input", { placeholder: "Niyə səhvdir? (istəyə bağlı)", value: review.note ?? "", maxLength: 500 });
  const box = el(
    "article",
    { className: "review" },
    el("span", { className: "tag", textContent: label }),
    el("div", { className: "pair" }, side(review.offer), side(review.otherOffer)),
  );

  if (!review.verdict) {
    const decide = async (verdict) => {
      try {
        const body = { verdict, ...(note.value.trim() && { note: note.value.trim() }) };
        await api(`/admin/matches/${review.id}`, { method: "POST", body, token });
        box.remove();
        // Səhifədəkilər bitəndə növbəti dəstəni gətir.
        if (!$("reviews").children.length) load();
      } catch (err) {
        alert(err.message);
      }
    };
    box.append(
      el(
        "div",
        { className: "actions" },
        el("button", { className: "yes", textContent: "✓ Düz", onclick: () => decide("CORRECT") }),
        el("button", { className: "no", textContent: "✗ Səhv", onclick: () => decide("WRONG") }),
        note,
      ),
    );
  } else if (review.note) {
    box.append(el("p", { className: "muted", textContent: `Qeyd: ${review.note}` }));
  }
  return box;
}

// Eyni mal ola biləcək bütün elanlar bir kartda: lazım olmayanın işarəsi götürülür.
function groupCard(group) {
  const picks = group.products.map(({ productId, offers }) => {
    const box = el("input", { type: "checkbox", checked: true, value: productId });
    return { box, view: el("label", { className: "member" }, box, ...offers.map(side)) };
  });
  const selected = () => picks.filter((p) => p.box.checked).map((p) => p.box.value);

  const decide = async (productIds) => {
    try {
      await api("/admin/match-groups", { method: "POST", body: { reviewIds: group.reviewIds, productIds }, token });
      card.remove();
      // Birləşmə digər kartları dəyişə bilər, ona görə siyahı təzələnir.
      if (productIds.length || !$("reviews").children.length) load();
    } catch (err) {
      alert(err.message);
    }
  };
  const yes = el("button", { className: "yes", textContent: "✓ İşarələnənlər eyni maldır", onclick: () => decide(selected()) });
  const no = el("button", { className: "no", textContent: "✗ Hamısı fərqlidir", onclick: () => decide([]) });
  for (const { box } of picks) box.onchange = () => (yes.disabled = selected().length < 2);

  const card = el(
    "article",
    { className: "review" },
    el("span", {
      className: "tag",
      textContent: `${
        group.minScore === group.maxScore ? group.maxScore : `${group.minScore}–${group.maxScore}`
      }% oxşar. Eyni maldır?${group.products.length > 2 ? " Fərqli olanın işarəsini götür." : ""}`,
    }),
    el("div", { className: "members" }, ...picks.map((p) => p.view)),
    el("div", { className: "actions" }, yes, no),
  );
  return card;
}

async function load() {
  const grouped = $("kind").value === "SUGGESTED" && $("statusFilter").value === "pending";
  const query = new URLSearchParams({ kind: $("kind").value, status: $("statusFilter").value, limit: 20 });
  try {
    if (grouped) query.delete("kind"), query.delete("status");
    const { data, total } = await api(`/admin/${grouped ? "match-groups" : "matches"}?${query}`, { token });
    $("login").hidden = true;
    $("panel").hidden = false;
    $("count").textContent = grouped ? `${total} sual` : `${total} ədəd`;
    $("reviews").replaceChildren(...data.map(grouped ? groupCard : reviewCard));
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      sessionStorage.removeItem("token");
      $("login").hidden = false;
      $("panel").hidden = true;
    }
    $("loginError").textContent = err.message;
  }
}

$("login").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const body = { email: $("email").value, password: $("password").value };
    token = (await api("/auth/login", { method: "POST", body })).token;
    sessionStorage.setItem("token", token);
    $("loginError").textContent = "";
    load();
  } catch (err) {
    $("loginError").textContent = err.message;
  }
});
$("kind").addEventListener("change", load);
$("statusFilter").addEventListener("change", load);
if (token) load();
