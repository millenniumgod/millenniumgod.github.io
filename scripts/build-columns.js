#!/usr/bin/env node
/*
 * scripts/build-columns.js
 * posts.json → column/{파일명}.html + sitemap.xml 일괄 생성.
 * 사용법:  node scripts/build-columns.js [--check]
 *   --check  : 파일을 쓰지 않고 검증만 수행
 */
'use strict';

const fs = require('fs');
const path = require('path');
const CB = require('../column-build.js');

const ROOT = path.resolve(__dirname, '..');
const POSTS_PATH = path.join(ROOT, 'posts.json');
const COLUMN_DIR = path.join(ROOT, 'column');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');
const RSS_PATH = path.join(ROOT, 'rss.xml');
const CHECK_ONLY = process.argv.includes('--check');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function main() {
  const posts = readJson(POSTS_PATH);
  if (!Array.isArray(posts)) throw new Error('posts.json must be an array');

  // 1) 파일명 확정 (기존 글이 없으면 post-{id}.html 규칙으로 고정)
  const seen = new Map();
  posts.forEach((p) => {
    if (!p.filename) p.filename = CB.filenameFor(p);
    const f = p.filename;
    if (seen.has(f)) throw new Error(`duplicate filename ${f} (id ${seen.get(f)} / ${p.id})`);
    seen.set(f, p.id);
    if (!/^[a-z0-9][a-z0-9._-]*\.html$/.test(f)) throw new Error(`bad filename: ${f}`);
  });

  // 2) 정적 페이지 생성
  if (!CHECK_ONLY && !fs.existsSync(COLUMN_DIR)) fs.mkdirSync(COLUMN_DIR, { recursive: true });
  const written = [];
  for (const post of posts) {
    const html = CB.buildColumnHtml(post, posts);
    const file = path.join(COLUMN_DIR, CB.filenameFor(post));
    if (!CHECK_ONLY) fs.writeFileSync(file, html, 'utf8');
    written.push(CB.filenameFor(post));
  }

  // 3) 사이트맵
  const sitemap = CB.buildSitemap(posts);
  if (!CHECK_ONLY) fs.writeFileSync(SITEMAP_PATH, sitemap, 'utf8');

  // 3-0) RSS 2.0 피드 (전체 칼럼)
  const rss = CB.buildRss(posts);
  if (!CHECK_ONLY) fs.writeFileSync(RSS_PATH, rss, 'utf8');

  // 3-1) 목록 페이지(column.html)의 정적 글 링크 갱신
  const COLUMN_PAGE_PATH = path.join(ROOT, 'column.html');
  let columnPageOk = false;
  if (fs.existsSync(COLUMN_PAGE_PATH)) {
    const src = fs.readFileSync(COLUMN_PAGE_PATH, 'utf8');
    const patched = CB.patchColumnHtml(src, posts);
    if (patched) {
      if (!CHECK_ONLY && patched !== src) fs.writeFileSync(COLUMN_PAGE_PATH, patched, 'utf8');
      columnPageOk = true;
    }
  }

  // 4) posts.json (filename 필드 포함)
  const postsJson = CB.buildPostsJson(posts);
  if (!CHECK_ONLY) fs.writeFileSync(POSTS_PATH, postsJson, 'utf8');

  // 5) 검증
  const problems = [];
  for (const post of posts) {
    const html = CB.buildColumnHtml(post, posts);
    if (html !== CB.buildColumnHtml(post, posts)) problems.push(`${post.id}: non-deterministic`);
    const must = [
      '<title>' + post.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + ' | 노무법인 C&amp;L</title>',
      '<link rel="canonical" href="' + CB.columnUrl(post) + '"/>',
      '"@type": "Article"',
      '"headline": ' + JSON.stringify(post.title).replace(/</g, '\\u003c'),
      '<h1 class="pv-title">'
    ];
    must.forEach((m) => { if (html.indexOf(m) === -1) problems.push(`${post.id}: missing ${m.slice(0, 60)}`); });
    const desc = CB.excerpt(post.body, post.title);
    if (desc.length < 40 || desc.length > 130) problems.push(`${post.id}: description length ${desc.length}`);
  }
  posts.forEach((p) => {
    if (sitemap.indexOf(CB.columnUrl(p)) === -1) problems.push(`sitemap missing ${CB.columnUrl(p)}`);
  });
  posts.forEach((p) => {
    if (rss.indexOf('<link>' + CB.columnUrl(p) + '</link>') === -1) problems.push(`rss missing ${CB.columnUrl(p)}`);
  });
  if ((rss.match(/<item>/g) || []).length !== posts.length) problems.push('rss item count mismatch');
  if (!columnPageOk) problems.push('column.html: STATIC_POST_ROWS 마커를 찾지 못했습니다');
  else {
    const page = fs.readFileSync(COLUMN_PAGE_PATH, 'utf8');
    posts.forEach((p) => {
      const href = 'href="/' + CB.columnPath(p) + '"';
      if (page.indexOf(href) === -1) problems.push(`column.html 링크 누락: ${href}`);
    });
  }

  console.log(`posts: ${posts.length}, pages: ${written.length}`);
  written.forEach((f) => console.log('  column/' + f));
  console.log(`sitemap urls: ${(sitemap.match(/<loc>/g) || []).length}`);
  console.log(`rss items: ${(rss.match(/<item>/g) || []).length}`);
  console.log(`column.html 정적 글 목록: ${columnPageOk ? 'OK' : 'FAIL'}`);
  console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'validation: OK');
  if (problems.length) process.exitCode = 1;
}

main();
