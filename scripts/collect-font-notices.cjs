const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const fontkit=require(path.join(root,'vendor/dsh/node_modules/fontkit'));
const dir=path.join(root,'vendor/dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/fonts');
const notices=new Set();
for(const file of fs.readdirSync(dir).filter(n=>n.startsWith('KaTeX_')&&n.endsWith('.woff2'))){
 const font=fontkit.openSync(path.join(dir,file));const records=font.name.records;
 for(const key of ['copyright','license','licenseURL'])for(const text of Object.values(records[key]||{}))notices.add(text);
}
const montserrat=fs.readFileSync(path.join(root,'vendor/dsh/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/styles/Montserrat-OFL.txt'),'utf8');
const output='Font notices extracted from the bundled KaTeX font metadata, followed by the bundled Montserrat notice and shared SIL OFL 1.1 terms. Font files are unmodified.\n\n'+[...notices].join('\n\n')+'\n\n'+montserrat;
fs.writeFileSync(path.join(root,'vendor/LICENSES/fonts-OFL-notices.txt'),output);
fs.writeFileSync(path.join(root,'docs/font-notices.txt'),output);
console.log('Font notices retained for',notices.size,'metadata records.');
