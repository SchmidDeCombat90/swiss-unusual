# Suisse insolite - site test avec Claude

La Suisse en données inutiles, mais vraies : noms de chiens, fondue, rivières, séismes et votations.
Site React construit avec [Alpina UI](https://alpinaui.com/) et des données ouvertes suisses.

## Modules

| N° | Module | État |
| --- | --- | --- |
| 01 | Atlas de la Suisse absurde | en ligne |
| 02 | Ta commune en 30 secondes | en ligne |
| 03 | Devine la commune (quiz) | en ligne |
| 04 | La Suisse en direct | en ligne |
| 05 | Baignade ou fondue ? | en ligne |
| 06 | Le Röstigraben, votation par votation | en ligne |

## Comment ça marche

- Les sources qui l'autorisent sont interrogées **en direct** depuis le navigateur (`src/lib/api.ts`).
- Les autres sont récupérées **chaque nuit** par GitHub Actions (`scripts/fetch-relay.mjs`), écrites dans `public/data/relay.json`, puis publiées avec le site. Si une source échoue, sa dernière valeur est conservée.
- Le workflow `.github/workflows/deploy.yml` reconstruit et publie le site sur GitHub Pages à chaque push et chaque nuit.

## En local

```sh
npm install
node scripts/fetch-relay.mjs   # facultatif : rafraîchit les données relayées
npm run dev
```
