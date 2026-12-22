import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {runtime, support} from './config.mjs';
const {runDesktopCli}=await import(pathToFileURL(path.join(runtime,'node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js')));
await runDesktopCli(runtime,support);
