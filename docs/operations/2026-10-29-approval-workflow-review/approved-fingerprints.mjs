import { computeOccurrenceFingerprints } from '../../../packages/shared/dist/index.js';
let input = '';
for await (const chunk of process.stdin) input += chunk;
console.log(JSON.stringify(await computeOccurrenceFingerprints(JSON.parse(input))));
