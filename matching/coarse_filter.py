"""Sector/geographic/entity pre-filter."""
from ingestion.models import RegulatoryItem
from db.models import Client
from matching.models import MatchCandidate
from matching.cnae_lookup import get_all_labels

def coarse_filter(regulatory_item:RegulatoryItem, clients: list[Client]) -> list[MatchCandidate]:

    matches = []

    for client in clients:
        
        score = 0.0


        sector_match = False

        for code in client.cnae_codes:

            labels = get_all_labels(code)

            for sector in regulatory_item.affected_sectors:

                if any(sector.lower() in label.lower() for label in labels):

                    sector_match = True

        if sector_match:
            score += 0.5

        pass
    

    return matches       
    