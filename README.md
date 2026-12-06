# Bezeg 2.0

Bezeg is an interactive mathematics app for students and educators. Explore curves and other constructions by dragging points, changing parameters or following chapter examples.

[Open Bezeg](https://efodx.github.io/bezeg-2.0/) · [Documentation](docs/README.md)

## Run locally

Use the Node version in [.nvmrc](.nvmrc).

```sh
npm ci
npm start
```

Open [the local app](http://localhost:3000/bezeg-2.0/). Use `just --list` to find checks and build commands. [Command guide](docs/commands.md)

## Contribute

Read the [contributor instructions](AGENTS.md). GitHub Actions verifies and deploys eligible changes on `master`. Presets from the original site can be brought over by exporting there and importing through Bezeg 2.0's Preset controls. [Hosting playbook](docs/github-pages-spa-playbook.md)
