# Cannoleria Titulescu

Site-ul restaurantului Cannoleria Titulescu din București: pinsa romana, meniu la zi și rezervări online, în română, engleză și italiană.

HTML, CSS și JavaScript, fără framework. GSAP pentru animații, Cloudflare Pages pentru găzduire, Google Sheets pentru meniu și rezervări, Playwright pentru teste.

## Ce e interesant în el

- **Filmul de la început urmează derularea.** E desenat pe canvas din cadre separate, ca să se oprească pe orice moment. Pornește la prima mișcare a vizitatorului.
- **Meniul e o carte 3D**, cu paginile calculate din conținut. Restaurantul schimbă prețurile într-un Google Sheet, iar site-ul le preia singur în 1-2 minute.
- **Dacă Google nu răspunde, meniul rămâne pe site.** Un worker Cloudflare păstrează ultima variantă bună.
- **Rezervările** ajung direct în foaia restaurantului, cu confirmare pe email și fișier pentru calendar.
- **Fiecare pagină e scrisă în trei limbi la construire**, cu prețuri și date structurate, ca să o poată citi și motoarele de căutare care nu rulează JavaScript.

## Cum e construit

```
vizitator  <-  Cloudflare Pages (dist/)  <-  worker de meniu  <-  Apps Script  <-  Google Sheet "Meniu"
vizitator  ->  Apps Script  ->  Google Sheet "Rezervări" + email de confirmare
```

Schema completă și motivele fiecărei decizii: [fișa tehnică](docs/Fisa-tehnica.pdf). Harta fișierelor: [AGENTS.md](AGENTS.md). Instalarea scripturilor Google: [google-apps-script/CITESTE-MA.md](google-apps-script/CITESTE-MA.md).

## Pornire

```
npm install
npm run build
node scripts/serve.mjs dist 4174
npx playwright test
```

`npm run build:live` ia meniul din Google Sheet înainte de publicare. Testele nu fac rezervări reale.

## Drepturi

Codul este publicat ca lucrare de portofoliu, fără licență de reutilizare. Numele, logo-ul, fotografiile și filmul aparțin Cannoleria.
