# Naim

Steuern Sie Ihre Naim-Streamer (Uniti, Star, Atom, Nova, Mu-so, ND5 XS 2...) aus Gladys, ausschließlich über Ihr Heimnetz: ohne Konto, ohne Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Naim** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Adresse des Streamers**: IP-Adresse oder Hostname des Streamers. Weisen Sie ihm eine feste Adresse zu (DHCP-Reservierung im Router), da das Gladys-Gerät daran gebunden ist.
- **API-Port**: 15081, sofern nicht geändert.
- **Aktualisierungsintervall**: wie oft der Streamer gelesen wird (mindestens eine Minute).

Mit **Verbindung testen** prüfen Sie, ob der Streamer antwortet.

## Geräte

Suchen Sie das Gerät **Naim streamer** in Gladys und fügen Sie es hinzu. Es bietet Ein/Aus, den Wiedergabestatus (Wiedergabe, Pause, Stopp), Titel, Künstler, Album und Cover, Lautstärke, Stummschaltung sowie die Tasten Zurück / Weiter.

## Szenen und Dashboards

- **Auslöser**: _Titel gewechselt_ (Variablen: Titel, Künstler, Album) und _Stromstatus geändert_ (ein oder Standby).
- **Aktionen**: _Lautstärke einstellen_ (0 bis 100), _Wiedergabe steuern_ (Wiedergabe, Pause, Stopp, weiter, zurück) und _Einschalten oder Standby_.
- **Widget**: _Naim läuft gerade_ zeigt Titel, Künstler und Lautstärke mit den Tasten Zurück, Wiedergabe/Pause, Weiter und Ein/Standby.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-naim/issues).
