# Smilyft

Appli de sport, de nutrition et de suivi du poids. Ce dépôt ne contient que les fichiers à installer
(le code reste privé).

## Android

1. Ouvre ce lien sur ton téléphone : **https://github.com/Mathiasjct/smilyft/releases/latest**
2. Touche le fichier `Smilyft-….apk` (en bas, dans « Assets ») pour le télécharger.
3. Ouvre-le. Android demande d'autoriser l'installation depuis ton navigateur : accepte.

Les mises à jour se font ensuite dans l'appli : quand une nouvelle version sort, Smilyft propose
« Mettre à jour ».

## iPhone (avec SideStore, gratuit)

Apple n'autorise pas l'installation directe d'une appli téléchargée. On passe par **SideStore**, qui
installe l'appli avec ton propre identifiant Apple (gratuit).

**Une seule fois, avec un ordinateur (Windows ou Mac) :**

1. Suis le guide officiel : https://docs.sidestore.io (installe SideStore sur l'iPhone avec ton identifiant
   Apple, puis l'appli **LocalDevVPN** que le guide indique).
2. Sur l'iPhone : Réglages › Confidentialité et sécurité › **Mode développeur** : active-le (l'iPhone redémarre).

**Ajouter Smilyft (sans ordinateur) :**

1. Dans SideStore, onglet **Sources** › **+** et colle cette adresse :
   `https://raw.githubusercontent.com/Mathiasjct/smilyft/main/sidestore.json`
2. Onglet **Browse** › Smilyft › **Get**.

**Au quotidien :**

- SideStore renouvelle l'appli tout seul (Wi-Fi + LocalDevVPN actif). Ouvre SideStore de temps en temps.
- Si Smilyft ne s'ouvre plus (plus de 7 jours sans renouvellement) : ouvre SideStore › My Apps ›
  **Refresh All**. Tes données sont gardées.
- Nouvelle version : elle apparaît dans SideStore (My Apps › Update).

Fichier `-sans-sante.ipa` : même appli sans Santé / Apple Watch, au cas où l'installation refuse
le droit « Santé » (à installer à la main depuis la page des versions iPhone).

## Données

Tout reste sur ton téléphone (base chiffrée). Rien n'est vendu ni partagé.
Confidentialité : https://mathiasjct.github.io
