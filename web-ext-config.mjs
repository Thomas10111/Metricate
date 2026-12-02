// Settings for Mozilla's web-ext tool (npm run lint, npm run sign).
// The add-on is the extension folder; its TypeScript sources stay out of the package.
export default {
    sourceDir: 'extension',
    artifactsDir: 'web-ext-artifacts',
    ignoreFiles: ['src', 'test', 'icons/icon.svg'],
    sign: {
        channel: 'unlisted',
    },
};
