// Run with node tests/pdf-routing.cjs. No network, packages or print spooler.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../site/index.html'), 'utf8');
const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id]) =>
  [id, {innerHTML:'',value:'',appendChild(){},focus(){},style:{}}]));
const prints = [];
const page = vm.createContext({
  ...elements, document:{
    documentElement:{style:{setProperty(){}}},body:{dataset:{}},
    getElementById:id=>elements[id],createElement:()=>({})
  },
  window:{print:()=>prints.push(elements.pdfPreview.innerHTML)},
  setTimeout(){},clearTimeout(){}
});
vm.runInContext(html.match(/<script>([\s\S]+?)<\/script>/)[1], page, {timeout:1500});
const styles = vm.runInContext('S',page);
assert.equal(styles.length,12);

let checks=0;
function preview(input,id,selected='apple_glass',source='input_explicit'){
  elements.raw.value=input;
  elements.styleSelect.value=selected;
  page.renderPdfPreview();
  const job=JSON.parse(elements.promptOut.innerText);
  assert.equal(job.selectedStyleId,id,input);
  assert.equal(job.styleSource,source);
  assert.equal(job.rendererName,id+'_renderer');
  assert.equal(job.payloadVersion,'pdf-render-job-v1');
  assert.equal(job.artifactType,'PDF Style Artifact');
  assert.ok(Number.isFinite(Date.parse(job.createdAt)));
  assert.ok(elements.rendererStatus.innerHTML.includes(job.rendererName));
  const className=({operator:'operator',executive_clean:'exec',brutalist_grid:'brutal'})[id] || 'stub';
  assert.ok(elements.pdfPreview.innerHTML.includes('pdf-doc pdf-'+className));
  assert.ok(elements.pdfPreview.innerHTML.includes(job.rendererName));
  checks++;
}
preview('PDF erstellen im Brutalist Grid Format: kurzes Manifest über Operator Fischer','brutalist_grid');
preview('PDF erstellen im Operator-Format: Prompterator Vertriebsdossier','operator');
preview('PDF erstellen im Executive Clean Format: kurzer Vertriebstext für Prompterator','executive_clean');
preview('PDF erstellen: kurzer Prompterator Überblick','operator','operator','ui_selection');
preview('PDF erstellen: 111 Artikel über Operator Fischer','swiss_grid','swiss_grid','ui_selection');
preview('PDF im Operator-Format: 11 Beispiele für Executive Clean','operator');
for(const s of styles){
  preview('PDF erstellen im '+s.name+' Format: über Operator Fischer',s.id);
  preview('PDF erstellen im Stil '+s.number+': Übersicht',s.id);
  preview('PDF erstellen: Kurzfassung',s.id,s.id,'ui_selection');
}
elements.raw.value='PDF im Executive Clean Format: <Test>';
page.printPdf();
assert.equal(prints.length,1);
assert.ok(prints[0].includes('pdf-exec') && prints[0].includes('&lt;Test&gt;'));
elements.raw.value='  ';
page.printPdf();
assert.equal(prints.length,1);
assert.equal(elements.pdfPreview.innerHTML,'');
assert.match(html,/@media print/);
assert.match(html,/@page\s*\{[^}]*size:\s*A4/);
console.log(checks+' routing cases passed, including all 12 styles. Fresh and empty print cases passed.');
