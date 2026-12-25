import test from "node:test";
import assert from "node:assert/strict";
import {parseDataset,filterRows,getStats,csvText,safeSource} from "../src/model.js";
import {DEMO} from "../src/demo.js";
test("demo validates, has eight distinct records and five stages",()=>{const d=parseDataset(DEMO);assert.equal(d.rows.length,8);assert.equal(new Set(d.rows.map(r=>r.stage)).size,5);});
test("filter by action, search and archive",()=>{const d=parseDataset(DEMO);assert.equal(getStats(d.rows).needs,2);assert.equal(filterRows(d.rows,{quick:"needs"}).length,2);assert.equal(filterRows(d.rows,{query:"Northstar"}).length,1);d.rows[0].archived=true;assert.equal(filterRows(d.rows).length,7);assert.equal(filterRows(d.rows,{quick:"archived"}).length,1)});
test("source validation rejects unsafe or non-Gmail links",()=>{assert.equal(safeSource("javascript:alert(1)"),"");assert.equal(safeSource("https://evil.example"),"");assert.equal(safeSource("https://mail.google.com/mail/u/0/#all/example"),"https://mail.google.com/mail/u/0/#all/example")});
test("invalid datasets and duplicate IDs rejected",()=>{assert.throws(()=>parseDataset({rows:[{id:"x"}]}));assert.throws(()=>parseDataset({rows:[DEMO.rows[0],DEMO.rows[0]]}))});
test("CSV export neutralizes spreadsheet formulas",()=>{const d=parseDataset(DEMO);d.rows[0].company="=1+1";assert.ok(csvText(d.rows).includes("'=1+1"));assert.ok(csvText(d.rows).includes("company,role,status"))});
