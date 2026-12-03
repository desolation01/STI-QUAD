"use strict";

const $ = (selector) => document.querySelector(selector);
const esc = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const paths = {
  feed: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  explore:
    '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
  messages:
    '<path d="M21 11a8.5 8.5 0 0 1-9 8.5 11 11 0 0 1-4-.8L3 20l1.1-4.5A8.1 8.1 0 0 1 3 11a9 9 0 0 1 18 0Z"/><path d="M8 10h8m-8 4h5"/>',
  save: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  bell: '<path d="M5 9a7 7 0 0 1 14 0c0 5 1 6 2 8H3c1-2 2-3 2-8Zm5 11q2 2 4 0"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m5 15 11-11 4 4L9 19l-5 1zM14 6l4 4"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.3"/><path d="m3 17 5-5 3 3 4-5 6 7"/>',
  hash: '<path d="M10 3 7 21m10-18-3 18M4 9h16M3 15h16"/>',
  smile:
    '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M8 9h.01m8 0h.01"/>',
  send: '<path d="m21 3-6 18-4-8-8-4 18-6ZM11 13 21 3"/>',
  heart:
    '<path d="M20.5 5.5c-2.4-2.4-6.1-1.6-8.5 1-2.4-2.6-6.1-3.4-8.5-1-2.3 2.4-1.5 6 .6 8L12 21l7.9-7.5c2.1-2 2.9-5.6.6-8Z"/>',
  comment:
    '<path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 11 11 0 0 1-4-.8L3 21l1.3-4.8A8.3 8.3 0 0 1 3 11.5a9 9 0 0 1 18 0z"/>',
  repost:
    '<path d="m2 8 4-4 4 4M6 4v11a3 3 0 0 0 3 3h2m11-2-4 4-4-4m4 4V9a3 3 0 0 0-3-3h-2"/>',
  share:
    '<path d="M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="4" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="20" cy="12" r="1.8"/></g>',
  spark:
    '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2q0-5 7-5t7 5v2m0-15q5 1 3 6m-1 3q4 1 4 6"/>',
  location:
    '<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  upRight: '<path d="M6 18 18 6M6 6h12v12"/>',
  trend: '<path d="m2 17 7-7 4 4 9-10m-7 0h7v7"/>',
  book: '<path d="M12 6q-4-4-10-2v14q6-2 10 2 4-4 10-2V4q-6-2-10 2v14"/>',
  art: '<path d="m3 21 2-6L17 3a2 2 0 0 1 4 4L9 19zM14 6l4 4"/>',
  leaf: '<path d="M4 18C-1 8 9 3 21 3c0 11-6 18-15 15m-3 3L15 9"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  filter:
    '<path d="M3 7h8m5 0h5M3 17h3m5 0h10"/><circle cx="13.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  back: '<path d="m13 5-7 7 7 7M6 12h15"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  bolt: '<path d="m14 2-11 12h8l-1 8 11-13h-8z"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5"/>',
  music:
    '<path d="M9 18V5l11-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  logout: '<path d="M10 3H4v18h6m4-15 6 6-6 6m-5-6h11"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
};
const icon = (name, size = 20) =>
  '<svg class="icon" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[name] +
  "</svg>";
let state,
  feedTab = "For you",
  sorting = "Recommended",
  attachment = "",
  draft = "",
  draftCircle = "Campus Life",
  searchTerm = "",
  toastTimer,
  generation = 0,
  pending = 0;
let mutations = Promise.resolve();
const modal = $("#modal");
const phoneLayout = matchMedia(
  "(max-width: 700px), (pointer: coarse) and (orientation: landscape) and (max-width: 950px) and (max-height: 540px)",
);
const sheetOpen = () => modal.open && !!modal.querySelector(".compose-sheet");
modal.addEventListener("close", () => {
  if (!modal.open) modal.replaceChildren();
});

const who = (id) => state.people.find((p) => p.id === Number(id));
const mine = () => who(state.me);
function campusLabel(person, compact = false) {
  if (!person.campus) return "";
  const label = compact ? person.campus.replace(/^STI (?:College )?/, "") : person.campus;
  return `<span class="campus-label" title="${esc(person.campus)}">${icon("location", 13)}${esc(label)}</span>`;
}
const circleIcons = ["leaf", "book", "art", "music"];
const avatar = (p, size = "") =>
  p.avatarUrl || p.avatar
    ? '<img class="avatar ' +
      size +
      '" src="' + esc(p.avatarUrl || "/assets/" + p.avatar + ".jpg") + '" alt="">'
    : '<span class="avatar initials ' +
      size +
      '">' +
      esc(
        p.name
          .split(/\s+/)
          .map((s) => s[0])
          .slice(0, 2)
          .join("")
          .toUpperCase(),
      ) +
      "</span>";
const attribute = (key, value) => "data-" + key + '="' + esc(value) + '"';
const act = (action, extra = "") => 'data-act="' + action + '" ' + extra;
const profileLink = (p, content, cls = "") =>
  '<a class="' + cls + '" href="#profile/' + p.id + '">' + content + "</a>";
function timeAgo(ts) {
  const minutes = Math.max(0, Math.floor((Date.now() / 1000 - ts) / 60));
  if (minutes < 1) return "now";
  if (minutes < 60) return minutes + "m";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h";
  return Math.floor(minutes / 1440) + "d";
}
const route = () => {
  const [page = "feed", ...parts] = location.hash.slice(1).split("/");
  try {
    return { page: page || "feed", id: decodeURIComponent(parts.join("/")) };
  } catch {
    return { page: "unavailable", id: "" };
  }
};
function motion(element, name) {
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  element.classList.add(name);
  element.addEventListener(
    "animationend",
    () => element.classList.remove(name),
    { once: true },
  );
}
function toast(message) {
  if (sheetOpen()) {
    $(".sheet-error").textContent = message;
    return;
  }
  $("#toast").textContent = message;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 2700);
}
function update(data) {
  pending++;
  generation++;
  const task = mutations
    .then(async () => {
      if (quadCloud) {
        await quadCloud.action(data, state);
        state = await loadState();
        return;
      }
      const r = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const next = await r.json();
      if (!r.ok) throw Error(next.error || "Could not save this change.");
      state = next;
    })
    .finally(() => {
      pending--;
      generation++;
      if (refreshNeeded) queueMicrotask(flushRefresh);
    });
  mutations = task.catch(() => {});
  return task;
}
function openModal(title, content, wide = "") {
  modal.innerHTML =
    '<div class="dialog-inner ' +
    wide +
    '"><div class="dialog-head"><h2 id="dialog-title">' +
    esc(title) +
    '</h2><button class="icon-btn" ' +
    act("close") +
    ' aria-label="Close">' +
    icon("close") +
    "</button></div>" +
    content +
    "</div>";
  if (!modal.open) modal.showModal();
}
const close = () => {
  if (modal.open) modal.close();
};
const navItems = [
  ["feed", "feed", "Home"],
  ["explore", "explore", "Explore"],
  ["messages", "messages", "Messages"],
  ["notifications", "bell", "Notifications"],
  ["bookmarks", "save", "Bookmarks"],
  ["profile", "user", "Profile"],
];
const brand =
  '<a class="brand" href="#feed" aria-label="STI Quad home"><img src="/assets/sti-logo.png" alt="STI"><span>quad<span class="brand-dot">.</span></span></a>';

function header() {
  $("#header").innerHTML = `<div class="top-inner">${brand}
    <button class="mobile-search icon-btn" ${act("search")} aria-label="Search STI Quad">${icon("search")}</button>
    <button class="bell icon-btn" ${act("notifications")} aria-label="Notifications">${icon("bell")}${unread() ? "<i></i>" : ""}</button>
    <button class="account" ${act("account")} aria-label="Open account menu">${avatar(mine(), "small")}</button></div>`;
}

function unread() {
  return state.messages.filter((m) => m.recipient === state.me && !m.seen)
    .length;
}

function navigation() {
  const { page, id } = route();
  const me = mine();
  function link([key, glyph, label], mobile = false) {
    const current = page === key && (key !== "profile" || Number(id) === me.id);
    const badge =
      key === "messages" && unread() ? `<i class="count">${unread()}</i>` : "";
    const contents =
      icon(glyph, mobile ? 23 : 22) + `<span>${label}</span>` + badge;
    if (key === "notifications")
      return `<button class="nav-item" ${act("notifications")} aria-label="${label}">${contents}</button>`;
    return `<a class="nav-item ${current ? "active" : ""}" href="#${key}${key === "profile" ? "/" + me.id : ""}" aria-label="${label}" ${current ? 'aria-current="page"' : ""}>${contents}</a>`;
  }
  const spaces = state.circles
    .map(
      (name, i) =>
        `<a class="space-link ${page === "space" && id === name ? "selected" : ""}" href="#space/${encodeURIComponent(name)}"><span class="space-icon tone${i}">${icon(circleIcons[i], 15)}</span>${esc(name)}</a>`,
    )
    .join("");
  $("#sidebar").innerHTML =
    `${brand}<nav aria-label="Main navigation"><button class="nav-item sidebar-search" ${act("search")} aria-label="Search STI Quad">${icon("search", 22)}</button>${navItems.map((item) => link(item)).join("")}</nav>
    <button class="primary new-post" ${act("new-post")} aria-label="Create post">${icon("edit", 18)}<span>Create post</span></button>
    <div class="space-list"><h3 class="eyebrow">Campus spaces</h3>${spaces}</div>
    <button class="side-account" ${act("account")} aria-label="Account settings for ${esc(me.name)}">${avatar(me, "small")}<span><b>${esc(me.name)}</b><small>@${esc(me.handle)}</small></span>${icon("more", 18)}</button>`;
  const mobileItems = navItems.filter(([key]) =>
    ["feed", "explore", "messages", "profile"].includes(key),
  );
  const mobileLinks = mobileItems.map((item) => link(item, true));
  mobileLinks.splice(
    2,
    0,
    `<button class="mobile-create" ${act("new-post")} aria-label="Create post">${icon("plus", 25)}</button>`,
  );
  $("#mobile-nav").innerHTML = mobileLinks.join("");
}
function searchbar() {
  return `<form class="searchbar" id="global-search">${icon("search", 18)}<input id="query" aria-label="Search STI Quad" type="search" placeholder="Search STI Quad" maxlength="100" value="${esc(searchTerm)}"><kbd>/</kbd></form>`;
}
function spotlight() {
  return `<button class="poster" ${act("spotlight")} aria-label="View After Hours campus event">
    <span class="poster-label">${icon("bolt", 12)} Campus spotlight</span>
    <span class="poster-type">After<br>Hours<span>.</span></span>
    <span class="poster-foot"><span>${icon("music", 14)} Campus Radio</span><b>${icon("upRight", 15)}</b></span></button>`;
}
function trendingTags() {
  const counts = new Map();
  for (const p of state.posts) {
    const words = new Set([
      p.circle.replace(/\s/g, ""),
      ...(p.body.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.slice(1)),
    ]);
    for (const word of words) {
      const key = word.toLowerCase();
      const item = counts.get(key) || { tag: word, label: p.circle, score: 0 };
      item.score += 1 + p.likes + p.reposts;
      counts.set(key, item);
    }
  }
  return [...counts.values()].sort((a, b) => b.score - a.score).slice(0, 3);
}
function followBtn(p, short = false) {
  return (
    "<button " +
    act("follow", 'data-uid="' + p.id + '"') +
    ' class="follow-btn ' +
    (p.following ? "is-following" : "") +
    '" aria-label="' +
    (p.following ? "Unfollow " : "Follow ") +
    esc(p.name) +
    '">' +
    (p.following ? icon("check", 14) : icon("plus", 14)) +
    (p.following ? (short ? "" : "Following") : "Follow") +
    "</button>"
  );
}
function personRow(p) {
  return (
    '<div class="person-row">' +
    profileLink(p, avatar(p, "small")) +
    '<div class="person-info">' +
    profileLink(p, esc(p.name), "person-name") +
    "<small>@" +
    esc(p.handle) +
    "</small></div>" +
    (p.id !== state.me ? followBtn(p, true) : "") +
    "</div>"
  );
}
function trendsCard() {
  return (
    '<section class="rail-card"><div class="rail-title"><span class="rail-icon">' +
    icon("trend", 17) +
    "</span><h2>Trending at STI</h2></div>" +
    trendingTags()
      .map(
        ({ tag, label }, i) =>
          '<button class="trend-item" ' +
          act("tag", attribute("tag", tag)) +
          '><span class="trend-num">0' +
          (i + 1) +
          "</span><span><b>#" +
          tag +
          "</b><small>" +
          label +
          "</small></span></button>",
      )
      .join("") +
    "</section>"
  );
}
function rail() {
  const priority = [3, 5, 7];
  const suggestions = state.people
    .filter((p) => p.id !== state.me && !p.guest && !p.following)
    .sort(
      (a, b) =>
        Number(priority.includes(b.id)) - Number(priority.includes(a.id)),
    )
    .slice(0, 3);
  $("#rail").innerHTML =
    searchbar() +
    spotlight() +
    trendsCard() +
    '<section class="rail-card people-card"><div class="rail-title"><span class="rail-icon mint">' +
    icon("users", 17) +
    "</span><h2>Who to follow</h2></div>" +
    suggestions.map(personRow).join("") +
    '<a class="see-all" href="#people">See all students ' +
    icon("arrow", 14) +
    "</a></section>";
}
function prose(body) {
  return esc(body).replace(
    /#([\p{L}\p{N}_]+)/gu,
    (_, tag) =>
      '<a class="tag" href="#search/' +
      encodeURIComponent("#" + tag) +
      '">#' +
      tag +
      "</a>",
  );
}
function postCard(p, attribution = "") {
  const author = who(p.uid);
  const comments = state.replies.filter((c) => c.pid === p.id).length;
  const responders = [
    ...new Set(
      state.replies
        .filter((reply) => reply.pid === p.id)
        .map((reply) => reply.uid),
    ),
  ]
    .map(who)
    .filter(Boolean);
  const replyPreview =
    !responders.length || route().page === "post"
      ? ""
      : `<button class="reply-preview" ${act("comments", attribute("pid", p.id))}><span class="reply-faces">${responders
          .slice(0, 2)
          .map((person) => avatar(person))
          .join(
            "",
          )}</span><span><b>${esc(responders[0].name.split(" ")[0])}</b>${responders.length > 1 ? " and " + (responders.length === 2 ? esc(responders[1].name.split(" ")[0]) : responders.length - 1 + " others") : ""} replied</span>${icon("arrow", 13)}</button>`;
  const quickFollow =
    author.id === state.me || author.following
      ? ""
      : `<button class="quick-follow" ${act("follow", attribute("uid", author.id))} aria-label="Follow ${esc(author.name)}">${icon("plus", 11)}</button>`;
  const meta =
    '<div class="post-author">' +
    profileLink(author, esc(author.name), "person-name") +
    campusLabel(author, true) +
    '<span class="byline">@' +
    esc(author.handle) +
    "<i>·</i>" +
    timeAgo(p.created) +
    "</span></div>";
  const index = state.circles.indexOf(p.circle);
  const reaction = (name, ic, n, on, label) =>
    '<button class="action ' +
    (on ? "chosen " + name : "") +
    '" ' +
    act(name, 'data-pid="' + p.id + '"') +
    ' aria-label="' +
    label +
    '" ' +
    (["like", "repost", "save"].includes(name)
      ? 'aria-pressed="' + !!on + '"'
      : "") +
    ">" +
    icon(ic, 20) +
    (n !== null ? "<span>" + n + "</span>" : "") +
    "</button>";
  return (
    '<article class="post card">' +
    (attribution
      ? '<div class="attribution">' +
        icon("repost", 13) +
        esc(attribution) +
        " reposted</div>"
      : "") +
    '<div class="post-top"><div class="post-avatar">' +
    profileLink(author, avatar(author)) +
    quickFollow +
    "</div>" +
    '<div class="post-id">' +
    meta +
    '<a class="circle-tag tone' +
    index +
    '" href="#space/' +
    encodeURIComponent(p.circle) +
    '">' +
    icon(circleIcons[index], 11) +
    esc(p.circle) +
    '</a></div><button class="icon-btn more" ' +
    act("post-menu", 'data-pid="' + p.id + '"') +
    ' aria-label="Post options">' +
    icon("more", 19) +
    '</button></div><p class="post-text">' +
    prose(p.body) +
    "</p>" +
    (p.image
      ? '<button class="post-image" ' +
        act("photo", 'data-pid="' + p.id + '"') +
        ' aria-label="Open post photo"><img alt="' +
        esc(p.location || "Photo shared by " + author.name) +
        '" src="' +
        esc(p.image) +
        '">' +
        (p.location
          ? '<span class="image-location">' +
            icon("location", 13) +
            esc(p.location) +
            "</span>"
          : "") +
        "</button>"
      : "") +
    '<div class="post-actions">' +
    reaction("like", "heart", p.likes, p.liked, "Like post") +
    reaction("comments", "comment", comments, false, "View comments") +
    reaction("repost", "repost", p.reposts, p.reposted, "Repost") +
    '<span class="action-spacer"></span>' +
    reaction("save", "save", null, p.saved, "Bookmark post") +
    reaction("share", "share", null, false, "Share post") +
    "</div>" +
    replyPreview +
    "</article>"
  );
}
function activeSpace() {
  const { page, id } = route();
  return page === "space" && state.circles.includes(id) ? id : "";
}
function composer() {
  const space = activeSpace();
  return (
    '<form class="composer card" id="compose"><div class="compose-input">' +
    avatar(mine()) +
    '<textarea aria-label="Write a post" id="post-body" maxlength="1200" rows="1" placeholder="What’s happening at STI?">' +
    esc(draft) +
    "</textarea></div>" +
    (attachment
      ? '<div class="attachment"><img src="' +
        attachment +
        '" alt="Attached photo"><button type="button" class="icon-btn" ' +
        act("remove-photo") +
        ' aria-label="Remove photo">' +
        icon("close", 16) +
        "</button></div>"
      : "") +
    '<div class="compose-tools"><div class="tools-left"><label class="tool" title="Add a photo">' +
    icon("image", 18) +
    '<span>Photo</span><input id="upload" type="file" accept="image/jpeg,image/png,image/webp"></label><button type="button" class="tool" ' +
    (space ? 'disabled title="Posting in this space">' : act("topic") + ' title="Choose campus space">') +
    icon("hash", 18) +
    "<span>" +
    (space ? esc(space) : draftCircle === "Campus Life" ? "Topic" : esc(draftCircle)) +
    '</span></button><button type="button" class="tool emoji-tool" ' +
    act("emoji") +
    ' aria-label="Add emoji">' +
    icon("smile", 18) +
    '</button></div><button class="primary publish" type="submit">Post ' +
    icon("send", 14) +
    "</button></div></form>"
  );
}
const empty = (ic, title, body) =>
  '<div class="empty card">' +
  icon(ic, 28) +
  "<h3>" +
  esc(title) +
  "</h3><p>" +
  esc(body) +
  "</p></div>";
const heading = (title, action = "") =>
  '<div class="section-heading"><h1>' +
  esc(title) +
  "</h1>" +
  action +
  "</div>";
function feedPosts(posts, mode = "", uid = 0) {
  const following = new Set(
    state.people.filter((p) => p.following).map((p) => p.id),
  );
  let result = posts
    .map((p) => {
      let rep = null;
      if (mode === "following")
        rep = state.reposts.find((r) => r.pid === p.id && following.has(r.uid));
      if (mode === "profile")
        rep = state.reposts.find((r) => r.pid === p.id && r.uid === uid);
      return { p, rep, stamp: Math.max(p.created, rep?.created || 0) };
    })
    .filter(({ p, rep }) =>
      mode === "following"
        ? following.has(p.uid) || rep
        : mode === "profile"
          ? p.uid === uid || rep
          : true,
    );
  if (mode === "For you" && sorting === "Recommended") {
    const score = ({ p }) =>
      p.created + p.likes * 90 + (following.has(p.uid) ? 480 : 0);
    result.sort((a, b) => score(b) - score(a));
  } else result.sort((a, b) => b.stamp - a.stamp || b.p.id - a.p.id);
  return result.length
    ? result
        .map(({ p, rep }) =>
          postCard(p, rep && rep.uid !== p.uid ? who(rep.uid)?.name : ""),
        )
        .join("")
    : empty(
        "comment",
        "No posts yet",
        mode === "following"
          ? "Follow students to see their posts and reposts here."
          : "Posts will appear here.",
      );
}
function comments(p) {
  const replies = state.replies.filter((r) => r.pid === p.id);
  return (
    '<section class="card comments"><h2>Comments · ' +
    replies.length +
    '</h2><form id="reply-form" data-pid="' +
    p.id +
    '" class="inline-form"><input name="body" maxlength="1200" required placeholder="Write a comment…" aria-label="Write a comment"><button class="primary">Reply</button></form>' +
    replies
      .map((r) => {
        const u = who(r.uid);
        return (
          '<div class="reply">' +
          profileLink(u, avatar(u, "small")) +
          "<div>" +
          profileLink(u, esc(u.name), "person-name") +
          " <small>" +
          timeAgo(r.created) +
          "</small><p>" +
          prose(r.body) +
          "</p></div></div>"
        );
      })
      .join("") +
    "</section>"
  );
}
const liveHighlights = () => (state.highlights || []).filter(h => h.expires*1000>Date.now());
const audienceNames = {public:"Public · STI Quad",private:"Private · Only me",close_friends:"Close friends"};
function highlights() {
  if (!quadCloud) return "";
  const items = liveHighlights().map((h,i)=>{
    const person = h.author || who(h.uid);
    return `<button class="highlight shade-${i%3}" ${act("highlight",attribute("pid",h.id))} aria-label="View highlight by ${esc(person.name)}"><span class="highlight-ring">${avatar(person)}</span><span class="highlight-name">${esc(person.name.split(" ")[0])}</span></button>`;
  }).join("");
  return `<section class="highlights" aria-label="STI highlights"><h2>STI highlights</h2><div class="highlight-strip"><button class="highlight add-highlight" ${act("new-highlight")}><span class="highlight-ring">${avatar(mine())}<i>${icon("plus",13)}</i></span><span class="highlight-name">Add highlight</span></button>${items}</div></section>`;
}
function manageButtons(kind,id,archived=false,expired=false) {
  const button = (operation,label)=>`<button class="choice" ${act("manage-item",`data-kind="${kind}" data-pid="${id}" data-op="${operation}"`)}>${label}</button>`;
  return (expired ? "" : button(archived?"restore":"archive",archived?"Restore":"Archive")) + button("delete","Delete");
}
async function showArchive() {
  const items = await quadCloud.archived();
  openModal("Your archive",items.length ? items.map(p=>`<section class="archive-item"><b>${p.kind==="post"?"Post":"Highlight"}</b><p>${esc(p.body || "Photo")}</p>${manageButtons(p.kind,p.item_id,true,p.expires && p.expires*1000<=Date.now())}</section>`).join("") : '<p>Your archive is empty.</p>');
}
async function showHighlight(pid) {
  const all = liveHighlights(), index = all.findIndex(h=>h.id===pid);
  if (index<0) return;
  const h=all[index], person=h.author || who(h.uid);
  openModal("STI highlights",`<div data-story="${pid}">Loading highlight…</div>`);
  const item = await quadCloud.readHighlight(pid);
  if (!modal.open || !modal.querySelector(`[data-story="${pid}"]`)) return;
  if (h.expires*1000<=Date.now()) { close();return; }
  const step = (i,label)=>all[i] ? `<button class="outline" ${act("highlight",attribute("pid",all[i].id))}>${label}</button>` : "";
  openModal("STI highlights",`<div data-story="${pid}"><div class="highlight-author">${avatar(person)}<div><b>${esc(person.name)}</b><small>${audienceNames[h.audience]} · ${timeAgo(h.created)}</small></div></div>
    ${item.image?`<img class="highlight-photo" src="${esc(item.image)}" alt="Highlight photo">`:""}<p class="highlight-copy">${prose(item.body)}</p>
    <div class="highlight-controls">${step(index-1,"Previous")}${step(index+1,"Next")}</div>${h.uid===state.me?manageButtons("highlight",pid):""}</div>`);
}
let highlightExpiry;
function scheduleHighlights() {
  clearTimeout(highlightExpiry);
  const active=liveHighlights(), openId=Number(modal.querySelector("[data-story]")?.dataset.story);
  if (openId && !active.some(h=>h.id===openId)) close();
  if (active.length) highlightExpiry=setTimeout(()=>{
    const section=document.querySelector("section.highlights");
    if (section) section.outerHTML=highlights();
    scheduleHighlights();
  },Math.max(1,Math.min(...active.map(h=>h.expires))*1000-Date.now()+10));
}
function composeSheet() {
  openModal(
    activeSpace() ? "Post in " + activeSpace() : "New post",
    composer() +
      '<div class="compose-picker"></div><p class="sheet-error" role="alert"></p>',
    "compose-sheet",
  );
}

function composeChoices(title, content) {
  if (sheetOpen()) {
    $(".compose-picker").innerHTML = `<h3>${esc(title)}</h3>${content}`;
    $(".compose-picker").scrollIntoView({ block: "nearest" });
  } else openModal(title, content);
}

function refreshComposer() {
  if (sheetOpen()) composeSheet();
  else {
    close();
    main();
  }
}

function homeFeed() {
  const tabs = ["For you", "Following"]
    .map(
      (t) =>
        `<button class="${feedTab === t ? "selected" : ""}" ${act("tab", attribute("tab", t))} aria-pressed="${feedTab === t}">${t}</button>`,
    )
    .join("");
  return (
    heading(
      "Home feed",
      `<button class="sort-btn" ${act("sort")} aria-label="Feed preferences">${icon("filter", 18)}</button>`,
    ) +
    highlights() +
    (phoneLayout.matches ? "" : composer()) +
    `<div class="feed-tabs">${tabs}${phoneLayout.matches ? `<button class="tab-options" ${act("sort")} aria-label="Feed preferences">${icon("filter", 17)}</button>` : ""}</div><section class="posts">${feedPosts(state.posts, feedTab === "Following" ? "following" : "For you")}</section>`
  );
}

function main() {
  const { page, id } = route();
  let html = "";
  if (page === "feed") {
    html = homeFeed();
  } else if (page === "profile") {
    const p = who(id);
    html = !p
      ? empty("user", "Profile unavailable", "Choose a student from Explore.")
      : heading(p.id === state.me ? "My Profile" : "Student Profile") +
        '<section class="card profile-card"><div class="cover">' + (p.bannerUrl ? '<img src="' + esc(p.bannerUrl) + '" alt="Profile banner">' : '') + '</div><div class="profile-content">' +
        '<div class="profile-header-row">' + avatar(p, "large") +
        '<div class="profile-actions">' +
        (p.id === state.me
          ? '<button class="outline" ' +
            act("edit-profile") +
            ">Edit profile</button>" + (quadCloud ? `<button class="outline" ${act("archive-list")}>Archive</button>` : "")
          : followBtn(p) + (quadCloud && state.me ? `<button class="outline" ${act("friend",attribute("uid",p.id))} aria-pressed="${!!state.closeFriend}">${state.closeFriend?"Remove close friend":"Add close friend"}</button>` : "") +
            '<a class="outline" href="#messages/' +
            p.id +
            '">' +
            icon("messages", 16) +
            " Message</a>") +
        "</div></div><h2>" +
        esc(p.name) +
        "</h2><small>@" +
        esc(p.handle) +
        "</small>" +
        (p.bio ? "<p>" + esc(p.bio) + "</p>" : "") +
        '<div class="profile-meta">' +
        icon("cap", 16) +
        esc([p.major, p.study_year].filter(Boolean).join(" · ") || "Student") +
        campusLabel(p) +
        '</div><div class="stats"><b>' +
        p.followers +
        "</b> followers <b>" +
        p.follows +
        '</b> following</div></div></section><h2 class="subheading">Timeline</h2><section class="posts">' +
        feedPosts(state.posts, "profile", p.id) +
        "</section>";
  } else if (page === "bookmarks") {
    const saved = state.posts.filter((p) => p.saved);
    html =
      heading("Bookmarks") +
      (saved.length
        ? '<div class="posts">' + feedPosts(saved) + "</div>"
        : empty(
            "save",
            "Your saved posts",
            "Tap the bookmark on any post to keep it here.",
          ));
  } else if (page === "space") {
    html =
      heading(id, activeSpace() ? `<button class="primary" ${act("new-post")} aria-label="Post in ${esc(id)}">${icon("edit", 16)} Post</button>` : "") +
      '<div class="posts">' +
      feedPosts(state.posts.filter((p) => p.circle === id)) +
      "</div>";
  } else if (page === "post") {
    const p = state.posts.find((p) => p.id === Number(id));
    html =
      heading(
        "Conversation",
        '<a class="outline" href="#feed">' + icon("back", 15) + " Feed</a>",
      ) +
      (p
        ? postCard(p) + comments(p)
        : empty("comment", "Post unavailable", "Return to your campus feed."));
  } else if (page === "explore" || page === "search" || page === "people") {
    const term = page === "search" ? id.trim().toLowerCase() : "";
    const match = (str) => str.toLowerCase().includes(term);
    const people = state.people.filter(
      (p) =>
        p.id !== state.me && match(p.name + " @" + p.handle + " " + p.major),
    );
    const posts = state.posts.filter((p) =>
      match(
        p.body + " #" + p.circle.replace(/\s/g, "") + " " + who(p.uid).name,
      ),
    );
    html =
      heading(
        page === "search"
          ? "Search results"
          : page === "people"
            ? "Students"
            : "Explore",
      ) +
      (page === "search"
        ? '<p class="section-note">Results for “' + esc(id) + "”</p>"
        : "");
    if (page === "explore")
      html +=
        '<div class="space-grid">' +
        state.circles
          .map(
            (c, i) =>
              '<a class="card" href="#space/' +
              encodeURIComponent(c) +
              '"><span class="space-icon tone' +
              i +
              '">' +
              icon(circleIcons[i], 20) +
              "</span>" +
              esc(c) +
              icon("upRight", 15) +
              "</a>",
          )
          .join("") +
        "</div>";
    if (page === "explore")
      html += `<div class="mobile-discovery">${spotlight()}${trendsCard()}</div>`;
    if (people.length)
      html +=
        '<section class="card directory"><h2>Students</h2>' +
        (page === "explore" ? people.slice(0, 3) : people)
          .map(personRow)
          .join("") +
        (page === "explore"
          ? '<a class="see-all" href="#people">View all students ' +
            icon("arrow", 14) +
            "</a>"
          : "") +
        "</section>";
    if (page !== "people" && posts.length)
      html +=
        '<h2 class="subheading">Campus posts</h2><div class="posts">' +
        feedPosts(posts) +
        "</div>";
    if (!people.length && !posts.length)
      html += empty(
        "search",
        "No matches",
        "Try another name, topic, or hashtag.",
      );
  } else if (page === "messages") {
    html = messagesView(id);
  } else {
    html =
      heading("Page unavailable") +
      '<a href="#feed" class="see-all">Go to Campus Feed</a>';
  }
  if (quadCloud && !state.me && page === "feed")
    html = html.replace(
      '<section class="highlights"',
      '<div class="preview-note"><span>Campus preview</span><button ' +
        act("login-form") +
        '>Sign in</button></div><section class="highlights"',
    );
  if (
    quadCloud && state.identity &&
    ["feed", "space", "explore", "profile", "search", "bookmarks"].includes(page)
  ) {
    if (state.pageOffset)
      html += '<button class="outline older-posts" ' + act("newer-posts") + '>Newer posts</button>';
    if (state.more)
      html += '<button class="outline older-posts" ' + act("older-posts") + '>Older posts</button>';
  }
  if (quadCloud && !state.me && page === "post") {
    html =
      heading("Conversation") +
      '<section class="empty card"><h3>Sign in to view this post</h3><p>Campus conversations are shared with verified students.</p><button class="primary full" ' +
      act("login-form") +
      ">Sign in</button></section>";
  }
  $("#main").setAttribute("aria-busy", "false");
  $("#main").dataset.page = page;
  $("#main").innerHTML = html;
  document.title =
    ($("#main h1")?.textContent || "Campus Feed") + " · STI Quad";
}
function messagesView(id) {
  const peer = who(id);
  if (peer && peer.id !== state.me) {
    const thread = state.messages.filter(
      (m) => m.sender === peer.id || m.recipient === peer.id,
    );
    return (
      heading(
        "Messages",
        '<a href="#messages" class="outline">' +
          icon("back", 15) +
          " Inbox</a>",
      ) +
      '<section class="card chat"><div class="chat-person">' +
      profileLink(peer, avatar(peer)) +
      "<div>" +
      profileLink(peer, esc(peer.name), "person-name") +
      "<small>@" +
      esc(peer.handle) +
      '</small></div></div><div class="chat-log">' +
      (thread.length
        ? thread
            .map(
              (m) =>
                '<div class="chat-line ' +
                (m.sender === state.me ? "own" : "") +
                '"><p>' +
                esc(m.body) +
                "</p><small>" +
                new Date(m.created * 1000).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                }) +
                "</small></div>",
            )
            .join("")
        : '<div class="chat-start">Start your conversation with ' +
          esc(peer.name.split(" ")[0]) +
          ".</div>") +
      '</div><form id="chat-form" class="inline-form" data-uid="' +
      peer.id +
      '"><input name="body" required maxlength="2000" aria-label="Your message" placeholder="Write a message…" autocomplete="off"><button class="primary" aria-label="Send message">' +
      icon("send", 17) +
      "</button></form></section>"
    );
  }
  const threads = new Map();
  [...state.messages].reverse().forEach((m) => {
    const other = m.sender === state.me ? m.recipient : m.sender;
    if (!threads.has(other)) threads.set(other, m);
  });
  return (
    heading(
      "Messages",
      '<button class="primary" ' +
        act("new-chat") +
        ">" +
        icon("edit", 15) +
        " New chat</button>",
    ) +
    (threads.size
      ? '<section class="card inbox">' +
        [...threads]
          .map(([uid, m]) => {
            const p = who(uid);
            return (
              '<a href="#messages/' +
              uid +
              '" class="inbox-row">' +
              avatar(p) +
              "<div><b>" +
              esc(p.name) +
              "</b><small>" +
              esc(m.body) +
              "</small></div><time>" +
              timeAgo(m.created) +
              "</time></a>"
            );
          })
          .join("") +
        "</section>"
      : empty(
          "messages",
          "Your inbox is ready",
          "Choose New chat to message another student.",
        ))
  );
}
function render() {
  scheduleHighlights();
  header();
  navigation();
  main();
  rail();
}
function account() {
  if (state.needsProfile) return profileSetup();
  const me = mine();
  openModal(
    "Your account",
    '<div class="account-summary">' +
      avatar(me) +
      "<div><b>" +
      esc(me.name) +
      "</b><small>@" +
      esc(me.handle) +
      '</small></div></div><a class="choice account-saved" href="#bookmarks">' +
      icon("save", 17) +
      "Bookmarks</a>" +
      (me.guest
        ? '<p class="dialog-note">Create an account to join the campus community.</p><button class="primary full" ' +
          act("register-form") +
          '>Create account</button><button class="outline full" ' +
          act("login-form") +
          ">Sign in</button>"
        : '<button class="outline full" ' +
          act("logout") +
          ">" +
          icon("logout", 16) +
          " Sign out</button>"),
  );
}
function authForm(register) {
  if (quadCloud) {
    const email =
      '<label>Email<input name="email" type="email" maxlength="254" required autocomplete="email"></label>';
    const profile = register ? profileFields() + academicFields() : "";
    openModal(
      register ? "Create your account" : "Sign in to STI Quad",
      `<form id="cloud-auth" class="stack-form" data-mode="${register ? "register" : "login"}">${email}${register ? '<output id="signup-campus" class="signup-campus" aria-live="polite">Use your STI campus email. Your profile name comes from that address.</output>' : ""}${profile}
        <label>Password<input name="password" type="password" required maxlength="256" ${register ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>
        ${register ? '<p class="dialog-note">Check your email to verify your account before you post or chat.</p>' : ""}
        <p class="form-error" role="alert"></p><button class="primary">${register ? "Create account" : "Sign in"}</button></form>
        <button class="choice" ${act(register ? "login-form" : "register-form")}>${register ? "Already registered? Sign in" : "Create an account"}</button>
        ${register ? "" : `<button class="choice" ${act("forgot-password")}>Forgot password?</button>`}`,
    );
    return;
  }
  if (register) {
    if (window.QUAD_CONFIG) location.assign("/?signup=1");
    else openModal("Student registration", '<p class="dialog-note">Connect Supabase to register with a verified STI campus email.</p>');
    return;
  }
  openModal(
    "Sign in to STI Quad",
    '<form id="auth-form" data-mode="login" class="stack-form"><label>Username<input name="handle" maxlength="30" required autocomplete="username"></label><label>Password<input type="password" name="password" required maxlength="256" autocomplete="current-password"></label><p class="form-error" role="alert"></p><button class="primary">Sign in</button></form>',
  );
}
function profileFields() {
  return '<label>Username<input name="handle" minlength="3" maxlength="30" pattern="[A-Za-z0-9_]+" autocomplete="username" required></label>';
}
const yearLevels = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "6th year or above", "Grade 11", "Grade 12"];
function academicFields(person = {}) {
  const options = yearLevels.map(year => `<option${year === person.study_year ? " selected" : ""}>${year}</option>`).join("");
  const course = person.major === "Student" ? "" : person.major || "";
  return `<label>Course or strand<input name="course" maxlength="50" required value="${esc(course)}" placeholder="e.g. BS Information Technology"></label>
    <label>Year level<select name="year" required><option value="">Select year level</option>${options}</select></label>`;
}
function verificationForm(email = "") {
  openModal(
    "Verify your email",
    `<form id="resend-confirmation" class="stack-form"><p class="dialog-note">Open the confirmation link in your inbox to finish registration. You can request a fresh link below.</p><label>Email<input name="email" type="email" value="${esc(email)}" autocomplete="email" required></label><p class="form-error" role="status"></p><button class="outline" type="submit">Resend confirmation</button></form><button class="primary full" ${act("login-form")}>Sign in</button>`,
  );
}
function profileSetup() {
  openModal(
    "Finish your profile",
    `<form id="claim-profile" class="stack-form"><p class="dialog-note">Complete your student profile to start posting and chatting.</p>${profileFields()}${academicFields()}<p class="form-error" role="alert"></p><button class="primary">Save profile</button></form><button class="choice" ${act("logout")}>Sign out</button>`,
  );
}
function passwordForm(recovery) {
  openModal(
    recovery ? "Choose a new password" : "Reset your password",
    `<form id="${recovery ? "set-password" : "reset-password"}" class="stack-form">${recovery ? '<label>New password<input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="256"></label>' : '<label>Email<input name="email" type="email" autocomplete="email" required></label>'}<p class="form-error" role="alert"></p><button class="primary">${recovery ? "Save password" : "Send reset email"}</button></form>`,
  );
}
window.addEventListener("quad-password-recovery", () => passwordForm(true));
function newChat() {
  openModal(
    "New message",
    '<div class="chat-picker">' +
      state.people
        .filter((p) => p.id !== state.me)
        .map(
          (p) =>
            '<a class="choice" href="#messages/' +
            p.id +
            '">' +
            avatar(p, "small") +
            "<span>" +
            esc(p.name) +
            "<small>@" +
            esc(p.handle) +
            "</small></span>" +
            icon("arrow", 15) +
            "</a>",
        )
        .join("") +
      "</div>",
  );
}
async function openConversation() {
  const { page, id } = route();
  if (
    page === "messages" &&
    id &&
    state.messages.some(
      (m) => m.sender === Number(id) && m.recipient === state.me && !m.seen,
    )
  ) {
    await update({ action: "read", target: id });
    header();
    navigation();
  }
  const log = $(".chat-log");
  if (log) log.scrollTop = log.scrollHeight;
}
document.addEventListener("click", async (e) => {
  if (e.target.closest("a.skip")) {
    e.preventDefault();
    $("#main").focus();
    return;
  }
  const el = e.target.closest("[data-act]");
  if (!el) {
    if (e.target === modal) close();
    if (e.target.closest('dialog a[href^="#"]')) close();
    return;
  }
  if (el.dataset.act === "retry-load") {
    location.reload();
    return;
  }
  const a = el.dataset.act,
    pid = Number(el.dataset.pid),
    p = state?.posts.find((v) => v.id === pid);
  try {
    if (
      quadCloud &&
      !state.me &&
      [
        "new-highlight",
        "new-post",
        "follow",
        "like",
        "repost",
        "save",
        "edit-profile",
        "new-chat",
      ].includes(a)
    ) {
      if (state.needsProfile) profileSetup();
      else authForm(false);
      return;
    }
    if (a === "older-posts" || a === "newer-posts") {
      const direction = a === "older-posts" ? 1 : -1;
      quadCloud.page(direction);
      try {
        await reloadTimeline();
        window.scrollTo(0, 0);
      } catch (err) {
        quadCloud.page(-direction);
        throw err;
      }
    } else if (a === "forgot-password") passwordForm(false);
    else if (a === "verify-form") verificationForm();
    else if (a === "close") close();
    else if (a === "highlight") await showHighlight(pid);
    else if (a === "new-highlight") openModal("New highlight",`<form id="highlight-form" class="stack-form">
      <label>Highlight<textarea name="body" maxlength="1200" rows="3"></textarea></label>
      <label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
      <label>Visible for<select name="hours"><option value="1">1 hour</option><option value="12">12 hours</option><option selected value="24">24 hours</option></select></label>
      <label>Who can see it?<select name="audience"><option value="public">Public · STI Quad members</option><option value="private">Private · Only me</option><option value="close_friends">Close friends</option></select></label>
      <small>Add close friends from their student profiles.</small><p class="form-error" role="alert"></p><button class="primary">Share highlight</button></form>`);
    else if (a === "archive-list") await showArchive();
    else if (a === "friend") {
      await update({action:"friend",target:Number(el.dataset.uid),active:!state.closeFriend});
      render();
    } else if (a === "manage-item") {
      const kind=el.dataset.kind, operation=el.dataset.op;
      if(operation==="delete" && !el.dataset.confirmed) {
        openModal("Delete "+kind+"?",`<p>This permanently deletes your ${kind}.</p><button class="primary" ${act("manage-item",`data-kind="${kind}" data-pid="${pid}" data-op="delete" data-confirmed="1"`)}>Delete ${kind}</button> <button class="outline" ${act("close")}>Cancel</button>`);
        return;
      }
      el.disabled=true;
      await update({action:"manage-item",kind,id:pid,operation});
      close();render();toast(operation==="delete"?"Deleted":operation==="restore"?"Restored":"Archived");
    }
    else if (a === "tab") {
      feedTab = el.dataset.tab;
      if (quadCloud && state.me) await reloadTimeline();
      else main();
      motion($(".posts"), "view-arrive");
    } else if (a === "sort")
      openModal(
        "Feed preferences",
        '<div class="choice-list">' +
          ["Recommended", "Newest first"]
            .map(
              (v) =>
                '<button class="choice" ' +
                act("set-sort", attribute("value", v)) +
                ">" +
                esc(v) +
                (v === sorting ? icon("check", 18) : "") +
                "</button>",
            )
            .join("") +
          "</div>",
      );
    else if (a === "set-sort") {
      sorting = el.dataset.value;
      feedTab = "For you";
      close();
      if (quadCloud && state.me) await reloadTimeline();
      else main();
    } else if (a === "follow") {
      el.disabled = true;
      el.setAttribute("aria-busy", "true");
      const u = who(el.dataset.uid);
      await update({ action: a, target: u.id, active: !u.following });
      render();
      toast(u.following ? "Unfollowed " + u.name : "Following " + u.name);
    } else if (["like", "save", "repost"].includes(a)) {
      el.disabled = true;
      el.setAttribute("aria-busy", "true");
      await update({
        action: a,
        pid,
        active: !p[{ like: "liked", save: "saved", repost: "reposted" }[a]],
      });
      close();
      render();
      motion(
        document.querySelector(`[data-act="${a}"][data-pid="${pid}"]`),
        "reaction-pop",
      );
    } else if (a === "comments") {
      location.hash = "post/" + pid;
      requestAnimationFrame(() => $("#reply-form input")?.focus());
    } else if (a === "post-menu") {
      openModal(
        "Post options",
        '<button class="choice" ' +
          act("save", 'data-pid="' + pid + '"') +
          ">" +
          icon("save", 17) +
          (p.saved ? "Remove bookmark" : "Bookmark post") +
          '</button><button class="choice" ' +
          act("share", 'data-pid="' + pid + '"') +
          ">" +
          icon("share", 17) +
          'Share post</button><a class="choice" href="#profile/' +
          p.uid +
          '">' +
          icon("user", 17) +
          "View profile</a>" + (quadCloud && p.uid===state.me ? manageButtons("post",pid) : ""),
      );
    } else if (a === "share") {
      const url = new URL(location.href);
      url.hash = "post/" + pid;
      openModal(
        "Share post",
        '<p class="dialog-note">Send this conversation to another student.</p><label class="share-field">Post link<input id="share-link" readonly value="' +
          esc(url.href) +
          '"></label><button class="primary full" ' +
          act("copy") +
          ">" +
          icon("copy", 16) +
          " Copy link</button>",
      );
    } else if (a === "copy") {
      const input = $("#share-link");
      try {
        await navigator.clipboard.writeText(input.value);
        close();
        toast("Post link copied");
      } catch {
        input.select();
        if (document.execCommand("copy")) {
          close();
          toast("Post link copied");
        } else toast("Select and copy the link");
      }
    } else if (a === "photo")
      openModal(
        "Campus photo",
        '<img class="lightbox" src="' +
          esc(p.image) +
          '" alt="' +
          esc(p.location || "Student photo") +
          '">',
        "wide",
      );
    else if (a === "new-post") {
      if (activeSpace() || phoneLayout.matches) {
        composeSheet();
        $("#post-body").focus();
        return;
      }
      if (route().page !== "feed") location.hash = "feed";
      requestAnimationFrame(() => {
        $("#post-body")?.focus();
        $("#compose")?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    } else if (a === "topic")
      composeChoices(
        "Choose a campus space",
        state.circles
          .map(
            (c, i) =>
              '<button class="choice" ' +
              act("select-topic", attribute("circle", c)) +
              '><span class="space-icon tone' +
              i +
              '">' +
              icon(circleIcons[i], 16) +
              "</span>" +
              esc(c) +
              (c === draftCircle ? icon("check", 16) : "") +
              "</button>",
          )
          .join(""),
      );
    else if (a === "select-topic") {
      draftCircle = el.dataset.circle;
      refreshComposer();
      $("#post-body")?.focus();
    } else if (a === "emoji")
      composeChoices(
        "Add an emoji",
        '<div class="emoji-grid">' +
          [
            "👋",
            "🌿",
            "☕",
            "📚",
            "🎉",
            "💜",
            "🎧",
            "✨",
            "🎓",
            "🎨",
            "🙌",
            "💡",
          ]
            .map(
              (v) =>
                "<button " +
                act("add-emoji", attribute("value", v)) +
                ">" +
                v +
                "</button>",
            )
            .join("") +
          "</div>",
      );
    else if (a === "add-emoji") {
      draft = (draft + el.dataset.value).slice(0, 1200);
      refreshComposer();
      $("#post-body").focus();
    } else if (a === "remove-photo") {
      attachment = "";
      refreshComposer();
    } else if (a === "tag")
      location.hash = "search/" + encodeURIComponent("#" + el.dataset.tag);
    else if (a === "spotlight")
      openModal(
        "After Hours",
        spotlight()
          .replace("<button", "<div")
          .replace("</button>", "</div>")
          .replace('data-act="spotlight"', "") +
          '<p class="event-description">Join Campus Radio for an evening of open decks and live sets at the Student Union.</p><div class="event-meta">' +
          icon("calendar", 17) +
          ' Friday at 6:00 PM</div><div class="event-meta">' +
          icon("location", 17) +
          ' Student Union</div><a class="primary full" href="#search/%23AfterHours">Explore #AfterHours ' +
          icon("arrow", 15) +
          "</a>",
      );
    else if (a === "account") account();
    else if (a === "register-form" || a === "login-form")
      authForm(a === "register-form");
    else if (a === "logout") {
      await update({ action: "logout" });
      close();
      draft = "";
      attachment = "";
      location.hash = "feed";
      render();
      toast("Signed out");
    } else if (a === "new-chat") newChat();
    else if (a === "edit-profile") {
      const me = mine();
      openModal(
        "Edit profile",
        '<form id="profile-form" class="stack-form">' +
          (quadCloud ? '<label>Profile photo<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"></label><label>Profile banner<input type="file" name="banner" accept="image/jpeg,image/png,image/webp"></label><small>JPG, PNG or WebP, up to 5 MB each.</small>' : '') +
          (quadCloud ? academicFields(me) : '<label>Course or strand<input name="major" maxlength="50" value="' + esc(me.major) + '"></label>') +
          '<label>Bio<textarea name="bio" maxlength="220" rows="3">' +
          esc(me.bio) +
          '</textarea></label><button class="primary">Save profile</button></form>',
      );
    } else if (a === "notifications") {
      const incoming = state.messages.filter(
        (m) => m.recipient === state.me && !m.seen,
      );
      const ownPosts = new Set(
        state.posts.filter((p) => p.uid === state.me).map((p) => p.id),
      );
      const replies = state.commentAlerts || state.replies
        .filter((r) => ownPosts.has(r.pid) && r.uid !== state.me)
        .slice(-8)
        .reverse();
      openModal(
        "Notifications",
        incoming
          .map(
            (m) =>
              '<a class="choice" href="#messages/' +
              m.sender +
              '">' +
              icon("messages", 17) +
              esc(who(m.sender).name) +
              " sent a message</a>",
          )
          .join("") +
          replies
            .map(
              (r) =>
                '<a class="choice" href="#post/' +
                r.pid +
                '">' +
                icon("comment", 17) +
                esc(who(r.uid).name) +
                " commented on your post</a>",
            )
            .join("") +
          (!incoming.length && !replies.length
            ? '<p class="dialog-note">You’re all caught up. New messages and comments on your posts will appear here.</p>'
            : ""),
      );
    } else if (a === "search") {
      openModal(
        "Search STI Quad",
        '<form id="mobile-search" class="inline-form"><input name="query" type="search" required placeholder="Search students, posts, or topics" aria-label="Search STI Quad"><button class="primary">' +
          icon("search", 16) +
          "</button></form>",
      );
    }
  } catch (err) {
    el.disabled = false;
    el.removeAttribute("aria-busy");
    toast(err.message);
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "post-body") draft = e.target.value;
  if (e.target.id === "query") searchTerm = e.target.value;
});
document.addEventListener("change", async (e) => {
  if (e.target.matches('#cloud-auth[data-mode="register"] input[name="email"]')) {
    const input = e.target, email = input.value.trim();
    const field = $("#signup-campus");
    if (!email || !input.validity.valid) {
      field.textContent = "Enter a valid STI campus email.";
      return;
    }
    try {
      const { allowed, campus, name } = await quadCloud.registrationDetails(email);
      if (input.value.trim() !== email) return;
      field.textContent = allowed
        ? [name, campus, "Assigned after email verification."].filter(Boolean).join(" · ")
        : "Use a recognized STI campus email to register.";
    } catch {
      if (input.value.trim() === email) field.textContent = "Your email will be checked when you register.";
    }
    return;
  }
  if (e.target.id !== "upload" || !e.target.files[0]) return;
  const file = e.target.files[0];
  if (
    file.size > 5000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  ) {
    toast("Choose a JPG, PNG, or WebP under 5 MB");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    attachment = reader.result;
    if (sheetOpen()) composeSheet();
    else main();
  };
  reader.onerror = () => toast("Could not read that photo");
  reader.readAsDataURL(file);
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target,
    data = Object.fromEntries(new FormData(form)),
    btn = e.submitter || form.querySelector('button[type="submit"],button.primary');
  if (btn?.disabled) return;
  if (btn) {
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
  }
  if (
    quadCloud &&
    !state.me &&
    ["compose", "chat-form", "reply-form", "profile-form"].includes(form.id)
  ) {
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
    }
    if (state.needsProfile) profileSetup();
    else authForm(false);
    return;
  }
  try {
    if (form.id === "global-search" || form.id === "mobile-search") {
      const q = (
        form.id === "global-search" ? $("#query").value : data.query
      ).trim();
      if (q) {
        searchTerm = q;
        close();
        location.hash = "search/" + encodeURIComponent(q);
      } else location.hash = "explore";
    } else if (form.id === "compose") {
      if (!draft.trim() && !attachment) {
        $("#post-body").focus();
        return;
      }
      const space = activeSpace();
      if (space) quadCloud?.firstPage();
      await update({
        action: "post",
        body: draft,
        circle: space || draftCircle,
        image: attachment,
      });
      draft = "";
      attachment = "";
      draftCircle = "Campus Life";
      feedTab = "For you";
      if (quadCloud && state.me && state.timelineKey !== JSON.stringify(timeline()))
        state = await loadState();
      if (sheetOpen()) {
        close();
        if (!space) location.hash = "feed";
        window.scrollTo(0, 0);
      }
      render();
      motion($(".posts .post"), "item-arrive");
      toast(space ? "Posted to " + space : "Posted to your campus feed");
    } else if (form.id === "highlight-form") {
      if (!data.body.trim() && !data.photo?.size) throw Error("Write something or choose a photo.");
      await update({action:"new-highlight",...data});
      close();render();toast("Highlight shared");
    } else if (form.id === "reply-form") {
      await update({
        action: "reply",
        pid: Number(form.dataset.pid),
        body: data.body,
      });
      render();
      motion($(".reply:last-child"), "item-arrive");
      toast("Comment added");
    } else if (form.id === "chat-form") {
      await update({
        action: "message",
        target: Number(form.dataset.uid),
        body: data.body,
      });
      render();
      await openConversation();
      motion($(".chat-line:last-child"), "item-arrive");
      $("#chat-form input")?.focus();
    } else if (form.id === "cloud-auth") {
      const register = form.dataset.mode === "register";
      if (register && (await quadCloud.signup(data))) {
        verificationForm(data.email);
        return;
      }
      if (!register) await quadCloud.login(data);
      state = await loadState();
      close();
      render();
      if (state.needsProfile) profileSetup();
      else toast("Welcome, " + mine().name.split(" ")[0]);
    } else if (form.id === "resend-confirmation") {
      await quadCloud.resendVerification(data.email);
      form.querySelector(".form-error").textContent = "Check your inbox for a new confirmation link.";
    } else if (form.id === "claim-profile") {
      await quadCloud.claim(data.handle, data.course, data.year);
      state = await loadState();
      close();
      render();
      toast("Profile created");
    } else if (form.id === "reset-password") {
      await quadCloud.reset(data.email);
      openModal(
        "Check your email",
        '<p class="dialog-note">If this email has an account, you’ll receive a password reset link.</p>',
      );
    } else if (form.id === "set-password") {
      await quadCloud.setPassword(data.password);
      close();
      toast("Password updated");
    } else if (form.id === "auth-form") {
      await update({ action: form.dataset.mode, ...data });
      draft = "";
      attachment = "";
      close();
      location.hash = "profile/" + state.me;
      render();
      toast("Welcome, " + mine().name.split(" ")[0]);
    } else if (form.id === "profile-form") {
      await update({ action: "profile", ...data });
      close();
      render();
      toast("Profile updated");
    }
  } catch (err) {
    if (form.id === "cloud-auth" && err.code === "email_not_confirmed") {
      verificationForm(data.email);
      return;
    }
    const field = form.querySelector(".form-error");
    if (field) field.textContent = err.message;
    else toast(err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
    }
  }
});
window.addEventListener("hashchange", async () => {
  if (!state) return;
  close();
  const r = route();
  searchTerm = r.page === "search" ? r.id : "";
  try {
    if (quadCloud && state.me && state.timelineKey !== JSON.stringify(timeline())) {
      await reloadTimeline();
    } else render();
    window.scrollTo(0, 0);
    motion($("#main"), "view-arrive");
    await openConversation();
  } catch (e) {
    toast(e.message);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !modal.open && !e.target.matches("input,textarea")) {
    e.preventDefault();
    if ($("#query")?.getClientRects().length) $("#query").focus();
    else $(".mobile-search").click();
  }
});
phoneLayout.addEventListener("change", () => {
  if (!state) return;
  const editing = sheetOpen() || document.activeElement?.id === "post-body";
  const chatDraft = $("#chat-form input")?.value;
  const replyDraft = $("#reply-form input")?.value;
  if (sheetOpen()) close();
  if (editing && !phoneLayout.matches && !activeSpace() && route().page !== "feed")
    location.hash = "feed";
  render();
  if (chatDraft && $("#chat-form input"))
    $("#chat-form input").value = chatDraft;
  if (replyDraft && $("#reply-form input"))
    $("#reply-form input").value = replyDraft;
  if (editing && (phoneLayout.matches || activeSpace())) composeSheet();
});

function sizeViewport() {
  const viewport = window.visualViewport;
  document.documentElement.style.setProperty(
    "--visible-height",
    `${viewport?.height || innerHeight}px`,
  );
}
sizeViewport();
window.visualViewport?.addEventListener("resize", sizeViewport);
window.addEventListener("resize", sizeViewport);
let refreshing = false;
let refreshNeeded = false;
async function refresh() {
  refreshNeeded = true;
  return flushRefresh();
}
async function flushRefresh() {
  if (!refreshNeeded) return;
  if (refreshing || pending || document.hidden || modal.open) return;
  const editing = () => document.activeElement?.matches("textarea,input") &&
    !document.activeElement.matches("#chat-form input");
  if (editing()) return;
  refreshNeeded = false;
  refreshing = true;
  try {
    const version = generation;
    const next = await loadState();
    if (version !== generation || pending || modal.open || editing()) {
      refreshNeeded = true;
      return;
    }
    const current = route();
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    const chatInput = $("#chat-form input"),
      chatDraft = chatInput?.value,
      focused = document.activeElement === chatInput;
    const log = $(".chat-log");
    const scroll = log && log.scrollHeight - log.clientHeight - log.scrollTop > 40
      ? log.scrollTop : null;
    state = next;
    render();
    if (current.page === "messages") {
      if (chatDraft && $("#chat-form input"))
        $("#chat-form input").value = chatDraft;
      if (focused) $("#chat-form input")?.focus();
      await openConversation();
      if (scroll !== null && $(".chat-log")) $(".chat-log").scrollTop = scroll;
    }
  } catch {
  } finally {
    refreshing = false;
    if (refreshNeeded) queueMicrotask(flushRefresh);
  }
}
function timeline() {
  const { page, id } = route();
  if (page === "feed") return [feedTab === "Following" ? "following" :
    sorting === "Recommended" ? "recommended" : "newest", ""];
  if (["profile", "bookmarks", "space", "search", "post"].includes(page))
    return [page, id];
  return ["newest", ""];
}
async function reloadTimeline() {
  const version = ++generation;
  $("#main").setAttribute("aria-busy", "true");
  $("#main").innerHTML = '<div class="loading-feed" role="status" aria-label="Loading posts"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-photo"></div></div>';
  try {
    const next = await loadState();
    if (version === generation) state = next;
  } finally {
    if (version === generation) render();
  }
}
async function loadState() {
  if (quadCloud) return quadCloud.load(...timeline());
  const r = await fetch("/api/state");
  if (!r.ok) throw Error("Could not reach the local server.");
  return r.json();
}
(async () => {
  try {
    state = await loadState();
    if (quadCloud?.callbackError) {
      history.replaceState(null, "", location.pathname);
      openModal("Email link unavailable",
        `<p class="dialog-note">This email link has expired or has already been used. Request a new link to continue.</p><button class="primary full" ${act("verify-form")}>Get a confirmation link</button><button class="outline full" ${act("forgot-password")}>Reset password</button>`);
    }
    searchTerm = route().page === "search" ? route().id : "";
    render();
    if (state.needsProfile && !modal.open) profileSetup();
    if (quadCloud && new URLSearchParams(location.search).has("signup")) {
      history.replaceState(null, "", location.pathname + location.hash);
      if (!state.identity && !modal.open) authForm(true);
    }
    await openConversation();
    if (quadCloud) {
      quadCloud.watch(refresh, async (identity) => {
        if (identity === (state.identity || null)) return;
        ++generation;
        if (!identity) {
          state = await quadCloud.previewState();
          draft = "";
          attachment = "";
          close();
          render();
          return;
        }
        try {
          state = await loadState();
          render();
          if (state.needsProfile && !modal.open) profileSetup();
        } catch (err) {
          toast(err.message);
        }
      });
      window.addEventListener("online", refresh);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refresh();
      });
      modal.addEventListener("close", flushRefresh);
      document.addEventListener("focusout", () => setTimeout(flushRefresh, 120));
    } else setInterval(refresh, 3500);
  } catch (err) {
    $("#main").setAttribute("aria-busy", "false");
    $("#main").innerHTML =
      '<div class="empty card"><h2>Unable to load Quad</h2><p>' +
      esc(err.message || "Please reconnect and refresh the page.") +
      '</p><button class="outline" data-act="retry-load">Try again</button></div>';
  }
})();
