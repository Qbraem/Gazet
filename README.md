# Gazet — prototype

Alle Belgische kranten in één rustige reader. Webprototype: Node 20+, geen dependencies.

## Lokaal draaien
    node server.js        # http://localhost:3000
    npm test              # test clustering en regio's

## Op Render (gratis plan)
1. Maak een GitHub-repo (bv. `Qbraem/Gazet`) en upload deze map.
2. Render → New → Blueprint → kies de repo (`render.yaml` doet de rest).
3. Optioneel: zet `UPSTASH_REDIS_REST_URL` en `UPSTASH_REDIS_REST_TOKEN` (dezelfde Upstash als Moose),
   dan overleeft de nieuwscache een herstart en is de app na het opstarten meteen gevuld.

De server haalt feeds alleen op als iemand de app opent (cache 5 min), zodat de service mag slapen
en je 750 gratis uren niet opgaan.

## Bronnen
`sources.json`. Kranten zonder feed-URL (Mediahuis, BRUZZ) zoekt de server zelf via de homepage.
Check na de eerste deploy `/api/status`: daar zie je per krant of de feed werkt.

## Endpoints
- `/api/feed` — artikels, clusters (zelfde verhaal over kranten heen), rubrieken, regio's
- `/api/article?url=` — reader view (alleen URL's van bronnen uit `sources.json`); plus-artikels tonen enkel de intro
- `/api/status` — status per krant

## Mappen
- `lib/feeds.js` RSS/Atom ophalen en parsen
- `lib/tags.js` rubrieken en regio's (provincies + gemeenten, uitbreidbaar)
- `lib/cluster.js` hetzelfde verhaal groeperen
- `lib/reader.js` leesbare tekst + betaalmuurdetectie
- `public/` de app
