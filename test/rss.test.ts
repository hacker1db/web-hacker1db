import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildRss } from "../src/lib/rss.ts";

const channel = {
  siteUrl: "https://hacker1db.dev",
  title: "T & T",
  description: "d",
};
const items = [
  { slug: "A/old", title: "Old", date: "2024-01-01", tags: ["x"] },
  {
    slug: "B/new",
    title: "New <one>",
    date: "2026-03-14",
    description: "a & b",
  },
  { slug: "C/bad", title: "Bad", date: "not-a-date" },
  { slug: "Personal Growth/p", title: "Sp", date: "2025-05-05" },
];

test("feed is deterministic, newest first, escaped, and skips invalid dates", () => {
  const xml = buildRss(channel, items);
  assert.equal(xml, buildRss(channel, [...items].reverse()));
  assert.match(
    xml,
    /^<\?xml version="1.0" encoding="UTF-8"\?>\n<rss version="2.0"/,
  );
  assert.ok(xml.indexOf("B/new") < xml.indexOf("A/old"));
  assert.match(xml, /<title>New &lt;one&gt;<\/title>/);
  assert.match(xml, /<title>T &amp; T<\/title>/);
  assert.match(
    xml,
    /<guid isPermaLink="true">https:\/\/hacker1db.dev\/posts\/B\/new\/<\/guid>/,
  );
  assert.match(
    xml,
    /<lastBuildDate>Sat, 14 Mar 2026 00:00:00 GMT<\/lastBuildDate>/,
  );
  assert.match(
    xml,
    /<atom:link href="https:\/\/hacker1db.dev\/rss.xml" rel="self"/,
  );
  assert.doesNotMatch(xml, /C\/bad/);
  assert.equal((xml.match(/<item>/g) ?? []).length, 3);
  assert.match(
    xml,
    /<link>https:\/\/hacker1db.dev\/posts\/Personal%20Growth\/p\/<\/link>/,
  );
});

test("feed honours the item limit", () => {
  assert.equal((buildRss(channel, items, 1).match(/<item>/g) ?? []).length, 1);
});

// Legacy Hugo feeds (tree 3be4f4c: public/index.xml, public/posts/index.xml,
// public/posts/<section>/index.xml) must permanently redirect to the new feed.
const vercel = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
);
const redirect = (path: string) =>
  (vercel.redirects ?? []).find((r: { source: string }) =>
    new RegExp(`^${r.source.replace(/:[a-z]+/g, "[^/]+")}$`).test(path),
  );

test("legacy Hugo feed URLs redirect 308 to /rss.xml", () => {
  for (const path of [
    "/index.xml",
    "/posts/index.xml",
    "/posts/devops/index.xml",
    "/posts/cybersecurity/index.xml",
  ]) {
    const r = redirect(path);
    assert.ok(r, path);
    assert.equal(r.destination, "/rss.xml", path);
    assert.equal(r.permanent, true, path);
  }
});

test("redirects do not capture real pages", () => {
  for (const path of [
    "/",
    "/posts/",
    "/posts/DevOps/x/",
    "/rss.xml",
    "/sitemap.xml",
  ]) {
    assert.equal(redirect(path), undefined, path);
  }
});
