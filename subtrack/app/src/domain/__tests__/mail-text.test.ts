/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { base64UrlToBytes, bytesToText, charsetOf, decodeEntities, htmlToText, pickBody } from '../mail-text.ts';

test('entities: named, decimal and hex', () => {
  assert.equal(decodeEntities('&pound;4.99 &amp; &#8373;25 &#x20AC;3 &nbsp;&unknown;'), '£4.99 & ₵25 €3  &unknown;');
});

test('HTML reads as it shows: rows are lines, cells are tabs, source line breaks are gone', () => {
  const html = `<html><head><!--[if gte mso 9]><xml><o:PixelsPerInch>96</o:PixelsPerInch></xml><![endif]--><title>Template Base</title></head>
    <body><style>p { color: red }</style>
      <table><tr>
        <td>Subtotal</td>
        <td>&pound;2.89</td>
      </tr><tr><td>Total</td><td>
        &pound;2.89
      </td></tr></table>
      <p><span>Shop received your payment of</span></p>
      <p><span><strong><span>GHS 72.17</span></strong></span><br></p>
      <div>͏ ͏ ͏ &zwnj;</div>
    </body></html>`;
  assert.equal(htmlToText(html), 'Subtotal\t£2.89\nTotal\t£2.89\nShop received your payment of\nGHS 72.17');
});

test('bytes in UTF-8, Latin-1 and Windows-1252; base64url with or without padding', () => {
  const utf8 = Buffer.from('Total GH₵ 25.00 — £4', 'utf8').toString('base64url');
  assert.equal(bytesToText(base64UrlToBytes(utf8)), 'Total GH₵ 25.00 — £4');
  assert.equal(bytesToText(base64UrlToBytes(utf8 + '=='.slice(0, (4 - (utf8.length % 4)) % 4))), 'Total GH₵ 25.00 — £4');
  assert.equal(bytesToText('Total \xa311.99', 'ISO-8859-1'), 'Total £11.99');
  assert.equal(bytesToText('Total \x8013,49', 'windows-1252'), 'Total €13,49');
  assert.equal(bytesToText('bad \xff byte'), 'bad � byte');
  assert.equal(charsetOf('text/html; charset="ISO-8859-1"'), 'ISO-8859-1');
  assert.equal(charsetOf('text/plain'), undefined);
});

test('a stub text part is passed over for the HTML that holds the charge', () => {
  const html = '<p>Shop received your payment of</p><p><b>GHS 72.17</b></p>';
  assert.equal(pickBody('none', html), 'Shop received your payment of\nGHS 72.17');
  assert.equal(pickBody('Open this email in a browser. You will get a GH₵11.85 credit if late.', '<p>Order total</p><p>GH₵ 300.00</p>'), 'Order total\nGH₵ 300.00');
  // A good text part wins.
  assert.equal(pickBody('Amount paid\n€4.31', '<td>Amount paid</td><td>€4.31</td>'), 'Amount paid\n€4.31');
  assert.equal(pickBody(undefined, undefined), '');
});
