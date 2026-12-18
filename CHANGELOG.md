# Changelog

## [0.4.1](https://github.com/steindvart/ai-for-developers-project-386/compare/v0.4.0...v0.4.1) (2026-12-18)


### Bug Fixes

* **frontend:** show four days per calendar row on phones ([69b6535](https://github.com/steindvart/ai-for-developers-project-386/commit/69b65357c91a881f46098e48193c7428ad3a7061))

## [0.4.0](https://github.com/steindvart/ai-for-developers-project-386/compare/v0.3.0...v0.4.0) (2026-12-15)


### Features

* **frontend:** show the booking form next to the calendar on wide screens ([68b6d51](https://github.com/steindvart/ai-for-developers-project-386/commit/68b6d516df258fc24c166f12b855e0d011f9f47f))

## [0.3.0](https://github.com/steindvart/ai-for-developers-project-386/compare/v0.2.0...v0.3.0) (2026-12-15)


### Features

* seed demo event types and a booking into an empty calendar ([38098e1](https://github.com/steindvart/ai-for-developers-project-386/commit/38098e114f6aa8743c9f48b22b6e204cc7e4a017))


### Documentation

* enable demo data on Render and describe SEED_DEMO ([7001735](https://github.com/steindvart/ai-for-developers-project-386/commit/700173542085328aeabe769ddd92356b6bd38774))

## [0.2.0](https://github.com/steindvart/ai-for-developers-project-386/compare/v0.1.0...v0.2.0) (2026-12-15)


### Features

* **backend:** scaffold Go HTTP server with health endpoint ([9b58d2b](https://github.com/steindvart/ai-for-developers-project-386/commit/9b58d2bddb7590403129cf9aae8953c86222b7fa))
* book a free slot through POST /api/bookings ([#12](https://github.com/steindvart/ai-for-developers-project-386/issues/12)) ([3a51708](https://github.com/steindvart/ai-for-developers-project-386/commit/3a5170868a1abe296d80d5750e7dc6a788a1abb8))
* book the chosen slot on the booking page ([#12](https://github.com/steindvart/ai-for-developers-project-386/issues/12)) ([826aa2e](https://github.com/steindvart/ai-for-developers-project-386/commit/826aa2e0ae96e27c49c47e887ea75799d1550727))
* create event types in the owner area ([#10](https://github.com/steindvart/ai-for-developers-project-386/issues/10)) ([396cae3](https://github.com/steindvart/ai-for-developers-project-386/commit/396cae31a1cd9e01f8b36b208e3c6e8a8715da25))
* create event types through POST /api/event-types ([#10](https://github.com/steindvart/ai-for-developers-project-386/issues/10)) ([19ea926](https://github.com/steindvart/ai-for-developers-project-386/commit/19ea9265037a89a4f9d4059283fd0fed2032231d))
* expose event type duration bounds in the owner rules ([#8](https://github.com/steindvart/ai-for-developers-project-386/issues/8)) ([dcb6de6](https://github.com/steindvart/ai-for-developers-project-386/commit/dcb6de647cb68a6ce5e44d89ff28c8cb46d19aef))
* **frontend:** add home page leading guests to the booking page ([b678b80](https://github.com/steindvart/ai-for-developers-project-386/commit/b678b80968e5424d36347d56df0ad001d4e7098b))
* **frontend:** scaffold React app with Vite, Tailwind and shadcn/ui ([842eb4c](https://github.com/steindvart/ai-for-developers-project-386/commit/842eb4cbafc3eb79ce339a5ccd170773d69d785f))
* list event types on the booking page through the generated client ([#9](https://github.com/steindvart/ai-for-developers-project-386/issues/9)) ([6fc1c24](https://github.com/steindvart/ai-for-developers-project-386/commit/6fc1c245de6118b34a5e8c07d25b32c96745b228))
* list free slots of an event type and the owner schedule ([#11](https://github.com/steindvart/ai-for-developers-project-386/issues/11)) ([cd2fccb](https://github.com/steindvart/ai-for-developers-project-386/commit/cd2fccbebcfaf30c8d1c75da4c8dfbd814077cc0))
* list upcoming bookings through GET /api/bookings ([#13](https://github.com/steindvart/ai-for-developers-project-386/issues/13)) ([8c5c323](https://github.com/steindvart/ai-for-developers-project-386/commit/8c5c323fbf99ec6ff4bdd9e20a0816a0faef9a5f))
* pick a free slot on the booking page ([#11](https://github.com/steindvart/ai-for-developers-project-386/issues/11)) ([9cf67c6](https://github.com/steindvart/ai-for-developers-project-386/commit/9cf67c6092b278d2d78a8589a94cc141a0bc32f9))
* serve event types from SQLite through the generated API server ([#9](https://github.com/steindvart/ai-for-developers-project-386/issues/9)) ([30b8652](https://github.com/steindvart/ai-for-developers-project-386/commit/30b86522c27298c4045dff4a9aac0df25757c1c4))
* serve the frontend build from STATIC_DIR with SPA fallback ([#14](https://github.com/steindvart/ai-for-developers-project-386/issues/14)) ([2366897](https://github.com/steindvart/ai-for-developers-project-386/commit/236689789c50dc15f469044023ba5a9778b5c869))
* show upcoming bookings grouped by day in the owner area ([#13](https://github.com/steindvart/ai-for-developers-project-386/issues/13)) ([0269811](https://github.com/steindvart/ai-for-developers-project-386/commit/026981154741e2bf7eecb5fb462f6e041ada0445))


### Bug Fixes

* answer 404 for any unknown event type id ([#8](https://github.com/steindvart/ai-for-developers-project-386/issues/8)) ([ca14ffd](https://github.com/steindvart/ai-for-developers-project-386/commit/ca14ffd8aa4857a80686d5bc63b3dc04590a4a93))


### Code Refactoring

* name slot types after the glossary ([#8](https://github.com/steindvart/ai-for-developers-project-386/issues/8)) ([f92b426](https://github.com/steindvart/ai-for-developers-project-386/commit/f92b42673517216efcdf04e434998a776af4d182))
* share Problem handling and time ranges across the frontend ([#8](https://github.com/steindvart/ai-for-developers-project-386/issues/8)) ([92a669d](https://github.com/steindvart/ai-for-developers-project-386/commit/92a669d5928b03001206782c1135b52e2c21bebc))
* validate event types in the domain ([#8](https://github.com/steindvart/ai-for-developers-project-386/issues/8)) ([927eb8d](https://github.com/steindvart/ai-for-developers-project-386/commit/927eb8d000fef89ff450b45d1ddd6aa9ddb39739))


### Documentation

* add AGENTS.md with commands, layout and rules ([4c7d6f5](https://github.com/steindvart/ai-for-developers-project-386/commit/4c7d6f58cd83135d4f1b3aabbceb39adde5dfb4e))
* add coding standards and ticket reference rule for commits ([6b998e2](https://github.com/steindvart/ai-for-developers-project-386/commit/6b998e21aa36ecdd0bf161ea1939f1ef87cf13b8))
* add domain glossary and architecture decision records ([9d31bf2](https://github.com/steindvart/ai-for-developers-project-386/commit/9d31bf236e6ba86712182f4044346e28c30a0c6e))
* configure agent skills tracker, triage labels and domain docs ([4d87de0](https://github.com/steindvart/ai-for-developers-project-386/commit/4d87de0616c3912709b276a596d3ad966baf3fb6))
* describe owner and guest scenario in README ([eac681b](https://github.com/steindvart/ai-for-developers-project-386/commit/eac681bbcf3fdd9316521241829d8a5c3b8cd583))
* describe the stack, Docker run and the ephemeral database ([#14](https://github.com/steindvart/ai-for-developers-project-386/issues/14)) ([1f56f09](https://github.com/steindvart/ai-for-developers-project-386/commit/1f56f09db552d701a83916fa10f0d82ef6c68b4f))
* explain how deploys to Render are triggered ([2b0b1c6](https://github.com/steindvart/ai-for-developers-project-386/commit/2b0b1c66cac9b6cd4199b828dcc748083b63fe29))
* link the deployed service on Render ([8382520](https://github.com/steindvart/ai-for-developers-project-386/commit/8382520051424b819468b4c0626fdb13661d4fe9))


### Build System

* describe the Render deploy and connect Render MCP without secrets ([8bae206](https://github.com/steindvart/ai-for-developers-project-386/commit/8bae206a0ef9f69e6dc51d6af164ee48adb11ed2))
* **frontend:** lock react-router dependency ([1695356](https://github.com/steindvart/ai-for-developers-project-386/commit/16953569de290f811dbdb260bcbef86b5fd161b4))
* pin toolchain with mise and wire checks through hk ([0b2b833](https://github.com/steindvart/ai-for-developers-project-386/commit/0b2b83396120d9062ca7d10ac9b8082908393aa0))
* regenerate the contract chain and check it in mise run check ([#9](https://github.com/steindvart/ai-for-developers-project-386/issues/9)) ([ef778f5](https://github.com/steindvart/ai-for-developers-project-386/commit/ef778f5f0b1b5852fae03e3f4ab6405d2f7cae6a))
* ship the server and the frontend as one Docker image ([#14](https://github.com/steindvart/ai-for-developers-project-386/issues/14)) ([401dfaf](https://github.com/steindvart/ai-for-developers-project-386/commit/401dfafa52c352a56f66d65c2125ad2c8c6ac7d9))
* skip the generated changelog in documentation linters ([#15](https://github.com/steindvart/ai-for-developers-project-386/issues/15)) ([f331250](https://github.com/steindvart/ai-for-developers-project-386/commit/f33125014db2ddefc0aea00ab749a4ad9e8269e7))
* stash with patch files in pre-commit to keep worktrees isolated ([64a435e](https://github.com/steindvart/ai-for-developers-project-386/commit/64a435edc739f3a0af29521d0316c813345801ef))


### Continuous Integration

* automate releases with release-please ([#15](https://github.com/steindvart/ai-for-developers-project-386/issues/15)) ([f923185](https://github.com/steindvart/ai-for-developers-project-386/commit/f9231851a2aef2165f22a2fd1fcf04dbceb4a6d5))
* run mise check on every push and pull request ([9fa3448](https://github.com/steindvart/ai-for-developers-project-386/commit/9fa3448166ccc10818f053e089edc02f48a50e3e))
* run the browser scenarios locally and against the Docker image ([#14](https://github.com/steindvart/ai-for-developers-project-386/issues/14)) ([3f42c0b](https://github.com/steindvart/ai-for-developers-project-386/commit/3f42c0bf94ccc720a3476a835b65af705c5b6687))
