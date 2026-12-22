# SEO după publicare: pașii din afara site-ului

Site-ul e pregătit. Ce contează mai departe pentru o căutare locală se face în conturile restaurantului. Ordinea e după efect.

Datele de folosit peste tot, literă cu literă:

- **Nume:** Cannoleria Titulescu
- **Adresă:** Șos. Nicolae Titulescu 92, Sector 1, București 011146
- **Telefon:** 0773 957 224
- **Email:** titulescu@cannoleria.ro
- **Program:** luni–vineri 10:30–22:00, sâmbătă–duminică 12:30–22:00
- **Site:** https://cannoleriatitulescu.ro/

## În ziua publicării

1. **Cloudflare: lasă AI-ul să citească site-ul.** În contul Cloudflare, la domeniu, caută setările pentru boți AI („AI Crawl Control” sau „Block AI bots”). Verifică să nu fie blocați și să nu fie pornit un robots.txt administrat de Cloudflare. Altfel ChatGPT, Claude și Perplexity pot primi refuz, orice ar scrie în site. Apoi deschide `https://cannoleriatitulescu.ro/robots.txt`: trebuie să conțină doar `User-agent: *`, `Allow: /` și linkul spre sitemap.
2. **Google Search Console:** adaugă domeniul, apoi trimite `https://cannoleriatitulescu.ro/sitemap.xml`. Cu „Inspectează adresa URL” cere indexarea pentru prima pagină, `/meniu` și `/contact`.
3. **Bing Webmaster Tools:** importă site-ul din Search Console. Copilot folosește Bing, iar ChatGPT caută și el pe web.
4. **Verifică datele structurate** pentru prima pagină și `/meniu` în https://search.google.com/test/rich-results și https://validator.schema.org/.

## În prima săptămână

5. **Google Business Profile** (cel mai important pentru „restaurant lângă mine” și Maps):
   - Categorie principală: Restaurant italian. Secundare, doar dacă se potrivesc: Restaurant cu pizza, Patiserie, Cafenea.
   - Site: `https://cannoleriatitulescu.ro/`. Meniu: `https://cannoleriatitulescu.ro/meniu`. Rezervări: `https://cannoleriatitulescu.ro/#rezervare`.
   - Program special: închis pe 25 și 26 decembrie.
   - Poze reale: fațada, sala, pinsa, cannoli.
6. **Link de pe cannoleria.ro.** Pagina https://cannoleria.ro/cannoleria-titulescu/ e pagina oficială a localului, dar nu are nici adresa, nici link spre site. Cere brandului să le adauge. E cel mai ușor și mai valoros link pe care îl poți obține.
7. **Link în bio** pe Instagram și TikTok, spre site.
8. **Bing Places, Apple Business Connect, TripAdvisor, Waze și OpenStreetMap:** creează sau revendică localul, cu datele de mai sus.

## În fiecare lună

9. **Recenzii Google:** cere-le tuturor clienților, constant, fără reduceri sau cadouri în schimb și fără să alegi doar clienții mulțumiți. Răspunde la toate.
10. **Liste și articole locale.** La căutările de test din 22 decembrie 2026 au apărut wanderlog.com, inyourpocket.com, visitbucharest.today, bucharest.ro, zilesinopti.ro și tripadvisor.com. Scrie-le și propune localul, cu premiul RADAR de Media 2023 și 2024 și două poze.
11. **Publicarea meniului nou:** rulează `npm run build:live` și republică, ca Google să vadă prețurile din foaie.

## Punctul de plecare (22 decembrie 2026)

Căutări făcute cu un motor web general, nu cu Google din România. Rezultatele se schimbă de la o zi la alta.

| Căutare | Localul din Titulescu | Ce a apărut |
|---|---|---|
| Cannoleria Titulescu Șos. Nicolae Titulescu 92 București telefon program | nu | Wanderlog, pentru localul din Floreasca |
| pinsa romana București unde mănânc | nu | La Pinserie și ghiduri generale |
| restaurant italian Sector 1 București Titulescu Piața Victoriei pinsa cannoli | nu | Wanderlog (Floreasca), Buongiorno, Osteria Gioia |
| where to eat cannoli Bucharest Italian pinsa restaurant | nu | Wanderlog (Floreasca), Grano, Capricciosa |

Repetă aceleași căutări la 30 de zile după publicare, în Google, ChatGPT și Perplexity.

## Ce ar mai ajuta pe site

Informații pe care oamenii le caută și pe care nu le avem confirmate: parcare, terasă, livrare, plata cu cardul, acces cu căruciorul, animale de companie, cea mai apropiată stație de metrou. Odată confirmate, intră la „Domande” și în răspunsurile asistentului.
