# Naim

Pilotez vos streamers Naim (Uniti, Star, Atom, Nova, Mu-so, ND5 XS 2...) depuis Gladys, uniquement sur votre réseau local : pas de compte, pas de cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le magasin des intégrations externes.
2. Cherchez **Naim** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse du streamer** : l'adresse IP ou le nom d'hôte du streamer. Donnez-lui une adresse fixe (réservation DHCP dans votre box), car l'appareil Gladys y est lié.
- **Port de l'API** : 15081 sauf modification.
- **Intervalle de rafraîchissement** : fréquence de lecture du streamer (une minute minimum).

Le bouton **Tester la connexion** vérifie que le streamer répond.

## Appareils

Découvrez l'appareil **Naim streamer** dans Gladys et ajoutez-le. Il expose l'alimentation, l'état de lecture (lecture, pause, arrêt), le titre, l'artiste, l'album et la pochette, le volume, le mode muet et les boutons précédent / suivant.

## Scènes et tableaux de bord

- **Déclencheurs** : _Morceau changé_ (variables : titre, artiste, album) et _Alimentation changée_ (allumé ou veille).
- **Actions** : _Régler le volume_ (0 à 100), _Contrôler la lecture_ (lecture, pause, arrêt, suivant, précédent) et _Allumer ou mettre en veille_.
- **Widget** : _Naim en lecture_ affiche le titre, l'artiste et le volume, avec les boutons précédent, lecture/pause, suivant et marche/veille.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-naim/issues).
