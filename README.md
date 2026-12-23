# Planbord

Het magneetbord als app, naast de aquarium-app.

- **index.html**: het bord. Magneten slepen of tikken van ✗ naar ✓, stemming kiezen, vandaag of de hele week.
- **beheer.html**: week plannen, magneten maken (tekening, foto of emoji), terugkijken, teksten en tijden.
- Achter het adres `?demo` zetten geeft een voorbeeld zonder inloggen. Dat raakt de echte gegevens niet.

## Online zetten (GitHub Pages)
1. Maak op hetzelfde GitHub-account als de aquarium-app een nieuwe repository `planbord`.
2. Upload alles uit deze map.
3. **Settings > Pages**: branch `main`, map `/ (root)`.
4. Open `https://<account>.github.io/planbord/`. Wie op dat apparaat al is ingelogd bij het aquarium, is hier ook ingelogd.
5. Android: menu > App installeren. iPhone/iPad: Deel > Zet op beginscherm.

## Database
`supabase/schema.sql` staat al in het project van de aquarium-app. De accounts komen uit `aq_members`.
`pb_settings.kid_email` bepaalt van welk kind het bord is; andere kinderen zien het niet.

## Iets aanpassen
- Nieuwe tekening: `js/pictos.js`. Animaties: `js/scenes.js` met de beelden in `maatjes/` (elk vel is 2x2 beelden, het laatste is de duim omhoog) en de filmpjes in `film/`. Zonder filmpje spelen de tekeningen.
- Zet in `js/config.js` nooit een sleutel die met `sb_secret_` begint.
