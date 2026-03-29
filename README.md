# Muslim - مواقيت الصلاة في الجزائر

Muslim est une application mobile pour Android et iOS dédiée aux horaires de prière en Algérie. 

## Fonctionnalités

- 58 wilayas d'Algérie avec noms en arabe et en français.
- Calcul des horaires via l'API Aladhan.
- Choix de la méthode de calcul.
- Localisation GPS sur mobile.
- Notifications locales pour les prières.
- Boussole de la Qibla.
- Calendrier mensuel avec sélection d'un jour.
- Interface bilingue arabe et français.
- Mode clair et mode sombre.
- Interface optimisée pour téléphone.

## Technologies

- React 19
- Vite
- TypeScript
- Tailwind CSS v4
- Capacitor 8

## Prérequis

- Node.js 18 ou plus.
- npm.
- Pour Android: Android Studio.
- Pour iOS: Xcode sur macOS.

## Installation

```bash
npm install
```

## Lancer l'application web

```bash
npm run dev
```

## Build web

```bash
npm run build
```

Le build génère le dossier `dist/`.

## Capacitor

L'application est déjà préparée pour Capacitor avec le fichier `capacitor.config.ts`.

Synchroniser le projet après chaque modification du code web:

```bash
npm run build
npx cap sync
```

Ajouter les plateformes natives si elles ne sont pas encore créées:

```bash
npx cap add android
npx cap add ios
```

Ouvrir les projets natifs:

```bash
npx cap open android
npx cap open ios
```

## Générer une application Android

1. Installer Android Studio.
2. Lancer `npm run build`.
3. Lancer `npx cap sync`.
4. Ouvrir le projet Android avec `npx cap open android`.
5. Compiler un APK ou un AAB depuis Android Studio.

## Générer une application iOS

1. Utiliser un Mac avec Xcode.
2. Lancer `npm run build`.
3. Lancer `npx cap sync`.
4. Ouvrir le projet iOS avec `npx cap open ios`.
5. Compiler et archiver l'application depuis Xcode.

## Configuration native

- App ID: `com.muslim.algeria`
- Nom de l'application: `Muslim - مواقيت الصلاة`
- Dossier web: `dist`

## Sources des données

- Horaires de prière: Aladhan API.
- Calcul de la Qibla: calcul géométrique basé sur les coordonnées de La Mecque.

## Stockage local

L'application conserve localement:

- La wilaya sélectionnée.
- La méthode de calcul.
- Le madhhab.
- La langue.
- Le thème clair ou sombre.
- Les coordonnées GPS personnalisées si elles sont activées.

## Structure du projet

- `src/App.tsx` - interface principale de l'application.
- `src/native.ts` - intégration Capacitor pour le mobile.
- `src/main.tsx` - point d'entrée React.
- `src/index.css` - styles globaux.
- `public/manifest.json` - manifeste web.
- `capacitor.config.ts` - configuration Capacitor.

## Remarques

- Les notifications locales et le GPS fonctionnent sur les appareils mobiles via Capacitor.
- L'application peut aussi fonctionner en mode web, mais certaines fonctions natives nécessitent Android ou iOS.

## Licence

Projet privé ou selon votre besoin. Ajoutez ici la licence de votre choix si nécessaire.# Muslim---
