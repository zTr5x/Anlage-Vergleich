"""Baut offers.json (Seed für die Artifact-Datenbank) aus den geparsten Quelldaten.

Quellen: tagesgeldvergleich.net (Vergleichsliste + Produkttests, Stand 18.12.2026),
biallo.de (Artikel Dez. 2026), neuebanken.de (N26). Redaktionelle Felder (Typ, Bedingungen,
Hinweise) sind unten von Hand gepflegt.
Aufruf: python3 build_data.py tvn_offers.json prod_struct.json > offers.json
"""
import json, re, sys

STAND = "2026-12-18"
TVN = "https://www.tagesgeldvergleich.net/tagesgeldvergleich/"
RATING = {"Deutschland": "AAA", "Niederlande": "AAA", "Schweden": "AAA", "Norwegen": "AAA",
          "Luxemburg": "AAA", "Liechtenstein": "AAA", "Österreich": "AA", "Belgien": "AA",
          "Finnland": "AA", "Tschechien": "AA", "Irland": "AA", "Frankreich": "A", "Spanien": "A",
          "Estland": "A", "Lettland": "A", "Litauen": "A", "Malta": "A", "Italien": "BBB"}

tvn = {x["name"]: x for x in json.load(open(sys.argv[1], encoding="utf-8"))}
prod = json.load(open(sys.argv[2], encoding="utf-8"))


def num(s):
    s = (s or "").replace("Euro", "").replace("€", "").replace("%", "").strip()
    if not s or s.startswith("unbegrenzt") or s == "-":
        return None
    m = re.search(r"[\d.]+(,\d+)?", s)
    return float(m.group(0).replace(".", "").replace(",", ".")) if m else None


def parse_tiers(x):
    promo, base = [], []
    for label, rate in x.get("tiers", []):
        r = num(rate)
        bound = None if label.startswith("unbegrenzt") else num(label.split("(")[0].replace("bis", ""))
        m = re.search(r"für (\d+) Monate", label)
        d = re.search(r"bis zum (\d\d)\.(\d\d)\.(\d{4})", label)
        if m or d:
            promo.append({"bound": bound, "zins": r, "monate": int(m.group(1)) if m else None,
                          "bis": f"{d.group(3)}-{d.group(2)}-{d.group(1)}" if d else None})
        else:
            base.append([bound, r])
    key = lambda b: float("inf") if b is None else b
    promo.sort(key=lambda p: key(p["bound"]))
    base.sort(key=lambda b: key(b[0]))
    aktion = None
    if promo:
        p = promo[0]
        aktion = {"zins": p["zins"], "max": p["bound"], "monate": p["monate"], "bis": p["bis"], "fuer": "Neukunden"}
        if len(promo) > 1 and promo[1]["zins"] is not None:
            aktion["rest"] = promo[1]["zins"]
    # doppelte Grenzen entfernen
    seen, stufen = set(), []
    for b, r in base:
        if b in seen:
            continue
        seen.add(b)
        stufen.append([b, r])
    return aktion, stufen


def gut(s):
    s = (s or "").lower()
    for k in ("monatlich", "vierteljährlich", "jährlich", "täglich", "wöchentlich"):
        if s.startswith(k) or k in s[:20]:
            return k
    return s[:30] or None


def sicherung_text(x):
    g = x.get("Sicherungssystem (gesetzlich)") or ""
    e = x.get("Sicherungssystem (erweitert)")
    amt = x.get("Einlagensicherung (gesetzlich)") or "100.000 Euro"
    amt = amt.replace(" zu 100 Prozent", "")
    t = f"{amt} gesetzlich" + (f" ({g})" if g else "")
    if e:
        t += f" + freiwillig: {e}"
    return t, bool(e)


def fuer_text(slug):
    v = prod.get(slug or "", {})
    f = [t for t in v.get("fuer", []) if t and len(t) > 15]
    return f[0][:260] if f else None


# ---------- Redaktionelle Metadaten für Angebote aus der tagesgeldvergleich.net-Liste ----------
# id | Name in der Liste | Bank | Produkt | Typ | Website | Tags | Bedingungen/Hinweis | Overrides
D, F, N, P = "Direktbank", "Filial-/Hausbank", "Neobank/Broker", "Zinsplattform"
META = [
 ("chase", "Chase Tagesgeld", "Chase", "Tagesgeld", D, None, [], "Digitalbank von JPMorgan Chase in Deutschland. Basiszins 2,25 % gilt danach weiter.", {}),
 ("openbank", "Openbank Tagesgeld", "Openbank by Santander", "Tagesgeld", D, "https://www.openbank.de", [], "Seit Herbst 2026 läuft das Santander-Privatkundengeschäft unter Openbank by Santander.", {}),
 ("consorsbank", "Consorsbank Tagesgeld", "Consorsbank", "Tagesgeld", D, "https://www.consorsbank.de", [], "Zweigniederlassung der BNP Paribas (französische gesetzliche Sicherung).", {}),
 ("comdirect", "comdirect Tagesgeld PLUS", "comdirect", "Tagesgeld PLUS", D, "https://www.comdirect.de", [], "Aktionszins nicht für Minderjährigen-Konten.", {}),
 ("hamburg-direct", "Hamburg Direct Bank Tagesgeld", "Hamburg Direct Bank", "Tagesgeld", D, None, [], "", {}),
 ("tf-bank", "TF Bank AB Tagesgeld", "TF Bank", "Tagesgeld", D, "https://www.tfbank.de", ["steuer"], "Schwedische Bank: kein Freistellungsauftrag, Zinsen über Anlage KAP selbst versteuern.", {}),
 ("distingo", "Distingo Bank Tagesgeld", "Distingo Bank", "Tagesgeld", D, None, [], "Französische Bank.", {}),
 ("bigbank", "Bigbank Tagesgeld", "Bigbank", "Tagesgeld", D, "https://www.bigbank.de", [], "Estnische Bank, Zinsgutschrift nur einmal jährlich.", {}),
 ("renault", "Renault Bank direkt Tagesgeld", "Renault Bank direkt", "Tagesgeld", D, "https://www.renault-bank-direkt.de", [], "Neukunde = in den letzten 24 Monaten kein Kunde. Über 250.000 € nur 1,00 %.", {}),
 ("hvb", "HVB Tagesgeld", "HypoVereinsbank (HVB)", "Tagesgeld", F, "https://www.hypovereinsbank.de", [], "", {}),
 ("grenke", "grenke Bank Tagesgeld", "grenke Bank", "Tagesgeld", D, None, [], "", {}),
 ("ford-money", "Ford Money Tagesgeld", "Ford Money", "Tagesgeld", D, "https://www.fordmoney.de", [], "Autobank. Danach solider Basiszins von 2,25 %.", {}),
 ("targobank", "TARGOBANK Tagesgeld", "TARGOBANK", "Tagesgeld", F, "https://www.targobank.de", [], "Danach nur 0,60 %.", {}),
 ("advanzia", "Advanzia Bank Tagesgeld", "Advanzia Bank", "Tagesgeld", D, None, [], "Mindestanlage 5.000 €. Luxemburgische Bank.", {}),
 ("ing", "ING Extra-Konto", "ING", "Extra-Konto (Tagesgeld)", D, "https://www.ing.de", [], "Gilt für das erste Extra-Konto. Mit neuem ING-Girokonto gibt es 3,75 % (eigener Eintrag).", {}),
 ("vw-bank", "Volkswagen Bank Tagesgeld", "Volkswagen Bank", "Tagesgeld", D, "https://www.vwfs.de", [], "Neukunde = 12 Monate kein Tagesgeld bei VW Bank oder Audi Bank.", {}),
 ("dhb", "DHB Bank NetSp@rkonto", "DHB Bank", "NetSp@rkonto", D, None, [], "Niederländische Bank. Danach 2,05 %.", {}),
 ("akbank", "Akbank AG AK-Online Tagesgeld", "Akbank AG", "AK-Online Tagesgeld", D, None, [], "Bei vierteljährlicher statt jährlicher Gutschrift 3,38 %.", {}),
 ("bbbank", "BBBank Tagesgeld", "BBBank", "Tagesgeld", F, "https://www.bbbank.de", [], "Genossenschaftsbank (Institutssicherung BVR).", {}),
 ("suresse", "Suresse Direkt Bank Tagesgeld", "Suresse Direkt Bank", "Tagesgeld", D, None, [], "12 Monate Zinsgarantie für das erste Konto, danach 2,45 %. Spanische Einlagensicherung.", {}),
 ("bank-of-scotland", "Bank of Scotland Tagesgeld", "Bank of Scotland", "Tagesgeld", D, "https://www.bankofscotland.de", [], "Zinsgarantie 12 Monate, Zinsgutschrift jährlich.", {}),
 ("commerzbank", "Commerzbank Tagesgeld", "Commerzbank", "Tagesgeld", F, "https://www.commerzbank.de", ["neugeld"], "Aktionszins nur für neues Geld (auch für Bestandskunden). Mit neuem Girokonto 3,75 % (eigener Eintrag).", {"fuer": "Neugeld (auch Bestandskunden)"}),
 ("bunq", "bunq Savings", "bunq", "Savings (Tagesgeld)", N, "https://www.bunq.com/de", ["abo"], "Zins hängt von Abo und persönlichem Schwellenwert ab; Bestandskunden laut Anbieter teils nur 1,51–1,61 %. Wöchentliche Zinszahlung.", {"aktion": {"zins": 3.11, "max": 100000, "monate": None, "bis": None, "fuer": "Neukunden"}, "stufen": [[10000, 1.61], [100000, 1.51]]}),
 ("nexent", "Nexent Bank Tagesgeld", "Nexent Bank", "Tagesgeld", D, None, [], "Niederländische Bank.", {}),
 ("easybank", "easybank Tagesgeld", "easybank", "Tagesgeld", D, None, [], "Österreichische Bank (BAWAG-Gruppe).", {}),
 ("ferratum", "Ferratum Tagesgeld", "Ferratum Bank", "Tagesgeld", D, None, [], "Höchster dauerhafter Zins ohne Aktion. Maltesische Bank.", {"stufen": [[300000, 3.0]], "max": 300000}),
 ("1822direkt", "1822direkt Tagesgeld", "1822direkt", "Tagesgeld", D, "https://www.1822direkt.de", [], "Tochter der Frankfurter Sparkasse (Sparkassen-Haftungsverbund). Nicht für Kunden der Frankfurter Sparkasse.", {}),
 ("umweltbank", "UmweltBank Tagesgeld", "UmweltBank", "Tagesgeld", D, "https://www.umweltbank.de", [], "Nachhaltige Bank.", {}),
 ("bluor", "BluOr Bank Tagesgeld", "BluOr Bank", "Tagesgeld", P, None, ["plattform"], "Einzahlung und Auszahlung nur komplett möglich. Lettische Bank.", {}),
 ("northmill", "Northmill Bank Tagesgeld", "Northmill Bank", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("fimbank", "FIMBank Tagesgeld", "FIMBank", "Tagesgeld", P, None, ["plattform"], "Ein- und Auszahlungen nur einmal pro Woche.", {}),
 ("qliro", "Qliro Tagesgeld", "Qliro", "Tagesgeld", P, None, ["plattform"], "Über Raisin (WeltSparen).", {}),
 ("instabank", "Instabank Tagesgeld", "Instabank", "Tagesgeld", P, None, ["plattform"], "Auszahlung innerhalb von zwei Bankarbeitstagen.", {}),
 ("banca-progetto", "Banca Progetto Tagesgeld Tagesgeld", "Banca Progetto", "Tagesgeld", P, None, ["plattform"], "Einmalige Einzahlung, Auszahlung nur komplett. Über WeltSparen.", {}),
 ("suedtiroler-sparkasse", "Südtiroler Sparkasse Tagesgeld", "Südtiroler Sparkasse", "Tagesgeld", F, None, [], "Italienische Sparkasse, gleicher Zins für Neu- und Bestandskunden.", {"aktion": None}),
 ("carrefour", "Carrefour Banque Tagesgeld", "Carrefour Banque", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("anyfin", "Anyfin AB Tagesgeld", "Anyfin", "Tagesgeld", P, None, ["plattform"], "Über Raisin.", {}),
 ("lea-bank", "Lea Bank Tagesgeld", "Lea Bank", "Tagesgeld", P, None, ["plattform"], "Mindestanlage 5.000 €.", {}),
 ("collector", "Collector Bank Tagesgeld", "Collector Bank", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("nibc", "NIBC Tagesgeld", "NIBC", "Tagesgeld", D, "https://www.nibc.de", ["neugeld"], "Aktionszins auch für Bestandskunden mit neuem Geld. Der 50-€-Bonus endete am 17.12.2026.", {"fuer": "Neukunden und Neugeld"}),
 ("avida", "Avida Finans Tagesgeld", "Avida Finans", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("gefa", "GEFA Bank TagesGeld-Konto", "GEFA Bank", "TagesGeld-Konto", D, None, [], "Mindestanlage 10.000 €.", {}),
 ("resurs", "Resurs Bank Tagesgeld", "Resurs Bank", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("nordax", "Nordax Bank Tagesgeld", "Nordax Bank", "Tagesgeld", P, None, ["plattform"], "Mindestanlage 2.000 €.", {}),
 ("vr-niederbayern", "VR Bank Niederbayern-Oberpfalz TagesGeld", "VR Bank Niederbayern-Oberpfalz", "TagesGeld", F, None, [], "Volksbank. Neukunden 2,50 % für 12 Monate, Bestandskunden gestaffelt 0,05–1,00 % je nach Guthaben.", {"stufenart": "gesamt"}),
 ("alisa", "Alisa Bank Tagesgeld", "Alisa Bank", "Tagesgeld", P, None, ["plattform"], "Finnische Bank.", {}),
 ("willbe", "wiLLBe Tagesgeld", "wiLLBe (Liechtensteinische Landesbank)", "Tagesgeld", N, None, [], "App-Konto der Liechtensteinischen Landesbank. Einlagensicherung bis 100.000 CHF.", {}),
 ("morrow", "Morrow Bank Tagesgeld", "Morrow Bank", "Tagesgeld", P, None, ["plattform"], "Mindestanlage 5.000 €.", {}),
 ("jt-direktbank", "J&T Direktbank Tagesgeld", "J&T Direktbank", "Tagesgeld", D, None, [], "Tschechische Bank.", {}),
 ("klarna", "Klarna Tagesgeld", "Klarna", "Flexkonto (Tagesgeld)", N, "https://www.klarna.com/de/", [], "Konto in der Klarna-App. Die 3-%-Aktion galt nur bis 30.09.2026.", {}),
 ("cosmosdirekt", "CosmosDirekt Tagesgeld Plus", "CosmosDirekt", "Tagesgeld Plus", D, "https://www.cosmosdirekt.de", [], "Versicherungsprodukt: Absicherung über die Sicherungseinrichtung der Lebensversicherer statt Einlagensicherung. Zins wird je Quartal festgelegt.", {"aktion": None, "sicherung": "Sicherungseinrichtung der deutschen Lebensversicherer (Protektor), keine Einlagensicherung"}),
 ("akf", "akf bank Tagesgeld", "akf bank", "Tagesgeld", D, None, [], "Mindestanlage 2.500 €.", {}),
 ("vb-thueringen-mitte", "Volksbank Thüringen Mitte eG Tagesgeld", "Volksbank Thüringen Mitte", "Tagesgeld", F, None, [], "2,00 % nur bis 15.000 €, darüber 0,20 %.", {}),
 ("merkur", "MERKUR PRIVATBANK Tagesgeld", "Merkur Privatbank", "Tagesgeld", F, None, [], "Mindestanlage 10.000 €.", {}),
 ("izola", "Izola Bank Tagesgeld", "Izola Bank", "Tagesgeld", P, None, ["plattform"], "Ein- und Auszahlungen einmal pro Woche.", {}),
 ("euroextra", "EuroExtra Tagesgeld", "EuroExtra", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("growney", "growney Tagesgeld", "growney", "Tagesgeld", N, "https://growney.de", [], "Robo-Advisor mit Tagesgeld; Vermögensverwaltung optional.", {}),
 ("ethikbank", "EthikBank Zinskonto", "EthikBank", "Zinskonto", D, "https://www.ethikbank.de", [], "Nachhaltige Genossenschaftsbank.", {}),
 ("ikb", "IKB Deutsche Industriebank Tagesgeld", "IKB Deutsche Industriebank", "Tagesgeld", D, None, [], "", {}),
 ("bankb", "BankB Tagesgeld", "BankB", "Tagesgeld", P, None, ["plattform"], "Über Raisin.", {}),
 ("nordiska", "Nordiska Tagesgeld", "Nordiska", "Tagesgeld", P, None, ["plattform"], "", {}),
 ("vvr-bank", "Vereinigte Volksbank Raiffeisenbank eG Tagesgeld", "Vereinigte Volksbank Raiffeisenbank", "Tagesgeld", F, None, [], "Ein Konto pro Person, Wohnsitz in Deutschland.", {}),
 ("kd-bank", "KD-Bank VR-Flex-Konto", "KD-Bank", "VR-Flex-Konto", F, None, [], "Kirchenbank (Genossenschaft).", {}),
 ("quirion", "quirion Zinskonto", "quirion", "Zinskonto", N, "https://www.quirion.de", [], "Robo-Advisor der Quirin Privatbank.", {}),
 ("dkm", "Darlehenskasse Münster Tagesgeld", "Darlehenskasse Münster (DKM)", "Tagesgeld", F, None, [], "Kirchenbank. Unter 15.000 € nur 0,75 %.", {"stufenart": "gesamt"}),
 ("ksk-koeln", "Kreissparkasse Köln S-Tagesgeld", "Kreissparkasse Köln", "S-Tagesgeld", F, "https://www.ksk-koeln.de", [], "Sparkasse (Haftungsverbund der Sparkassen-Finanzgruppe).", {}),
 ("norisbank", "Norisbank Tagesgeld", "norisbank", "Tagesgeld", D, "https://www.norisbank.de", [], "Tochter der Deutschen Bank.", {}),
 ("bib", "Bank im Bistum Essen Tagesgeld", "Bank im Bistum Essen", "Tagesgeld", F, None, [], "Kirchenbank (Genossenschaft).", {}),
 ("apobank", "apoBank apoZinsPlus", "apoBank", "apoZinsPlus", F, "https://www.apobank.de", [], "Bank für Heilberufe.", {}),
 ("pbb-direkt", "pbb direkt Tagesgeld", "pbb direkt", "Tagesgeld", D, None, [], "Über 100.000 € keine Zinsen.", {}),
 ("berliner-sparkasse", "Berliner Sparkasse Tagesgeld Direkt", "Berliner Sparkasse", "Tagesgeld Direkt", F, "https://www.berliner-sparkasse.de", [], "Sparkasse (Haftungsverbund der Sparkassen-Finanzgruppe).", {}),
 ("deutsche-bank", "Deutsche Bank Flexgeld", "Deutsche Bank", "Flexgeld", F, "https://www.deutsche-bank.de", [], "Die 2,50-%-Neugeld-Aktion galt nur für Einzahlungen vom 17.08. bis 23.09.2026.", {}),
 ("psd-rns", "PSD Bank RheinNeckarSaar Tagesgeld", "PSD Bank RheinNeckarSaar", "Tagesgeld", F, None, [], "Genossenschaftsbank.", {}),
 ("vb-mittweida", "Volksbank Mittweida Tagesgeld", "Volksbank Mittweida", "Tagesgeld", F, None, [], "Mindestanlage 1.000 €.", {}),
 ("scalable", "Scalable Capital Tagesgeld", "Scalable Capital", "Tagesgeld (Depot-Konto)", N, "https://de.scalable.capital", ["depot"], "Aktionszins gilt vom 01.01. bis 01.03.2027 für Konten, die ab 15.12.2026 eröffnet werden; bis 31.12.2026 gilt 2,60 %. Kein kostenpflichtiges Abo nötig (Prime+ optional, 4,99 €/Monat).", {"aktion": {"zins": 6.0, "max": 10000, "monate": 2, "bis": None, "fuer": "Neukunden", "start": "2027-01-01"}, "stufen": [[None, 2.85]]}),
 ("trade-republic", "Trade Republic Tagesgeld", "Trade Republic", "Zinsen aufs Guthaben", N, "https://traderepublic.com", ["depot", "aktivitaet"], "Zinsen müssen in der App aktiviert werden. Guthaben kann bei Partnerbanken oder in Geldmarktfonds liegen.", {"aktion": {"zins": 5.0, "max": 20000, "monate": None, "bis": "2027-02-01", "fuer": "Neukunden"}, "stufen": [[None, 2.5]], "max": None}),
 ("xtb", "XTB Depot", "XTB", "Zinsen auf Depot-Guthaben", N, "https://www.xtb.com/de", ["depot", "aktivitaet"], "Zins nur, wenn pro Kalendermonat mindestens eine Aktien- oder ETF-Order ausgeführt wird. Bestandskunden erhalten einen anderen Zinssatz.", {}),
 ("bbva", "BBVA Girokonto", "BBVA", "Girokonto mit Guthabenzins", N, "https://www.bbva.de", ["girokonto"], "Zins aufs Girokonto. Danach 2,50 %, mit Gehalts- oder Renteneingang bzw. 1.500 € Kartenumsatz pro Monat 3,00 %. Spanische Einlagensicherung.", {}),
 ("revolut", "Revolut Tagesgeld", "Revolut", "Tagesgeld (Sparkonto)", N, "https://www.revolut.com/de-DE/", ["aktivitaet", "abo"], "Erste 30 Tage bedingungslos, danach mindestens drei Kartenzahlungen à 5 € pro Monat. Danach-Zins gilt für das Standard-Abo (andere Abos abweichend). Litauische Einlagensicherung, tägliche Zinsgutschrift.", {}),
 ("joe-broker", "Joe Broker Depot + Tagesgeld", "Joe Broker", "Depot + Tagesgeld", N, None, ["depot"], "Nach der Aktion keine Zinsen mehr.", {}),
 ("credit-agricole", "Credit Agricole Girokonto + Tagesgeld", "Crédit Agricole", "Tagesgeld Flex (mit Girokonto)", D, None, ["girokonto"], "Aktionszins nur bis 25.000 €. Danach 2,70 % (laut biallo.de, 15.12.2026). Girokonto inklusive.", {"stufen": [[25000, 2.7]]}),
 ("ing-giro", "ING Extra-Konto + Girokonto", "ING", "Extra-Konto + neues Girokonto", D, "https://www.ing.de", ["girokonto"], "Nur zusammen mit einem neuen ING-Girokonto.", {}),
 ("commerzbank-giro", "Commerzbank Girokonto + Tagesgeld", "Commerzbank", "Tagesgeld + neues Girokonto", F, "https://www.commerzbank.de", ["girokonto", "neugeld"], "Girokonto-Eröffnung nötig, Aktionszins nur für neues Geld.", {}),
 ("1822direkt-giro", "1822direkt Girokonto + Tagesgeld", "1822direkt", "Tagesgeld + neues Girokonto", D, "https://www.1822direkt.de", ["girokonto"], "Nur zusammen mit einem neuen Girokonto.", {}),
 ("tomorrow", "Tomorrow Tagesgeld", "Tomorrow", "Tagesgeld (zum Girokonto)", N, "https://www.tomorrow.one", ["girokonto", "abo"], "Aktion 90 Tage. Danach 1,00 % (Konto Now), 1,50 % (Konto Change) oder 2,00 % (Konto Plus). Über 50.000 € 1,00 %.", {"stufen": [[None, 1.0]]}),
 ("norisbank-giro", "Norisbank Girokonto + Tagesgeld", "norisbank", "Tagesgeld + neues Girokonto", D, "https://www.norisbank.de", ["girokonto", "aktivitaet", "neugeld"], "Für Neukunden mit Girokonto, nur Geld, das bisher nicht bei der Deutsche-Bank-Gruppe lag. Girokonto kostenlos ab 500 € Geldeingang pro Monat.", {"aktion": {"zins": 2.5, "max": 250000, "monate": None, "bis": None, "fuer": "Neukunden mit Girokonto"}, "stufen": [[None, 0.75]]}),
 ("smartbroker", "SMARTBROKER+ Tagesgeld u. Depot", "Smartbroker+", "Tagesgeld + Depot", N, "https://www.smartbrokerplus.de", ["depot"], "", {}),
 ("traders-place", "Traders Place Tagesgeld", "Traders Place", "Tagesgeld + Depot", N, None, ["depot"], "Mindestanlage 5.000 €.", {}),
 ("captrader", "CapTrader Depot", "CapTrader", "Depot-Guthaben", N, None, ["depot"], "Broker (Interactive Brokers, Irland).", {}),
 ("bw-bank", "BW Bank Tagesgeld", "BW-Bank", "Tagesgeld", F, None, ["girokonto"], "Nur mit BW-Bank-Girokonto.", {}),
 ("c24", "C24 Tagesgeld", "C24 Bank", "Tagesgeld (zum Girokonto)", N, "https://www.c24.de", ["girokonto"], "Kostenloses Girokonto (Smart) inklusive.", {}),
]

# ---------- Angebote außerhalb der Vergleichsliste (eigene Produkttest-Seiten bzw. andere Quellen) ----------
def extra(id, bank, produkt, typ, web, land, aktion, stufen, gut_, minv, maxv, steuer, erweitert, sich, tags, bed, slug=None, quelle=None, qname="tagesgeldvergleich.net", stufenart="teil"):
    return {"id": id, "bank": bank, "produkt": produkt, "typ": typ, "aktion": aktion, "stufen": stufen,
            "stufenart": stufenart, "min": minv, "max": maxv, "gutschrift": gut_, "land": land,
            "rating": RATING.get(land), "sicherung": sich, "erweitert": erweitert, "steuer": steuer,
            "tags": tags, "bedingungen": bed, "neukunde": fuer_text(slug), "web": web,
            "quelle": quelle or (TVN + slug + ".html"), "quelle_name": qname, "src": {"tvn_slug": slug},
            "stand": STAND, "aktiv": True}

EDB = "100.000 Euro gesetzlich (Entschädigungseinrichtung deutscher Banken)"
EXTRA = [
 extra("bank11", "Bank11", "Tagesgeldkonto", D, "https://www.bank11.de", "Deutschland",
       {"zins": 4.11, "max": 250000, "monate": 4, "bis": None, "fuer": "Neukunden"}, [[250000, 1.5], [None, 0.05]],
       "jährlich", 1, None, True, True, EDB + " + freiwillig: Einlagensicherungsfonds des Bundesverbandes deutscher Banken",
       [], "Neukunde = noch nie ein Geldanlagekonto bei Bank11. Über 250.000 € nur 0,05 %. Zinsgutschrift nur jährlich.", "bank11-tagesgeld"),
 extra("ayvens", "Ayvens Bank", "Tagesgeld (Online-Sparkonto)", D, None, "Niederlande",
       {"zins": 4.0, "max": 500000, "monate": 3, "bis": None, "fuer": "Neukunden"}, [[500000, 2.3]],
       "monatlich", 0, 500000, False, False, "100.000 Euro gesetzlich (niederländische Einlagensicherung)",
       ["steuer"], "Neukunde = 12 Monate kein Kunde. Keine automatische Abgeltungsteuer, Zinsen selbst versteuern. Danach 2,30 %.", "ayvens-bank-tagesgeld"),
 extra("opel-direktbank", "Opel Direktbank", "Tagesgeld", D, None, "Frankreich",
       {"zins": 3.95, "max": 1000000, "monate": 3, "bis": None, "fuer": "Neukunden"}, [[1000000, 1.35]],
       "monatlich", 0, 1000000, None, False, "100.000 Euro gesetzlich (französische Einlagensicherung FGDR)",
       [], "Danach nur 1,35 %.", "opel-bank-tagesgeld"),
 extra("stellantis-direktbank", "Stellantis Direktbank", "Tagesgeld", D, None, "Frankreich",
       {"zins": 2.35, "max": 100000, "monate": 4, "bis": None, "fuer": "Neukunden"}, [[None, 1.35]],
       "monatlich", 0, 1000000, None, False, "100.000 Euro gesetzlich (französische Einlagensicherung)",
       [], "Ehemals PSA Direktbank. Neukunde = 12 Monate kein Kunde.", "psa-direktbank-tagesgeld"),
 extra("ikano", "Ikano Bank", "Fleks Horten Tagesgeld", D, None, "Schweden",
       {"zins": 3.91, "max": 100000, "monate": 3, "bis": None, "fuer": "Neukunden"}, [[100000, 1.51]],
       "jährlich", 1, 100000, None, False, "100.000 Euro gesetzlich (schwedische Einlagensicherung, Riksgälden)",
       [], "Danach 1,51 %. Zinsgutschrift nur jährlich.", "ikano-bank-fleks-horten-tagesgeld"),
 extra("hanseatic", "Hanseatic Bank", "Tagesgeld", D, "https://www.hanseaticbank.de", "Deutschland",
       None, [[500000, 1.31]], "monatlich", 0, 500000, True, False, EDB, [], "", "hanseatic-bank-tagesgeld"),
 extra("bmw-bank", "BMW Bank", "Tagesgeld", D, "https://www.bmwbank.de", "Deutschland",
       None, [[50000, 1.65], [None, 3.0]], "jährlich", 0, 7500000, True, True, EDB + " + freiwillig: Einlagensicherungsfonds",
       [], "Staffel laut tagesgeldvergleich.net: 1,65 % bis 50.000 €, für den Betrag darüber 3,00 %.", "bmw-bank-tagesgeld"),
 extra("fcm-bank", "FCM Bank", "Tagesgeld", P, None, "Malta",
       None, [[100000, 2.43]], "vierteljährlich", 1, 100000, False, False, "100.000 Euro gesetzlich (Einlagensicherung Maltas)",
       ["steuer"], "Keine Quellensteuer, Zinsen selbst versteuern.", "fcm-bank-tagesgeld"),
 extra("key-project", "Banca Key Project", "Tagesgeld", P, None, "Italien",
       None, [[100000, 2.75]], "bei Kontoauflösung", 10000, 100000, None, False, "100.000 Euro gesetzlich (italienische Einlagensicherung)",
       ["plattform"], "Einmalige Einzahlung, Auszahlung nur komplett. Mindestanlage 10.000 €.", "key-project-tagesgeld"),
 extra("procredit", "ProCredit Bank", "Tagesgeld", D, None, "Deutschland",
       None, [[250000, 1.15], [None, 0.9]], "jährlich", 0, None, True, True, EDB + " + freiwillig: Einlagensicherungsfonds",
       [], "", "procredit-tagesgeld"),
 extra("raisin-startzins", "Raisin (WeltSparen)", "Startzins-Tagesgeld", P, "https://www.weltsparen.de", "Deutschland",
       {"zins": 3.0, "max": 50000, "monate": 3, "bis": None, "fuer": "Neukunden"}, [],
       "monatlich", 1, 50000, True, False, EDB,
       ["plattform"], "Nach drei Monaten automatischer Wechsel in ein vorab gewähltes Raisin-Produkt oder Auszahlung; Anschlusszins daher offen.", "raisin-startzins-tagesgeld"),
 extra("postbank", "Postbank", "Tagesgeld", F, "https://www.postbank.de", "Deutschland",
       {"zins": 3.75, "max": 250000, "min": 2500, "monate": 6, "bis": None, "start": "2027-01-01", "frist": "2026-12-21", "fuer": "Neugeld (Einzahlung bis 21.12.2026)"},
       [[None, 0.75]], "vierteljährlich", 0, None, True, True, EDB + " + freiwillig: Einlagensicherungsfonds",
       ["neugeld"], "Aktion: 3,75 % vom 01.01. bis 30.06.2027 für 2.500–250.000 € neues Geld, das bis 21.12.2026 eingeht. Neue Konten für die Aktion laut Berichten nur bis 14.12.2026.", "postbank-tagesgeld"),
 extra("dkb", "DKB", "Tagesgeld (zum Girokonto)", D, "https://www.dkb.de", "Deutschland",
       None, [[None, 1.0]], "vierteljährlich", 0, None, True, True, EDB + " + freiwillig: Einlagensicherungsfonds",
       ["girokonto", "aktivitaet"], "DKB-Girokonto ist Voraussetzung, kostenlos nur mit Geldeingang. Die 4-%-Aktion bis 28.02.2027 galt nur für Geld, das vom 06. bis 20.10.2026 eingezahlt wurde.", "tagesgeldkonto-dkb"),
 extra("deblock", "Deblock", "Girokonto mit Zinsen", N, None, "Frankreich",
       None, [[None, 2.0]], "täglich", 0, None, None, False, "100.000 Euro gesetzlich (französische Einlagensicherung FGDR)",
       ["girokonto", "abo"], "2,00 % im kostenlosen Modell; 4,00 % nur in den Abos Premium/Native (10–14,99 € pro Monat). Krypto-Neobank.", "deblock-tagesgeld"),
 extra("denizbank", "DenizBank", "Tagesgeld", D, None, "Österreich",
       {"zins": 2.3, "max": None, "monate": 6, "bis": None, "fuer": "Neukunden", "folge": {"zins": 2.0, "monate": 6}}, [[None, 1.5]],
       "jährlich", 100, None, None, False, "100.000 Euro gesetzlich (österreichische Einlagensicherung)",
       [], "Monat 1–6: 2,30 %, Monat 7–12: 2,00 %, danach 1,50 %. Mindestanlage 100 €.", "denizbank-tagesgeld"),
 extra("n26", "N26", "Tagesgeld (Spaces)", N, "https://n26.com/de-de", "Deutschland",
       None, [[None, 0.25]], "monatlich", 0, None, True, False, EDB,
       ["abo"], "0,25 % im kostenlosen Konto (Standard/Smart); 0,55 % mit N26 Go, 1,50 % mit N26 Metal (kostenpflichtig). Quelle: neuebanken.de, Dezember 2026.", None,
       quelle="https://www.neuebanken.de/n26-tagesgeld/", qname="neuebanken.de"),
]

out = []
for (id_, name, bank, produkt, typ, web, tags, bed, ov) in META:
    x = tvn[name]
    aktion, stufen = parse_tiers(x)
    sich, erw = sicherung_text(x)
    st = x.get("Automatische Abführung der Abgeltungssteuer")
    rec = {"id": id_, "bank": bank, "produkt": produkt, "typ": typ, "aktion": aktion, "stufen": stufen,
           "stufenart": "teil", "min": num(x.get("minimal")) or 0, "max": num(x.get("maximal")),
           "gutschrift": gut(x.get("v_Zinsgutschrift")), "land": x.get("Land"), "rating": x.get("S&P-Rating") or RATING.get(x.get("Land")),
           "sicherung": sich, "erweitert": erw, "steuer": None if st is None else st == "ja",
           "tags": list(tags), "bedingungen": bed, "neukunde": fuer_text(x.get("slug")), "web": web,
           "quelle": TVN + x["slug"] + ".html" if x.get("slug") else "https://www.tagesgeldvergleich.net/tagesgeldvergleich/",
           "quelle_name": "tagesgeldvergleich.net", "src": {"tvn_name": name, "tvn_slug": x.get("slug")},
           "stand": STAND, "aktiv": True}
    if x.get("Angebot eines Zinsmarktplatzes", "nein").startswith("ja") and "plattform" not in rec["tags"]:
        rec["tags"].append("plattform")
    if rec["steuer"] is False and "steuer" not in rec["tags"]:
        rec["tags"].append("steuer")
    for k, v in ov.items():
        if k == "fuer":
            if rec["aktion"]:
                rec["aktion"]["fuer"] = v
        else:
            rec[k] = v
    # manuell: Zahlen von Hand korrigiert -> die tägliche Aktualisierung übernimmt Änderungen der Quelle nicht blind
    rec["src"]["manuell"] = any(k != "fuer" for k in ov)
    out.append(rec)
for o in EXTRA:
    o["src"]["manuell"] = True  # nicht in der Vergleichsliste: Änderungen der Produktseite werden geprüft
out += EXTRA
ids = [o["id"] for o in out]
assert len(ids) == len(set(ids)), "doppelte ids"
for o in out:
    o["tags"] = sorted(set(o["tags"]))
    o["min"] = o["min"] or 0
json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
print(f"\n{len(out)} Angebote", file=sys.stderr)
