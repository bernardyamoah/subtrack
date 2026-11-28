import { hasCharge } from './email-parser.ts';

// An email as text the parsers can read: Gmail hands over each part's bytes (base64url) in its
// own charset, and many receipts are HTML only, or carry a useless text part (Paystack's says
// "none"). Pure; tested in node. The fetching lives in data/gmail.ts.

const NAMED: Record<string, string> = {
  nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  pound: '£', euro: '€', cent: '¢', yen: '¥', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•',
  ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×',
  zwnj: '', zwj: '', shy: '',
};

/** "&pound;4.99", "&#8373;", "&#x20B5;" → their characters; unknown names stay as written. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? whole;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
  });
}

// Characters mail tools use to pad preheaders and break up links: no width, no meaning.
const INVISIBLE = /[͏​-‍⁠﻿­]/g;
// Spaces of every width read as one plain space.
const SPACES = /[    -   　]+/g;

/**
 * An HTML email as lines of text, the way it reads on screen: a table row is one line with its
 * cells split by tabs ("Total\t£2.89"), a paragraph or block is its own line, and the line breaks
 * in the HTML source (which mean nothing on screen) are gone.
 */
export function htmlToText(html: string): string {
  const flat = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|style|script|title|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<\/(td|th)\s*>/gi, '\t')
    .replace(/<(br|hr)\b[^>]*>|<\/(p|div|tr|table|thead|tbody|tfoot|h[1-6]|li|ul|ol|dl|dt|dd|blockquote|section|article|header|footer|center|pre)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return tidy(decodeEntities(flat));
}

/** One line per line, cells split by single tabs, no blank lines or runs of spaces. */
export function tidy(text: string): string {
  return text
    .replace(INVISIBLE, '')
    .split(/\r?\n/)
    .map((line) =>
      line
        .split('\t')
        .map((cell) => cell.replace(SPACES, ' ').trim())
        .filter(Boolean)
        .join('\t'),
    )
    .filter(Boolean)
    .join('\n');
}

// Windows-1252's 0x80–0x9F, where Latin-1 has control codes.
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

/**
 * A part's bytes (one char per byte, as atob gives them) as text in the part's charset: UTF-8
 * unless the part says Latin-1, Windows-1252 or ASCII. Malformed UTF-8 becomes U+FFFD.
 */
export function bytesToText(bin: string, charset = 'utf-8'): string {
  const cs = charset.trim().toLowerCase();
  if (/^(iso-?8859-1|latin-?1|l1|windows-1252|cp-?1252|us-ascii|ascii)$/.test(cs)) {
    return bin.replace(/[\x80-\x9f]/g, (ch) => CP1252[ch.charCodeAt(0) - 0x80]);
  }
  let out = '';
  for (let i = 0; i < bin.length; ) {
    const b = bin.charCodeAt(i);
    const need = b < 0x80 ? 0 : b >= 0xf0 && b < 0xf8 ? 3 : b >= 0xe0 ? 2 : b >= 0xc2 && b < 0xe0 ? 1 : -1;
    if (need < 0) {
      out += '�';
      i++;
      continue;
    }
    let code = need === 0 ? b : b & (0x3f >> need);
    let ok = i + need < bin.length;
    for (let k = 1; ok && k <= need; k++) {
      const c = bin.charCodeAt(i + k);
      if ((c & 0xc0) !== 0x80) ok = false;
      else code = (code << 6) | (c & 0x3f);
    }
    if (!ok || code > 0x10ffff) {
      out += '�';
      i++;
      continue;
    }
    out += String.fromCodePoint(code);
    i += need + 1;
  }
  return out;
}

/** Gmail's base64url (padding optional) as one char per byte. */
export function base64UrlToBytes(data: string): string {
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
}

/** The charset a Content-Type header names ("text/html; charset=\"ISO-8859-1\""), or undefined. */
export const charsetOf = (contentType: string | undefined) => contentType?.match(/charset\s*=\s*"?([\w.:-]+)"?/i)?.[1];

/**
 * Which text to read: the plain part when it holds a charge, else the HTML's text when that
 * does (a stub or "none" plain part is passed over), else whichever has any text.
 */
export function pickBody(plain: string | undefined, html: string | undefined): string {
  const fromHtml = html ? htmlToText(html) : '';
  const text = plain ? tidy(plain) : '';
  if (text && hasCharge(text)) return text;
  if (fromHtml && hasCharge(fromHtml)) return fromHtml;
  return fromHtml || text;
}
