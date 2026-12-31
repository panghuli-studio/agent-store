# Changelog

## [0.5.0](https://github.com/panghuli-studio/agent-store/compare/v0.4.0...v0.5.0) (2026-12-31)


### Features

* **api,client:** catalog and install skills hosted only on ClawHub or SkillHub ([#230](https://github.com/panghuli-studio/agent-store/issues/230)) ([7254e31](https://github.com/panghuli-studio/agent-store/commit/7254e31135d3a139c3234b696ac6efe345660fe6))
* **backup:** connect with GitHub device-code sign-in and create the private repository ([#235](https://github.com/panghuli-studio/agent-store/issues/235)) ([431a5f2](https://github.com/panghuli-studio/agent-store/commit/431a5f2ef94529323cf7a4914f5c2f2d2fe8acf0))
* **backup:** revoke the GitHub authorization and delete the remote when disconnecting ([#233](https://github.com/panghuli-studio/agent-store/issues/233)) ([#237](https://github.com/panghuli-studio/agent-store/issues/237)) ([0bc8630](https://github.com/panghuli-studio/agent-store/commit/0bc863031d5a558f7843157d40dab51a29d5c32b))
* **client:** offer backup restore on first launch ([#234](https://github.com/panghuli-studio/agent-store/issues/234)) ([5d7d958](https://github.com/panghuli-studio/agent-store/commit/5d7d9581d7e8b4771c49317d13074c56e54608b6))


### Bug Fixes

* **api:** hand a repo's scan turn on when it gives no skill ([#187](https://github.com/panghuli-studio/agent-store/issues/187)) ([#218](https://github.com/panghuli-studio/agent-store/issues/218)) ([a699e8f](https://github.com/panghuli-studio/agent-store/commit/a699e8fd33a038fcb6d164044ff2ff9ad9f62661))
* **api:** make SkillsMP finds in large repos installable and keep found skills on partial rescans ([#229](https://github.com/panghuli-studio/agent-store/issues/229)) ([fa08706](https://github.com/panghuli-studio/agent-store/commit/fa087065a1e0293c2520912003c2dbf0363c32a9))
* **api:** publish skills found in truncated repos through a persistent directory queue ([#152](https://github.com/panghuli-studio/agent-store/issues/152)) ([#249](https://github.com/panghuli-studio/agent-store/issues/249)) ([7c5ceed](https://github.com/panghuli-studio/agent-store/commit/7c5ceed343e0d3c9d44eea906727f7b03c14f1b4))
* **api:** serve catalog skills the local search missed in the supplement ([#219](https://github.com/panghuli-studio/agent-store/issues/219)) ([3d2c67b](https://github.com/panghuli-studio/agent-store/commit/3d2c67b20af3fe6222bd8d9df97ea18a753e4f9f))
* avoid README discovery collision ([0d4bb67](https://github.com/panghuli-studio/agent-store/commit/0d4bb67b42e2c807274f27f605fa9f9ba3f526ac))
* **backup:** configure the existing GitHub OAuth client ([#238](https://github.com/panghuli-studio/agent-store/issues/238)) ([aa81f09](https://github.com/panghuli-studio/agent-store/commit/aa81f091f758328d6b07b91261b75e53e470adbd))
* **billing:** prepare merchant readiness with production billing blocked ([#246](https://github.com/panghuli-studio/agent-store/issues/246)) ([e407775](https://github.com/panghuli-studio/agent-store/commit/e407775cd260b6aad47dee890e3b9cc3199aa1c6))
* **cli-gui:** take PATH from the login shell on macOS ([#212](https://github.com/panghuli-studio/agent-store/issues/212)) ([cf9b0ee](https://github.com/panghuli-studio/agent-store/commit/cf9b0eea60b402cb11ce31c8b5341bb20a4a7d34))
* **release:** restore the release-only desktop gate ([#264](https://github.com/panghuli-studio/agent-store/issues/264)) ([774c8ef](https://github.com/panghuli-studio/agent-store/commit/774c8efe26b54e8963f45e9cda2cec7adfe5309e))
* restore GHCR authentication after repository transfer ([#223](https://github.com/panghuli-studio/agent-store/issues/223)) ([e535d92](https://github.com/panghuli-studio/agent-store/commit/e535d92e6d23ad0e21cebb19c23620d4058acc3f))
* **security:** scope verified PR-ref false positives in .gitleaksignore ([#270](https://github.com/panghuli-studio/agent-store/issues/270)) ([0bee2d1](https://github.com/panghuli-studio/agent-store/commit/0bee2d1810ca37d35c1c1af7a14959bcc7820669))
* **store:** add canonical URLs, Open Graph images and structured data ([#256](https://github.com/panghuli-studio/agent-store/issues/256)) ([db23193](https://github.com/panghuli-studio/agent-store/commit/db231932ae9fb6c574c3156aa71f7cf62166b1b3))
* **store:** backport React's hydration-replay fix to stop intermittent [#418](https://github.com/panghuli-studio/agent-store/issues/418) ([#215](https://github.com/panghuli-studio/agent-store/issues/215)) ([efe3561](https://github.com/panghuli-studio/agent-store/commit/efe3561cf0743518b5e67ea3e4dee9110fc3dc25))
* **store:** build the sitemap per request so it lists resource pages ([#257](https://github.com/panghuli-studio/agent-store/issues/257)) ([b22b81c](https://github.com/panghuli-studio/agent-store/commit/b22b81cdc25464ae0a476f3fb02f2e0d43e6150c))
* **test:** use the preloaded DOM environment for the desktop suite ([#268](https://github.com/panghuli-studio/agent-store/issues/268)) ([ccdcba4](https://github.com/panghuli-studio/agent-store/commit/ccdcba416b52b8233e838103cffd82457b4badb8))
* update remaining vulnerable Rust dependencies ([#227](https://github.com/panghuli-studio/agent-store/issues/227)) ([7a13e75](https://github.com/panghuli-studio/agent-store/commit/7a13e75856539c7199fdd1dd35910904348313c2))
* update vulnerable dependencies and backport glib iterator fix ([#225](https://github.com/panghuli-studio/agent-store/issues/225)) ([63a8829](https://github.com/panghuli-studio/agent-store/commit/63a88295946df11149022b6b015998e86c9037a0))


### Performance Improvements

* time the API in Server-Timing, stop rate-limiting probes, add a latency budget ([#217](https://github.com/panghuli-studio/agent-store/issues/217)) ([4e4b6d3](https://github.com/panghuli-studio/agent-store/commit/4e4b6d3d88b792a889c163b29a7455884645d885))
