# EduPage karty 0.3.1
Dve slovenské karty pre Home Assistant v jednom module. Potrebujú už pripojené kalendáre škôl. Údaje sa čítajú z Home Assistanta.

## HACS
V HACS → vlastné repozitáre pridaj URL repozitára ha-edupage-karty ako Dashboard. Stiahni ho. Skontroluj zdroj /hacsfiles/ha-edupage-karty/ha-edupage-karty.js (modul JavaScript). Počas prechodu odstráň zo ZDROJOV odkazy na edupage-ulohy.js a edupage-rozvrh.js, potom znovu načítaj dashboard na všetkých zariadeniach. Staré súbory si nechaj na návrat. Nenačítavaj naraz dve verzie.
Pri ručnej inštalácii nahraj iba ha-edupage-karty.js do www a pridaj /local/ha-edupage-karty.js?v=0.3.1 ako modul. Pri prechode na HACS odstráň aj tento ručný zdroj.

## Rozvrh
Nahraď príklady svojimi ID. Zopakuj blok dieťaťa pre každé dieťa. Ak entity vynecháš pri ZŠ, rozvrh sa dá vybrať na zariadení. Pole homework zadaj explicitne aj pri prechode zo starej verzie.
```yaml
type: custom:edupage-rozvrh
allow_add: true
children:
  - name: Žiak
    photo: /local/ziak.jpg
    entity: calendar.ziak_zs
    homework: calendar.ziak_ulohy
    canteen: calendar.ziak_canteen
    zus: calendar.ziak_zus
    zus_homework: calendar.ziak_zus_ulohy
    clubs: calendar.ziak_kruzky
```
Voliteľné sú photo, zus, zus_homework a clubs. Pre clubs vytvor pre každé dieťa osobitný Miestny kalendár. Na rodičovskej karte povoľ allow_add pre jednorazové udalosti. Pred prepnutím dňa zavri formulár. Opakovanie, zmeny a mazanie rieš cez Kalendár v HA. Na detskom dashboarde vynechaj allow_add. Viditeľnosť tlačidla nenahrádza oprávnenia HA.
Denný a týždenný pohľad zlučujú zdroje podľa času. Značky zadania sa párujú podľa školy, predmetu a dátumu. Časy zariadenia nastav podľa HA.

## Úlohy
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
