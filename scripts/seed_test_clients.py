"""Populate test gestoría + clients.

Usage:
    python scripts/seed_test_clients.py   # uses DATABASE_URL or the POSTGRES_* parts

Creates one test gestoría ("Gestoría Jiménez & Asociados") with 10 diverse
clients spanning different CNAE sectors, entity types, and Spanish regions.
"""

import json
import os
import uuid

import psycopg
from dotenv import load_dotenv

from db.connection import get_conninfo

load_dotenv()


def seed() -> None:
    database_url = get_conninfo()

    gestoria_id = uuid.uuid4()

    clients = [
        {
            "cif": "B28123456",
            "name": "Construcciones Pérez e Hijos SL",
            "cnae_codes": ["4120", "4110"],
            "tax_regime": "general",
            "entity_type": "SL",
            "provincia": "Madrid",
            "comunidad": "Comunidad de Madrid",
            "convenio_colectivo": "Construcción Madrid",
            "num_employees": 22,
            "active_regulations": ["Ley 38/1999 de Ordenación de la Edificación"],
        },
        {
            "cif": "B41987654",
            "name": "Bar Restaurante La Tasca",
            "cnae_codes": ["5610"],
            "tax_regime": "simplificado",
            "entity_type": "SL",
            "provincia": "Sevilla",
            "comunidad": "Andalucía",
            "convenio_colectivo": "Hostelería Sevilla",
            "num_employees": 7,
            "active_regulations": [],
        },
        {
            "cif": "E08765432",
            "name": "Cooperativa Agrícola del Baix Llobregat",
            "cnae_codes": ["0111", "0112", "0113"],
            "tax_regime": "general",
            "entity_type": "cooperativa",
            "provincia": "Barcelona",
            "comunidad": "Cataluña",
            "convenio_colectivo": "Campo Cataluña",
            "num_employees": 14,
            "active_regulations": ["RD 1075/2014 PAC"],
        },
        {
            "cif": "46123789A",
            "name": "Farmacia García Molina",
            "cnae_codes": ["4773"],
            "tax_regime": "modulos",
            "entity_type": "autonomo",
            "provincia": "Valencia",
            "comunidad": "Comunitat Valenciana",
            "convenio_colectivo": None,
            "num_employees": 3,
            "active_regulations": ["Ley 29/2006 de garantías y uso racional de medicamentos"],
        },
        {
            "cif": "B47556321",
            "name": "Transporte Velasco SL",
            "cnae_codes": ["4941", "4942"],
            "tax_regime": "general",
            "entity_type": "SL",
            "provincia": "Valladolid",
            "comunidad": "Castilla y León",
            "convenio_colectivo": "Transporte por carretera Castilla y León",
            "num_employees": 18,
            "active_regulations": ["Ley 16/1987 de Ordenación de los Transportes Terrestres"],
        },
        {
            "cif": "A28654321",
            "name": "Clínica Dental Sonrisa SA",
            "cnae_codes": ["8621", "8623"],
            "tax_regime": "general",
            "entity_type": "SA",
            "provincia": "Madrid",
            "comunidad": "Comunidad de Madrid",
            "convenio_colectivo": "Clínicas y consultas médicas",
            "num_employees": 11,
            "active_regulations": ["RD 1277/2003 bases generales sobre autorización centros sanitarios"],
        },
        {
            "cif": "B46234567",
            "name": "Academia de Idiomas Comunica SL",
            "cnae_codes": ["8559", "8560"],
            "tax_regime": "general",
            "entity_type": "SL",
            "provincia": "Valencia",
            "comunidad": "Comunitat Valenciana",
            "convenio_colectivo": "Enseñanza y formación no reglada",
            "num_employees": 9,
            "active_regulations": [],
        },
        {
            "cif": "B07345678",
            "name": "Hotel Playa Grande SA",
            "cnae_codes": ["5510", "5590"],
            "tax_regime": "general",
            "entity_type": "SA",
            "provincia": "Palma",
            "comunidad": "Illes Balears",
            "convenio_colectivo": "Hostelería Illes Balears",
            "num_employees": 45,
            "active_regulations": ["Ley 8/2012 del Turismo de las Illes Balears"],
        },
        {
            "cif": "08456789B",
            "name": "Instalaciones Eléctricas Ramos",
            "cnae_codes": ["4321"],
            "tax_regime": "modulos",
            "entity_type": "autonomo",
            "provincia": "Barcelona",
            "comunidad": "Cataluña",
            "convenio_colectivo": None,
            "num_employees": 0,
            "active_regulations": [],
        },
        {
            "cif": "G20123456",
            "name": "Asociación de Comerciantes del Centro Histórico",
            "cnae_codes": ["4711", "4719", "4761"],
            "tax_regime": "general",
            "entity_type": "asociacion",
            "provincia": "San Sebastián",
            "comunidad": "País Vasco",
            "convenio_colectivo": "Comercio Guipúzcoa",
            "num_employees": 0,
            "active_regulations": [],
        },
    ]

    with psycopg.connect(database_url) as conn:
        conn.execute(
            """
            INSERT INTO gestorias (id, name, contact_email, routing_rules, notification_preferences)
            VALUES (%s, %s, %s, %s::jsonb, %s::jsonb)
            ON CONFLICT DO NOTHING
            """,
            (
                str(gestoria_id),
                "Gestoría Jiménez & Asociados",
                "admin@gestoria-jimenez.es",
                json.dumps(
                    {
                        "alta": "maria@gestoria-jimenez.es",
                        "media": "equipo@gestoria-jimenez.es",
                        "laboral": "ana@gestoria-jimenez.es",
                    }
                ),
                json.dumps({"email_digest": True, "whatsapp": False}),
            ),
        )
        print(f"Gestoría insertada: Gestoría Jiménez & Asociados (id={gestoria_id})")

        for c in clients:
            conn.execute(
                """
                INSERT INTO clients (
                    gestoria_id, cif, name, cnae_codes, tax_regime, entity_type,
                    provincia, comunidad, convenio_colectivo, num_employees, active_regulations
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT DO NOTHING
                """,
                (
                    str(gestoria_id),
                    c["cif"],
                    c["name"],
                    c["cnae_codes"],
                    c["tax_regime"],
                    c["entity_type"],
                    c["provincia"],
                    c["comunidad"],
                    c["convenio_colectivo"],
                    c["num_employees"],
                    c["active_regulations"],
                ),
            )
            print(f"  Cliente insertado: {c['name']} ({c['cif']})")

        conn.commit()

    print(f"\nSeeding completo: 1 gestoría, {len(clients)} clientes.")
    print(f"GESTORIA_ID={gestoria_id}  (guárdalo para tus pruebas)")


if __name__ == "__main__":
    seed()
