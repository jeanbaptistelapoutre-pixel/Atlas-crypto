'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function loadFormat() {
  const context=vm.createContext({window:{}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','format.js'),'utf8'),context);
  return context.window.AtlasFormat;
}

test('does not turn missing percentage and price data into a displayed zero',()=>{
  const format=loadFormat();
  assert.equal(format.formatPct(null),'—');
  assert.equal(format.formatPct(undefined),'—');
  assert.equal(format.formatPct(''),'—');
  assert.equal(format.formatPct('not-a-number'),'—');
  assert.equal(format.formatPrice(null),'—');
});

test('continues to format genuine zero values as zero',()=>{
  const format=loadFormat();
  assert.equal(format.formatPct(0),'0,00 %');
  assert.equal(format.formatMoney(0),'0,00 USDC');
  assert.equal(format.formatQty('0',8),'0');
});

test('formats USDC with its internal six-decimal precision when requested',()=>{
  const format=loadFormat();
  assert.equal(format.formatUsdcPrecise('123456789'),'123,456789 USDC');
  assert.equal(format.formatUsdcPrecise('1000000'),'1,00 USDC');
});


test('does not assign a positive or negative colour to an unknown or flat daily change',()=>{
  const format=loadFormat();
  assert.equal(format.formatChangeClass(null),'');
  assert.equal(format.formatChangeClass(undefined),'');
  assert.equal(format.formatChangeClass(''),'');
  assert.equal(format.formatChangeClass('not-a-number'),'');
  assert.equal(format.formatChangeClass(0),'');
  assert.equal(format.formatChangeClass('1.25'),'positive');
  assert.equal(format.formatChangeClass('-0.01'),'negative');
});


test('neutralizes spreadsheet formula prefixes in imported free-text CSV fields',()=>{
  const format=loadFormat();
  assert.equal(format.sanitizeCsvText('Binance Spot'),'Binance Spot');
  assert.equal(format.sanitizeCsvText('=HYPERLINK("https://example.invalid")'),"'=HYPERLINK(\"https://example.invalid\")");
  assert.equal(format.sanitizeCsvText('  +SUM(1,1)'),"'  +SUM(1,1)");
  assert.equal(format.sanitizeCsvText('\\t@SUM(1,1)'),"'\\t@SUM(1,1)");
  assert.equal(format.sanitizeCsvText('-123.45'),"'-123.45");
});
