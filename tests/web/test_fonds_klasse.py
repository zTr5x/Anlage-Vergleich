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
