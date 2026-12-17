# FightWorld – open gegevens

Deze map wordt automatisch bijgewerkt door een robot (GitHub Actions, elke 15 minuten). De FightWorld-app leest
`https://rcs-feike.github.io/fightworld-data/live.json`.

| Gegevens | Bron | Hoe vaak |
|---|---|---|
| Evenementen | Wikipedia ("List of ... events") | elke 3 uur |
| Vechtkaarten en uitslagen | Wikipedia (evenementpagina's) | elke 15 min op wedstrijddagen, anders elke 3–6 uur |
| Kampioenen | Wikipedia ("List of ... champions") | dagelijks |
| Vechters (land, geboortedatum, lengte) | Wikidata | dagelijks |
| Nieuws (alleen kop + bron + link) | RSS van officiële sites en sportsites | elk uur |
| Eigen samenvattingen nieuws (12 talen) | geschreven door Claude in `docs/summaries.json` | 2x per dag |
| Kaartverkoop NL/BE | Ticketmaster Discovery API (sleutel alleen als GitHub-secret `TM_KEY`) | dagelijks |

Mislukt een bron, of ziet de nieuwe stand er verdacht uit, dan blijft de vorige goede stand staan. Logboek: `docs/meta.json`.

## Licentie

- Gegevens uit Wikipedia: CC BY-SA 4.0 (bron: Wikipedia-bijdragers). Gegevens uit Wikidata: CC0. Deze verzameling valt
  daarom onder **CC BY-SA 4.0**.
- Nieuws: alleen koppen met een link naar het oorspronkelijke artikel; geen artikeltekst, geen foto's.
- Geen gegevens van Tapology, BoxRec, Sherdog of andere sites die automatisch ophalen verbieden.
- Scripts: MIT.

FightWorld is onafhankelijk en niet verbonden aan de genoemde organisaties.

## De app (testversie)

De FightWorld-app staat in `docs/app/` en draait op `https://rcs-feike.github.io/fightworld-data/app/`. De robot raakt
`docs/app` niet aan. Updaten = nieuwe bestanden in `docs/app` zetten en naar `main` pushen; de workflow "App publiceren"
zet ze online.
