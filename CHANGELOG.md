# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.0] - 2026-12-03

### Added

- Naim streamer device (music player): power, playback state, title, artist, album, artwork, volume, mute, previous and next, read over the streamer's local HTTP API.
- Scene triggers `track_changed` and `power_changed`, scene actions `set_volume`, `player_command` and `set_power`, and the `now_playing` dashboard widget.
- Configuration (streamer address, port, refresh interval) with a connection test, texts in English, French, German and Spanish.
- Cover image and documentation in four languages.

### Removed

- The template's demonstration devices, weather provider, scene entries and widget.

### Changed

- The `@gladysassistant/integration-sdk` dependency was already at its latest version (0.16.1): no upgrade needed.

[Unreleased]: https://github.com/gboulvin/gladys-naim/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/gboulvin/gladys-naim/releases/tag/v1.1.0
