import {build} from 'esbuild';
await build({entryPoints:{app:'src/app.js',background:'src/background.js'}, bundle:true,format:'esm',platform:'browser',target:['chrome105','firefox115','safari16'],outdir:'assets',minify:true,legalComments:'eof'});
