# EduPage karty pre Home Assistant

**0.4.4 · verzia na testovanie** — slovenské karty pre rozvrh, domáce úlohy a známky. Používajú existujúce entity v Home Assistante. Do kariet nezadávaj prihlasovacie údaje. Všetky náhľady používajú fiktívne údaje.

![Týždenný rozvrh s obedom a suplovaním](docs/rozvrh.png)

## Inštalácia cez HACS

1. Najprv nastav [integráciu EduPage](https://github.com/rine77/homeassistantedupage). V HA otvor **Vývojárske nástroje → Stavy**. Vyhľadaj názov dieťaťa a skopíruj ID kalendárov a senzorov. Dostupnosť údajov závisí od školy a nastavenia integrácie.
2. V HACS otvor **⋮ → Vlastné repozitáre**. Pridaj `https://github.com/marekbgtr/ha-edupage-karty` v kategórii **Dashboard**.
3. Vyhľadaj **EduPage karty** a stiahni aktuálnu verziu z vetvy `main`. Pri aktualizácii použi opätovné stiahnutie, ak sa aktualizácia nezobrazí.
4. V **Nastavenia → Ovládacie panely → ⋮ → Zdroje** over, že je modul JavaScript `/hacsfiles/ha-edupage-karty/ha-edupage-karty.js` načítaný iba raz. Ak zdroje nevidíš, zapni rozšírený režim v profile. Odstráň odkazy na staré samostatné moduly edupage-ulohy.js a edupage-rozvrh.js. Pred zmenou si odlož pôvodný súbor a YAML.
5. Obnov stránku na každom zariadení. Na skúšobnom dashboarde vyber **Upraviť → Pridať kartu → Manuálne**. Každú ukážku vlož samostatne a uprav ID. Pri chybe „Custom element doesn't exist“ skontroluj zdroj a vyrovnávaciu pamäť prehliadača.

Pri ručnej inštalácii ulož iba súbor `ha-edupage-karty.js` do priečinka `www` v konfigurácii HA a pridaj zdroj `/local/ha-edupage-karty.js?v=0.4.3` ako modul JavaScript. Vyber si jeden spôsob inštalácie. Pri návrate k staršej verzii obnov pôvodný súbor, zdroj a YAML a obnov stránku.


## Rozvrh
Nahraď príklady svojimi ID. Zopakuj blok dieťaťa pre každé dieťa. Ak entity vynecháš pri ZŠ, rozvrh sa dá vybrať na zariadení. Pole homework zadaj explicitne aj pri prechode zo starej verzie.
```yaml
type: custom:edupage-rozvrh
allow_add: true
children:
  - name: Žiak
    photo: /local/ziak.jpg
    entity: calendar.ziak_zs_timetable
    homework: calendar.ziak_ulohy
    canteen: calendar.ziak_canteen
    zus: calendar.ziak_zus_timetable
    zus_homework: calendar.ziak_zus_ulohy
    clubs: calendar.ziak_kruzky
```
Voliteľné sú photo, zus, zus_homework a clubs. Pre clubs vytvor pre každé dieťa osobitný Miestny kalendár. Na rodičovskej karte povoľ allow_add pre jednorazové udalosti. Pred prepnutím dňa zavri formulár. Opakovanie, zmeny a mazanie rieš cez Kalendár v HA. Na detskom dashboarde vynechaj allow_add. Viditeľnosť tlačidla nenahrádza oprávnenia HA.
Denný a týždenný pohľad zlučujú zdroje podľa času. Značky zadania sa párujú podľa školy, predmetu a dátumu. Časy zariadenia nastav podľa HA.

## Úlohy
 
![Zadania a písomky](docs/ulohy.png)

Použi existujúci vyhradený zoznam Miestne úlohy. Záznamy EDU1 nechaj bez zmeny. Splnenie sa neprenáša do školy.
```yaml
type: custom:edupage-ulohy
todo: todo.edupage_hotovo
include_today: false
children:
  - name: Žiak
    entity: calendar.ziak_ulohy
    zus_homework: calendar.ziak_zus_ulohy
```
Pri úlohách je entity kalendár zadaní, pri rozvrhu kalendár hodín. Ak škola nemá kalendár zadaní ZUŠ, vynechaj zus_homework.

## Obed a rozvrh na tablete
Pri kalendári úloh s koncovkou `_assignments_and_exams` sa automaticky použije kalendár s koncovkou `_canteen`. Inú entitu nastav v poli `canteen` pri dieťati. Hodnota `canteen: false` obed vypne.
V týždni hlavička ukazuje obed pre dátum vybraný navigáciou alebo automatikou. Ťuknutím na deň či hodinu zmeníš zobrazený obed v príslušnej tabuľke. V dennom pohľade sa zobrazuje obed vybraného dňa. Položky Lunch a Obed sa čítajú z kalendára, karta nič neobjednáva.
Pri šírke obrazovky nad 680 CSS pixelov sa tabuľka prispôsobí šírke karty. Na telefóne zostáva možnosť vodorovného posunu.

## Dvojhodiny v ZŠ

Dve samostatné udalosti s rovnakým názvom zostanú samostatné. Pri jednej dlhej udalosti bez prekrytia s inou hodinou ZŠ karta hľadá v načítanom rozvrhu zhodný začiatok a koniec dvojice rovnako dlhých hodín z iného dňa. Ak ich nenájde, predpokladá dve 45-minútové hodiny. Rozdelí ich iba pri prestávke 5 až 30 minút. Časy sú odvodené, kalendár zostáva nezmenený. Ak škola posiela aj iné dlhé bloky, automatiku vypneš cez `lesson_minutes: false`. Vlastnú dĺžku nastav napríklad cez `lesson_minutes: 40` na karte alebo pri dieťati. Chýbajúcu udalosť po jednej bežnej hodine karta nedopĺňa.

## Suplovanie a krúžky

Ťuknutím na šípku pri počte zmien rozbalíš podrobnosti. Panel je po načítaní karty zbalený. Každé dieťa má svoj panel.

Pri `calendar.ziak_zs_timetable` karta hľadá `sensor.ziak_zs_timetable_changes`. Rovnako postupuje pre ZUŠ. Zmeny zobrazí nad rozvrhom pre dátum zo senzora, aj keď hodina z tabuľky zmizla. Integrácia 0.12.2 uvádza dnešný dátum. Nejde o predpoveď suplovania na celý týždeň. Chýbajúci panel nemusí znamenať, že sa vyučovanie nemení.

Triedu určuje pole `student.class_names` alebo vlastné nastavenie. Ak trieda chýba, môžu sa zobraziť aj zmeny iných tried. Záznamy bez uvedenej triedy skontroluj v škole. Vlastné ID nastav cez `changes` a `zus_changes`, prípadne zadaj `false` na vypnutie zdroja.

V tabuľke aj dennom prehľade sú učiteľ a učebňa predvolene skryté pre všetky predmety aj krúžky. V detaile zostávajú dostupné. Obe voľby môžeš meniť nezávisle priamo pod `type` alebo osobitne pri dieťati. Nastavenie dieťaťa má prednosť.

```yaml
show_teacher: false
show_room: true
```

Ak škola uvádza iba „Krúžok“, môžeš ho premenovať. Vlastný názov nastav v bloku dieťaťa, na rovnakej úrovni ako `entity`. Dni sú 1 až 7 od pondelka. Použije sa prvé zhodné pravidlo. Pri dvoch krúžkoch v rovnakom čase pridaj `room` alebo `teacher` podľa detailu. Bez rozlišujúceho údaja sa rovnaké udalosti nedajú spoľahlivo pomenovať samostatne.

```yaml
changes: sensor.ziak_zs_timetable_changes
class_name: "4.A"
club_names:
  - day: 1
    time: "11:45"
    room: "12"
    name: Šach
  - day: 1
    time: "11:45"
    room: "25"
    name: Keramika
```

## Známky

![Najnovšie hodnotenia podľa dieťaťa](docs/znamky.png)

```yaml
type: custom:edupage-znamky
children:
  - name: Nina
    entity: calendar.nina_zs_timetable
  - name: Filip
    entity: calendar.filip_zs_timetable
```

Ovál zobrazuje známku od zelenej jednotky po červenú päťku. Ak senzor posiela body a maximum, karta vypočíta orientačnú známku. Vedľa nej uvádza body, percentá a označenie „prepočet“. Škola môže používať inú stupnicu.

`grade_thresholds: [90, 75, 50, 30]` určuje dolné hranice v percentách pre 1, 2, 3 a 4 vrátane. Nižší výsledok je 5. Voľbu vlož pod `type` alebo k dieťaťu. Hodnota `grade_thresholds: false` ponechá bodové výsledky bez prepočtu. Priame známky zostanú farebné.

Karta odvodí z ID rozvrhu predponu senzorov, napríklad `sensor.nina_zs_`. Pre ďalšiu školu pridaj samostatný blok. Tlačidlá prepínajú poradie podľa dátumu a predmetu. Ťuknutím na hodnotenie otvoríš podrobnosti. Karta zobrazuje len hodnotenia sprístupnené v atribútoch senzorov.

Ak známky chýbajú, v nastaveniach integrácie skontroluj výber predmetov a v Stavoch vyhľadaj senzor s atribútom `grade_1_grade_n`. Pri zmenených ID použi presný zoznam. Pole `names` umožňuje skrátiť názov predmetu.

```yaml
type: custom:edupage-znamky
children:
  - name: Nina
    sensors:
      - sensor.nina_matematika
    names:
      sensor.nina_matematika: Matematika
```

## Ako testovať

- Porovnaj rozvrh, dátum obeda, miestnosti a dnešné suplovanie s EduPage. Vyskúšaj denný pohľad a prechod do ďalšieho týždňa.
- Skontroluj dlhé zadanie, označenie a vrátenie úlohy na druhom zariadení. Porovnaj obe zobrazenia známok so školou.
- Pri probléme otvor [hlásenie](https://github.com/marekbgtr/ha-edupage-karty/issues). Uveď verziu HA, integrácie, kariet, prehliadač, kroky, očakávaný a skutočný výsledok. Nahraď mená, školy, ID, fotky a školské údaje fiktívnymi hodnotami. Neposielaj heslá, tokeny ani kompletnú diagnostiku.
- Vývojári môžu v testovacom prostredí spustiť `python -m pip install playwright`, `python -m playwright install chromium` a `python tests/preview.py`. Test vygeneruje náhľady do `docs` bez pripojenia k HA.

## Voliteľné suplovanie na zajtra (experimentálne)

Integrácia homeassistantedupage 0.12.2 sťahuje štandardným senzorom iba dnešok. Tento doplnok využíva jej existujúce prihlásenie a zámok na ďalšiu požiadavku každých 30 minút pre každú nastavenú školu. Používa interné rozhranie integrácie, ktoré sa môže pri aktualizácii zmeniť. Doplnok sa inštaluje a aktualizuje ručne, samostatne od karty HACS.

1. Zálohuj konfiguráciu HA. Stiahni [ZIP senzora](optional/edupage-zajtra.zip?raw=1). Skopíruj z neho priečinok `edupage_zajtra` do existujúceho `custom_components` vedľa `homeassistantedupage`. Výsledkom má byť `custom_components/edupage_zajtra/manifest.json`.
2. Do configuration.yaml vlož príklad s vlastným ID rozvrhu a triedou z EduPage. Ak už máš sekciu sensor, pridaj do nej len položku od pomlčky. Pri použití !include pridaj položku do príslušného súboru.

```yaml
sensor:
  - platform: edupage_zajtra
    name: Nina suplovanie zajtra
    timetable: calendar.nina_zs_timetable
    class_name: "4.A"
```

3. Skontroluj konfiguráciu a reštartuj HA. V Stavoch over ID senzora, atribút date a change_1_title. Ak sa EduPage načítalo neskôr, zavolaj homeassistant.update_entity pre nový senzor. Nula znamená, že zdroj nevrátil zodpovedajúce záznamy. Pri nedostupnosti alebo odlišnom označení triedy over zmeny priamo v škole.
4. V karte rozvrhu pod príslušné dieťa k entity doplň `tomorrow_changes: sensor.nina_suplovanie_zajtra`. Pre samostatný senzor umeleckej školy slúži `zus_tomorrow_changes`. Panel nad rozvrhom zobrazí zmeny, ak zobrazené obdobie zahŕňa zajtrajšok. Časy ani mená v pôvodnom kalendári sa neprepisujú.
5. Pre odinštalovanie odstráň tieto voľby a príslušné položky sensor, reštartuj HA a odstráň iba priečinok edupage_zajtra.


## História rozvrhu a ďalšie zadania

Od verzie 0.4.4 si karta v prehliadači pamätá načítané hodiny ZŠ a ZUŠ podľa používateľa HA a kalendára. Ak pre minulý deň kalendár nevráti žiadne hodiny, karta použije posledný uložený rozvrh až 30 dní spätne. Môže ísť aj o pôvodne plánované hodiny. Dnešok a budúce dni sa zobrazujú iba zo živých údajov. Vymazaním údajov stránky sa história stratí.

„Ďalšie zadania“ sú úlohy a písomky zo zobrazeného obdobia bez zodpovedajúcej nezrušenej hodiny podľa školy, dátumu a predmetu. Zoznam slúži na čítanie.
