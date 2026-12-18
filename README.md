<img src="https://raw.githubusercontent.com/Kenn1b/kenn1b/main/assets/logo.svg" width="72" align="right" alt="Kenn1b">

# Elkollen för Home Assistant

Ett Lovelace-kort som gör elförbrukningen lätt att förstå, även för den som inte bryr sig om kWh. Det svarar på några enkla frågor: hur mycket el gick det åt i dag, var det mer eller mindre än vanligt, vart tog elen vägen och vad landar månaden på?

Kortet läser direkt ur Home Assistants egen statistik. Det behövs ingen extra loggning, databas eller fil.

![Elkollen](docs/screenshot.png)

*Bilden visar påhittad exempeldata.*

## Vad kortet visar

- **Imorgon:** morgondagens elpris jämfört med idag, billigaste och dyraste timmen, de billigaste timmarna i rad och vad en körning med varje prisstyrd apparat kostar i det billigaste och dyraste fönstret. Innan morgondagens priser kommit (vid 13-tiden) visas resten av idag.
- **Dygnet:** förbrukning och kostnad, med en bedömning mot ett vanligt dygn (snittet av de 30 dagarna innan) och dygnets snittpris. Bläddra bakåt dag för dag med pilarna.
- **Timme för timme:** förbrukningen per timme med elpriset ovanpå, hur mycket du betalade per kWh jämfört med dygnets snittpris och när de prisstyrda apparaterna gick.
- **Vart tog elen vägen?** Varje separat uppmätt apparat i kronor och kWh, plus "Övrigt i hemmet" för resten.
- **De senaste dagarna:** stapeldiagram i kronor eller kWh. Tryck på en stapel för att se den dagen.
- **Månaden:** hittills, snitt per dag och en prognos för hela månaden, jämfört med förra månaden.
- **Elprisstyrningen:** vad de prisstyrda apparaterna (till exempel tvätt, tork och disk) har sparat eller kostat extra under månaden, jämfört med om de hade gått på dygnets snittpris.
- **Bra att veta:** tips som räknas fram ur din egen data, till exempel vad en server som alltid är på kostar per år, vad ett torkpass kostar och vilka dagar elen var billigast och dyrast.

Alla rutor utom dygnets siffror går att fälla ihop. Ihopfällda visar de rubriken och en sammanfattning, och ^ i hörnet visar resten. Webbläsaren kommer ihåg vilka rutor som är öppna.

Kortet följer HA:s tema, både ljust och mörkt.

## Krav

- En sensor med **dygnets ackumulerade förbrukning** i kWh som nollställs vid midnatt, till exempel *Ackumulerad förbrukning* från [Tibber](https://www.home-assistant.io/integrations/tibber/) Pulse eller en daglig [utility_meter](https://www.home-assistant.io/integrations/utility_meter/).
- Valfritt: en sensor med **dygnets ackumulerade kostnad** i kronor.
- Valfritt: **dagliga utility_meter-sensorer** för de apparater du mäter separat.
- Valfritt: Tibber-integrationens **fakturadata**. Då visar kortet exakt samma siffror som Tibber-appen.
- Valfritt: integrationen [Tibber Prices](https://github.com/jpawlowski/hass.tibber_prices) för **timpriser** idag och imorgon. Den behövs för rutan Imorgon och för elpriset i timvyn de dagar som inte är fakturerade än.

Sensorerna måste ha långtidsstatistik (`state_class`), vilket energisensorer normalt har.

### Med Tibber

Har du Tibber kan kortet använda integrationens fakturadata (`tibber:energy_consumption_<hem-id>` och `tibber:energy_totalcost_<hem-id>`). Du hittar dem under Verktyg → Statistik genom att söka på `tibber:`. Fakturadatan kommer ungefär ett dygn i efterhand. Fram till dess räknar kortet fram en uppskattning från Pulse, kalibrerad mot de senaste två veckornas fakturerade timmar, och visar dagen som *uppskattat*.

Utan fakturadata används mätarens värden direkt.

## Installation

### Via Marketplace (HACS)

1. Öppna Inställningar → Marketplace (HACS på äldre Home Assistant) → ⋮ → **Anpassade repositories**.
2. Lägg till `https://github.com/Kenn1b/ha-elkollen` med kategorin **Dashboard**.
3. Sök upp **Elkollen** och installera. Resursen läggs till automatiskt.
4. Ladda om sidan i webbläsaren.

### Manuellt

1. Lägg `elkollen-card.js` i `/config/www/`.
2. Lägg till resursen under Inställningar → Kontrollpaneler → ⋮ → Resurser: `/local/elkollen-card.js`, typ JavaScript-modul.

### Lägg till kortet

Lägg kortet i en kontrollpanel. Det passar bäst ensamt i en vy av typen **Panel**, gärna som en egen panel i sidomenyn.

## Konfiguration

```yaml
type: custom:elkollen-card
total: sensor.tibber_pulse_ackumulerad_forbrukning
cost: sensor.tibber_pulse_ackumulerad_kostnad
billedKwh: tibber:energy_consumption_DITT_HEM_ID
billedCost: tibber:energy_totalcost_DITT_HEM_ID
devices:
  - entity: sensor.tvattmaskin_dygn
    name: Tvättmaskin
    where: Badrummet
  - entity: sensor.torktumlare_dygn
    name: Torktumlare
    where: Badrummet
    smart: true
  - entity: sensor.server_dygn
    name: Servern
    where: Alltid på
    server: true
  - entity: sensor.diskmaskin_dygn
    name: Diskmaskin
    where: Köket
    smart: true
prices:
  domain: tibber_prices
  service: get_chartdata
```

| Nyckel | Krävs | Beskrivning |
| --- | --- | --- |
| `total` | ja | Sensor med dygnets förbrukning i kWh. |
| `cost` | nej | Sensor med dygnets kostnad i kr. Utan den visas ingen kostnad. |
| `billedKwh` | nej | Statistik-ID för Tibbers fakturerade förbrukning. |
| `billedCost` | nej | Statistik-ID för Tibbers fakturerade kostnad. |
| `days` | nej | Hur många dagar bakåt som hämtas. Standard 60. |
| `devices` | nej | Apparater med egen mätare (se nedan). Utan dem döljs "Vart tog elen vägen?". |
| `prices` | nej | Tjänst som ger timpriser, `domain: tibber_prices` och `service: get_chartdata`. Utan den döljs rutan Imorgon. |
| `blockHours` | nej | Hur många timmar i rad rutan Imorgon letar billigaste fönster för. Standard 3. |

Varje apparat har:

| Nyckel | Beskrivning |
| --- | --- |
| `entity` | Daglig utility_meter-sensor i kWh. |
| `name` | Namnet som visas. Innehåller det "tork" används apparaten i tipset om torktumlaren. |
| `where` | Kort undertext, till exempel rummet. |
| `server` | `true` för en apparat som alltid är på. Den får ett eget tips om årskostnaden. |
| `smart` | `true` för en apparat som körs när elen är billig, till exempel tvätt, tork och disk. Den syns i timvyn, i rutan Imorgon och i rutan Elprisstyrningen. |

## Släkting

[ha-elhistorik](https://github.com/Kenn1b/ha-elhistorik) är ett annat kort för den som vill se längre historik per dygn, månad och veckodag, från en egen CSV-logg.
