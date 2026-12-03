# Naim

Control your Naim streamers (Uniti, Star, Atom, Nova, Mu-so, ND5 XS 2...) from Gladys, over your home network only: no account, no cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Naim** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Streamer address**: the IP address or host name of the streamer. Give it a fixed address (DHCP reservation in your router), because the Gladys device is tied to it.
- **API port**: 15081 unless you changed it.
- **Refresh interval**: how often the streamer is read (one minute minimum).

Use **Test the connection** to check that the streamer answers.

## Devices

Discover the **Naim streamer** device in Gladys and add it. It exposes the power, the playback state (play, pause, stop), the title, artist, album and artwork, the volume, the mute, and the previous / next buttons.

## Scenes and dashboards

- **Triggers**: _Track changed_ (variables: title, artist, album) and _Power changed_ (on or standby).
- **Actions**: _Set the volume_ (0 to 100), _Control playback_ (play, pause, stop, next, previous) and _Turn on or standby_.
- **Widget**: _Naim now playing_ shows the title, the artist and the volume, with previous, play/pause, next and power buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-naim/issues).
