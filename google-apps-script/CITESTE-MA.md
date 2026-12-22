# Rezervări și meniu: Google Sheets

Aceeași foaie de calcul ține rezervările și meniul de pe site. Întâi sunt rezervările, apoi, mai jos, „Meniul din Google Sheets”.

Formularul din site trimite fiecare rezervare către un script Google (Apps Script). Scriptul:

- verifică rezervarea (ziua, ora în program, numărul de persoane, emailul);
- o scrie ca rând nou în foaia „Rezervări”;
- îi trimite clientului emailul „Masa ta la Cannoleria Titulescu e rezervată”, în limba în care a rezervat, cu butonul „Adaugă în Google Calendar” și fișierul pentru Apple Calendar sau Outlook;
- trimite o copie la cannoleria.titulescu@gmail.com;
- șterge în fiecare noapte rezervările din zilele trecute (datele stau cel mult o zi după vizită).

Grupurile de peste 8 persoane nu se confirmă singure: clientul primește „Am primit cererea ta pentru grup”, iar voi îl sunați.

## Instalare (o singură dată, cam 10 minute)

Se face din contul Google al restaurantului. Emailurile pleacă din acel cont.

1. În Google Drive: **Nou > Foi de calcul Google**. Numește foaia „Rezervări Cannoleria”.
2. În foaie: **Extensii > Apps Script**.
3. Șterge tot ce e în fișierul `Code.gs` și lipește în locul lui tot conținutul fișierului `Rezervari.gs` din acest folder. Apasă **Salvează**.
4. Din **Setări proiect** (rotița din stânga): la „Fus orar” alege **(GMT+02:00) București**.
5. Înapoi în editor, sus, alege funcția `setup` și apasă **Rulează**. Google cere permisiuni (foaia, trimiterea de email, declanșatoare): apasă **Permite**. Dacă apare „Google nu a verificat această aplicație”, apasă **Avansat > Accesează (nesigur)**: scriptul e al vostru, nu al altcuiva.
   După rulare, foaia are capul de tabel și ștergerea de noapte e programată.
6. Sus dreapta: **Implementare > Implementare nouă**. La tip alege **Aplicație web**:
   - Execută ca: **Eu**
   - Cine are acces: **Oricine**
   Apasă **Implementează** și copiază adresa care se termină în `/exec`.
7. Trimite-mi adresa (sau pune-o singur): în `index.html`, la `data-booking-url=""`, între ghilimele. Apoi `npm run build` și publicarea.

Până la pasul 7, formularul din site nu trimite nimic: îi spune clientului că rezervările online nu sunt încă active și îi arată butonul de WhatsApp.

## Meniul din Google Sheets (o singură dată, cam 5 minute)

Clientul schimbă meniul din foaia „Meniu”. Ghidul lui e în `GHID-MENIU.md`.

1. Deschide foaia de calcul cu rezervările, apoi **Extensii > Apps Script**.
2. Lângă „Fișiere” apasă **+ > Script** și numește-l `Meniu`. Șterge ce e în el și lipește tot conținutul fișierului `Meniu.gs` din acest folder. Apasă **Salvează**.
3. Sus, alege funcția `pregatesteMeniul` și apasă **Rulează**. În foaie apare „Meniu”, completată cu meniul de pe site. Dacă foaia are deja ceva în ea, funcția nu schimbă nimic.
4. **Implementare > Gestionează implementările > editează > Versiune nouă > Implementează**. Adresa rămâne aceeași.

Verificare: deschide în browser adresa care se termină în `/exec`. Trebuie să vezi un text care începe cu `{"ok":true,"dishes":[`.

Cum ajunge pe site: o funcție mică de pe Cloudflare (`_worker.js`, făcută de `npm run build`) citește foaia cel mult o dată pe minut. Dacă Google nu răspunde, site-ul arată ultimul meniu bun. Vizitatorii nu iau legătura cu Google pentru meniu. Din foaie se citește doar „Meniu”, niciodată rezervările.

Înainte de fiecare publicare rulează `npm run build:live`: pune meniul din foaie și în paginile pe care le citește Google, și în copia de rezervă. Pe calculator, meniul din foaie se vede cu `node scripts/serve.mjs dist 4174 --live`.

## De verificat după instalare

- Fă o rezervare de test din site cu adresa ta de email. Trebuie să apară rândul în foaie, să primești emailul și să vină copia la cannoleria.titulescu@gmail.com.
- Șterge rândul de test din foaie.

## Când se schimbă ceva

Regulile din script trebuie să fie aceleași ca în site. Dacă se schimbă programul, zilele închise (de exemplu sărbătorile), numărul maxim de persoane sau adresa de email a restaurantului, se schimbă în ambele locuri:

- în `Rezervari.gs`: `HOURS`, `CLOSED_DAYS`, `MAX_PEOPLE`, `RESTAURANT_EMAIL`;
- în site: `js/planner.js` și `js/config.js` (`CLOSED_DAYS`).

După orice modificare în script: **Implementare > Gestionează implementările > editează > Versiune nouă > Implementează**. Adresa rămâne aceeași.

## Limite de știut

- Un cont Gmail obișnuit trimite cam 100 de emailuri pe zi prin scripturi (un cont Google Workspace, 1.500). Fiecare rezervare consumă două (clientului și copia voastră). Când limita e aproape, formularul îi spune clientului să scrie pe WhatsApp. Mesajele din pagina de contact se opresc mai devreme, ca să rămână 20 de emailuri pentru rezervări.
- O căsuță de email poate primi cel mult 3 confirmări în 6 ore, chiar dacă adresa e scrisă cu puncte sau cu „+ceva”.
- Emailul îl salută pe client pe nume doar dacă numele arată a nume. Dacă cineva scrie acolo un link sau un anunț, clientul primește „Bună,”, iar în foaie rămâne ce a scris.
- Rezervarea se confirmă automat pentru orice oră din program: scriptul nu știe câte mese libere aveți. Dacă o seară e plină, sunați clientul și anulați.
- În calendarul clientului masa apare cu durata de 90 de minute.

## Siguranța datelor

- Foaia e baza de date cu clienții. În Google Sheets, la **Distribuie**, accesul general trebuie să fie **Restricționat**, iar în listă doar oamenii care lucrează cu rezervările.
- Contul Google al restaurantului trebuie să aibă **verificarea în doi pași** pornită. Cine intră în cont vede toate rezervările. Politica de confidențialitate spune că este pornită.
- Cine poate edita foaia „Meniu” vede și rezervările, pentru că sunt în aceeași foaie de calcul. Dă acces doar celor care au voie să le vadă pe amândouă.
- Scriptul șterge rândurile din foaie. Emailurile rămân în Gmail, și cele primite, și cele trimise clienților, până le ștergeți voi.

## Datele personale

Formularul strânge nume, email și, opțional, telefon, iar acestea ajung în Google Sheets și Gmail. Politica de confidențialitate și politica de rezervări descriu asta de la 22 decembrie 2026. Dacă schimbi ce strânge formularul sau cât se păstrează datele (`MESSAGE_DAYS`, `purgeOld`), schimbă și politicile.
