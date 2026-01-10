require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });
const { analyzeUrl } = require('../src/lib/ai/phishingAnalyzer');

(async () => {
  try {
    const res = await analyzeUrl('https://d2295db6.connwa.pages.dev/');
    console.log(JSON.stringify(res, null, 2));
  } catch (err) {
    console.error('error', err);
  }
})();
