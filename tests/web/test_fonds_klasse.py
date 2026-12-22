"""Tests für Gesellschaftsnamen und Fondsklasse in update_fonds.py (Union-Laufzeitfonds, neue Gesellschaften)."""
import importlib.util
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("update_fonds", REPO / "update_fonds.py")
uf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(uf)


def aufteilung(**w):
    return [{"assetType": k, "weighting": v} for k, v in w.items()]


class MarkeTest(unittest.TestCase):
    def test_union_varianten(self):
        for s in ("Union Investment Privatfonds GmbH", "Union Investment Luxembourg S.A.", "Union Asset Management Inc"):
            self.assertEqual(uf.marke(s), "Union Investment", s)

    def test_neue_gesellschaften_kurz(self):
        self.assertEqual(uf.marke("Sauren Finanzdienstleistungen GmbH&Co.KG"), "Sauren")
        self.assertEqual(uf.marke("Eyb&Wallwitz Vermögensmanagement GmbH"), "Eyb & Wallwitz")
        self.assertEqual(uf.marke("M&G Luxembourg S.A."), "M&G")
        self.assertEqual(uf.marke("Lingohr & Partner Asset Management GmbH"), "Lingohr")
        self.assertEqual(uf.marke("Seilern International AG"), "Seilern")
        self.assertEqual(uf.marke("DNCA Finance"), "DNCA")
        self.assertEqual(uf.marke("DJE Investment SA"), "DJE")

    def test_weitere_gesellschaften(self):
        for roh, kurz in {
            "Schroder Investment Management (Europe) S.A.": "Schroders",
            "Schroder Real Estate Kapitalverwaltungsgesellschaft mbH": "Schroders",
            "BNP PARIBAS ASSET MANAGEMENT Europe": "BNP Paribas",
            "BNP Paribas Real Estate Investment Management France": "BNP Paribas",
            "Goldman Sachs Asset Management B.V.": "Goldman Sachs",
            "Eurizon Capital SGR SpA - Luxembourg Branch": "Eurizon",
            "Neuberger Berman Asset Management Ireland Limited": "Neuberger Berman",
            "BLI - Banque de Luxembourg Investments SA": "BLI",
            "Janus Henderson Investors": "Janus Henderson",
            "ODDO BHF Asset Management SAS": "ODDO BHF",
            "Invesco Management S.A.": "Invesco",
            "Raiffeisen Kapitalanlage GmbH": "Raiffeisen",
            "LBBW Asset Management Investment GmbH": "LBBW",
            "Landesbank Baden-Württemberg": "LBBW",
            "Algebris (UK) Limited": "Algebris",
            "Swisscanto Asset Management International S.A.": "Swisscanto",
            "Feri (Luxembourg) S.A.": "FERI",
            "Lombard Odier Funds (Europe) SA": "Lombard Odier",
            "Swiss Life Asset Managers Luxembourg": "Swiss Life",
            "Swiss Life Kapitalverwaltungsgesellschaft mbH": "Swiss Life",
            "BlueBay Funds Management Company S.A.": "BlueBay",
            "KEPLER-FONDS Kapitalanlagegesellschaft m.b.H.": "KEPLER-FONDS",
            "Amundi Austria GmbH": "Amundi",
            "Degroof Petercam Asset Management SA": "Degroof Petercam",
            "Credit Mutuel Asset Management": "Crédit Mutuel",
            "OFI Invest Asset Management": "Ofi Invest",
            "LGT PB Fund Solutions Ltd": "LGT",
            "Vontobel Asset Management S.A.": "Vontobel",
            "First Eagle Investment Management, LLC": "First Eagle",
            "MFS Investment Management Company (Lux) S.à.r.l": "MFS",
            "Capital International Management Company Sàrl": "Capital Group",
            "Eleva Capital S.A.S.": "Eleva Capital",
            "LLB Immo Kapitalanlage GmbH": "LLB",
            "LLB Invest Kapitalanlagegesellschaft m.b.H.": "LLB",
            "MEAG MUNICH ERGO AssetManagement GmbH": "MEAG",
            "SIGNAL IDUNA Lebensversicherung a. G.": "SIGNAL IDUNA",
            "Pax-Bank für Kirche und Caritas eG": "Pax-Bank",
            "IntReal International Real Estate KVG mbH": "IntReal",
            "KanAm Grund KVG mbH": "KanAm Grund",
            "La Financière de l'Echiquier": "La Financière de l'Echiquier",
            "Lazard Frères Gestion": "Lazard",
            "Muzinich & Co. (Ireland) Limited": "Muzinich",
            "Blackstone Europe Fund Management S.à r.l.": "Blackstone",
            "Baring International Fund Mgrs (Ireland) Limited": "Barings",
            "Hermes Fund Managers Ireland Ltd": "Federated Hermes",
            "Threadneedle Management Luxembourg S.A.": "Columbia Threadneedle",
            "Bank Julius Bär & Co. AG": "Julius Bär",
            "T. Rowe Price (Luxembourg) Management S.à r.l.": "T. Rowe Price",
            "Edmond de Rothschild Asset Management (France)": "Edmond de Rothschild",
            "Natixis Investment Managers International": "Natixis",
            "QUINTET ASSET MANAGEMENT S.A.": "Quintet",
            "Evli-Rahastoyhtiö Oy": "Evli",
            "AllianceBernstein (Luxembourg) S.à r.l.": "AllianceBernstein",
            "Generali Asset Management S.p.A. Società di gestione del risparmio": "Generali",
            "3 Banken-Generali Investment GmbH": "3 Banken-Generali",
            "Kairos Partners SGR SpA": "Kairos",
            "Axxion S.A.": "Axxion",
            "BNY Mellon Fund Management (Lux) S.A.": "BNY Mellon",
            "Nomura Asset Management U.K. Limited": "Nomura",
            "Polar Capital LLP": "Polar Capital",
            "Ruffer LLP": "Ruffer",
            "Triodos Investment Management B.V.": "Triodos",
            "Global Evolution Asset Management A/S": "Global Evolution",
            "IPConcept (Luxemburg) SA": "IPConcept",
            "Clartan Associés": "Clartan",
            "DZ PRIVATBANK (Schweiz) AG": "DZ PRIVATBANK",
            "ABN AMRO Bank NV": "ABN AMRO",
            "ANTEA Vermögensverwaltung GmbH": "antea",
            "Value Intelligence Advisors GmbH": "Value Intelligence",
        }.items():
            self.assertEqual(uf.marke(roh), kurz, roh)

    def test_kurzname_behaelt_wichtige_woerter(self):
        for name, marke, kurz in (
            ("UBS (Lux) Strategy Fund - Balanced (EUR)", "UBS", "UBS Strategy Balanced"),
            ("UBS (Lux) Real Estate Funds Selection - Global", "UBS", "UBS Real Estate Global"),
            ("Deutsche Bank Best Allocation - Balance", "DWS", "DWS Best Allocation Balance"),
            # steht das Wort schon hinten, bleibt es einmal
            ("UBS (Lux) Strategy Fund - Growth Strategy (EUR)", "UBS", "UBS Growth Strategy"),
            # andere Fondshüllen wie bisher
            ("BlackRock Global Funds - World Real Estate Securities Fund", "BlackRock", "BlackRock World Real Estate Securities Fund"),
            ("PIMCO GIS plc - Diversified Income Fund", "PIMCO", "PIMCO Diversified Income Fund"),
        ):
            self.assertEqual(uf.kurzname(name, marke), kurz, name)

    def test_bekannte_bleiben(self):
        for roh, kurz in {"UBS Real Estate GmbH": "UBS", "Degussa Bank AG": "Degussa Bank", "Dodge & Cox": "Dodge & Cox",
                          "Hartz, Regehr & Partner GmbH": "Hartz, Regehr & Partner", "Catella Real Estate AG": "Catella",
                          "GANÉ Advisory GmbH": "GANÉ Advisory"}.items():
            self.assertEqual(uf.marke(roh), kurz, roh)


class KlasseTest(unittest.TestCase):
    def test_laufzeitfonds_mit_viel_kasse_sind_anleihen(self):
        p = {"name": "UniEuroRenta Unternehmensanleihen 2027", "assetAllocations": aufteilung(bond=60.9, cash=39.1)}
        self.assertEqual(uf.klasse_von(p), "anleihen")

    def test_ohne_aufteilung_nach_namen(self):
        self.assertEqual(uf.klasse_von({"name": "UniEuroRenta Unternehmensanleihen 2032", "assetAllocations": []}), "anleihen")
        self.assertEqual(uf.klasse_von({"name": "Irgendein Fonds", "assetAllocations": []}), "misch")

    def test_mischfonds_bleiben_misch(self):
        p = {"name": "Beispiel Mix", "assetAllocations": aufteilung(stock=30, bond=40, cash=30)}
        self.assertEqual(uf.klasse_von(p), "misch")
        p = {"name": "Beispiel Mix", "assetAllocations": aufteilung(stock=5, bond=55, cash=40)}
        self.assertEqual(uf.klasse_von(p), "misch")

    def test_angabe_der_quelle_gilt(self):
        p = {"name": "UniRenta", "assetClasses": ["Equity"], "assetAllocations": aufteilung(bond=99)}
        self.assertEqual(uf.klasse_von(p), "aktien")


if __name__ == "__main__":
    unittest.main()
