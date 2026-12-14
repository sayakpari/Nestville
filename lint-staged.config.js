// legacy-frontend/ is a read-only reference with its own (uninstalled) ESLint config: skip it.
const notLegacy = (files) =>
  files.filter((f) => !f.replace(/\\/g, '/').includes('/legacy-frontend/'));
const quote = (files) => files.map((f) => JSON.stringify(f)).join(' ');

export default {
  '*.{ts,tsx,js,mjs,cjs}': (files) => {
    const own = notLegacy(files);
    return own.length
      ? [`eslint --fix --no-warn-ignored ${quote(own)}`, `prettier --write ${quote(own)}`]
      : [];
  },
  '*.{json,md,css,html,yml,yaml}': (files) => {
    const own = notLegacy(files);
    return own.length ? [`prettier --write ${quote(own)}`] : [];
  },
};
