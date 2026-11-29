import { describe, it, expect } from 'vitest';
import { decodeEntities, parsePageMetadata } from './pageMetadata';

const PAGE = 'https://www.npr.org/2008/05/09/90330071/the-giant-pool-of-money';

describe('parsePageMetadata', () => {
  it('reads Open Graph tags', () => {
    const html = `<html><head>
      <meta property="og:title" content="The Giant Pool of Money" />
      <meta property="og:image" content="https://media.npr.org/pool.jpg" />
      <meta property="og:site_name" content="NPR" />
      <meta property="og:description" content="How the housing bubble grew." />
      <title>Ignored when og:title exists</title>
    </head><body></body></html>`;

    expect(parsePageMetadata(html, PAGE)).toEqual({
      title: 'The Giant Pool of Money',
      image: 'https://media.npr.org/pool.jpg',
      publisher: 'NPR',
      description: 'How the housing bubble grew.',
      url: PAGE,
    });
  });

  it('falls back to Twitter tags, then <title>, then the domain', () => {
    const twitter = `<head><meta name="twitter:title" content="Tweet title">
      <meta name="twitter:image" content="/img/card.png"></head>`;
    expect(parsePageMetadata(twitter, PAGE)).toMatchObject({
      title: 'Tweet title',
      image: 'https://www.npr.org/img/card.png',
      publisher: 'npr.org',
    });

    expect(parsePageMetadata('<head><title> Plain &amp; simple </title></head>', PAGE).title).toBe(
      'Plain & simple'
    );
    expect(parsePageMetadata('<head></head>', PAGE)).toMatchObject({
      title: 'npr.org',
      image: null,
      description: null,
    });
  });

  it('prefers og:image:secure_url and upgrades http images to https', () => {
    const html = `<head>
      <meta property="og:image" content="http://cdn.example.com/a.jpg">
      <meta property="og:image:secure_url" content="https://cdn.example.com/secure.jpg">
    </head>`;
    expect(parsePageMetadata(html, PAGE).image).toBe('https://cdn.example.com/secure.jpg');

    const httpOnly = `<head><meta property="og:image" content="http://cdn.example.com/a.jpg"></head>`;
    expect(parsePageMetadata(httpOnly, PAGE).image).toBe('https://cdn.example.com/a.jpg');
  });

  it('drops images that are not web URLs', () => {
    const html = `<head><meta property="og:image" content="javascript:alert(1)">
      <meta name="twitter:image" content="data:image/png;base64,AAAA"></head>`;
    expect(parsePageMetadata(html, PAGE).image).toBeNull();
  });

  it('handles single quotes, unquoted values, any attribute order and case', () => {
    const html = `<HEAD><META content='Quoted' PROPERTY='og:title'>
      <meta content=https://x.example/i.png property=og:image></HEAD>`;
    expect(parsePageMetadata(html, PAGE)).toMatchObject({
      title: 'Quoted',
      image: 'https://x.example/i.png',
    });
  });

  it('keeps the first tag of a name and ignores the body', () => {
    const html = `<head><meta property="og:title" content="First">
      <meta property="og:title" content="Second"></head>
      <body><meta property="og:image" content="https://evil.example/body.png"></body>`;
    const meta = parsePageMetadata(html, PAGE);
    expect(meta.title).toBe('First');
    expect(meta.image).toBeNull();
  });

  it('uses og:url only when it is a web URL', () => {
    const good = `<head><meta property="og:url" content="https://www.npr.org/canonical"></head>`;
    expect(parsePageMetadata(good, PAGE).url).toBe('https://www.npr.org/canonical');
    const bad = `<head><meta property="og:url" content="javascript:alert(1)"></head>`;
    expect(parsePageMetadata(bad, PAGE).url).toBe(PAGE);
  });
});

describe('decodeEntities', () => {
  it('decodes named and numeric entities and leaves unknown ones', () => {
    expect(decodeEntities('Tom &amp; Jerry &#8217; &#x2014; &rsquo; &bogus;')).toBe(
      'Tom & Jerry ’ — ’ &bogus;'
    );
  });
});
