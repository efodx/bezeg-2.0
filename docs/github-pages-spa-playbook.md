# GitHub Pages SPA playbook

1. Pick a static build, output directory and public base. Align the bundler base, router basename, links and asset URLs.
2. Choose hash routing or an explicit fallback for clean paths. For a fallback, verify first visit, refresh, query/hash preservation and a proper in-app unknown-route result. Keep the attribution for any borrowed fallback.
3. Build once. Test the production artifact at its real base and deploy the verified artifact. Give write credentials only to deployment. Verify the public base URL and a direct deep link after publishing.

## Bezeg's gated Actions deployment

Base `/bezeg-2.0/`, artifact `build/`, native Pages source **GitHub Actions**. Vite configuration and the router share the base. `public/404.html` and `index.html` recover deep links and the history-entry bridge restores allowlisted entry state. Keep the original site separate.

`.github/workflows/browser-smoke.yml` verifies the revision and deploys the build from eligible `master` runs. Its scheduled full run does not deploy. A docs-only change can skip the build and deploy when scope detection proves the prior verification and deployment still apply. Use [the publication gate](commands.md#publication). The legacy manual script is documented in its [deployment spec](specs/continuous-deployment.md).

For rollback, revert the affected change on `master` and let Actions verify and deploy the resulting revision.
