"""Listes de valeurs partagées entre les modules (RG2)."""
from django.db import models


class Category(models.TextChoices):
    FOOD = "food", "Nourriture"
    CLOTHING = "clothing", "Vêtements"
    EQUIPMENT = "equipment", "Matériel"
    ESSENTIALS = "essentials", "Produits de première nécessité"
    OTHER = "other", "Autres ressources utiles"


class Urgency(models.TextChoices):
    LOW = "low", "Faible"
    MEDIUM = "medium", "Moyenne"
    HIGH = "high", "Élevée"
    CRITICAL = "critical", "Critique"


# Les 69 wilayas (loi n° 26-06 du 4 avril 2026, JO n° 25). Le code sert de valeur
# stockée en base ; le frontend affiche le nom dans la langue choisie.
WILAYAS = {
    "01": "Adrar", "02": "Chlef", "03": "Laghouat", "04": "Oum El Bouaghi",
    "05": "Batna", "06": "Béjaïa", "07": "Biskra", "08": "Béchar",
    "09": "Blida", "10": "Bouira", "11": "Tamanrasset", "12": "Tébessa",
    "13": "Tlemcen", "14": "Tiaret", "15": "Tizi Ouzou", "16": "Alger",
    "17": "Djelfa", "18": "Jijel", "19": "Sétif", "20": "Saïda",
    "21": "Skikda", "22": "Sidi Bel Abbès", "23": "Annaba", "24": "Guelma",
    "25": "Constantine", "26": "Médéa", "27": "Mostaganem", "28": "M'Sila",
    "29": "Mascara", "30": "Ouargla", "31": "Oran", "32": "El Bayadh",
    "33": "Illizi", "34": "Bordj Bou Arréridj", "35": "Boumerdès", "36": "El Tarf",
    "37": "Tindouf", "38": "Tissemsilt", "39": "El Oued", "40": "Khenchela",
    "41": "Souk Ahras", "42": "Tipaza", "43": "Mila", "44": "Aïn Defla",
    "45": "Naâma", "46": "Aïn Témouchent", "47": "Ghardaïa", "48": "Relizane",
    "49": "Timimoun", "50": "Bordj Badji Mokhtar", "51": "Ouled Djellal",
    "52": "Béni Abbès", "53": "In Salah", "54": "In Guezzam", "55": "Touggourt",
    "56": "Djanet", "57": "El M'Ghair", "58": "El Meniaa",
    "59": "Aflou", "60": "El Abiodh Sidi Cheikh", "61": "El Aricha",
    "62": "El Kantara", "63": "Barika", "64": "Bou Saâda", "65": "Bir El Ater",
    "66": "Ksar El Boukhari", "67": "Ksar Chellala", "68": "Aïn Oussara",
    "69": "Messaad",
}
WILAYA_CHOICES = [(code, f"{code} - {name}") for code, name in WILAYAS.items()]
