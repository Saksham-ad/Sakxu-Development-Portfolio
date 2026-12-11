import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReadingTime, renderMarkdown, sanitizeHtml } from '../src/services/markdown.js';
import { generateRobotsTxt, generateRssXml, generateSitemapXml } from '../src/services/seo.js';

test('renderMarkdown generates HTML, code blocks, and TOC', () => {
  const md = `## Architecture\nHello **world**\n### Sub-section\n\`\`\`js\nconsole.log(1);\n\`\`\``;
  const { html, toc } = renderMarkdown(md);
  assert.ok(html.includes('<h2 id="architecture">Architecture</h2>'));
  assert.ok(html.includes('<strong>world</strong>'));
  assert.ok(html.includes('data-lang="js"'));
  assert.equal(toc.length, 2);
  assert.equal(toc[0].id, 'architecture');
  assert.equal(toc[1].level, 3);
});

test('sanitizeHtml strips scripts and event handlers', () => {
  const dirty = `<p onclick="alert(1)">Hello</p><script>steal()</script><a href="javascript:alert(2)">Link</a>`;
  const clean = sanitizeHtml(dirty);
  assert.ok(!clean.includes('<script>'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(clean.includes('<p>Hello</p>'));
});

test('calculateReadingTime returns at least 1 minute', () => {
  assert.equal(calculateReadingTime('short text'), 1);
  assert.equal(calculateReadingTime('word '.repeat(500)), 3);
});

test('SEO generators produce valid sitemap, robots, and RSS', () => {
  const xml = generateSitemapXml({
    siteUrl: 'https://example.com',
    pages: [{ slug: 'home', enabled: true, status: 'published' }],
    projects: [{ slug: 'demo-proj' }],
    posts: [{ slug: 'hello-world', status: 'published' }],
  });
  assert.ok(xml.includes('<loc>https://example.com/</loc>'));
  assert.ok(xml.includes('<loc>https://example.com/projects/demo-proj</loc>'));
  assert.ok(xml.includes('<loc>https://example.com/blog/hello-world</loc>'));

  const robots = generateRobotsTxt({ siteUrl: 'https://example.com' });
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Sitemap: https://example.com/sitemap.xml'));

  const rss = generateRssXml({
    settings: { siteName: 'Test', siteUrl: 'https://example.com' },
    posts: [{ slug: 'p1', title: 'Post 1', status: 'published', createdAt: new Date().toISOString() }],
  });
  assert.ok(rss.includes('<title>Post 1</title>'));
});
