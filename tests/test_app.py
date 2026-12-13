import tempfile
import sqlite3
import re
import unittest
from pathlib import Path

import app as pastscape
from werkzeug.security import generate_password_hash


class PastScapeRoutesTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp_dir = tempfile.TemporaryDirectory()
        pastscape.app.config.update(
            TESTING=True,
            DATABASE=str(Path(cls.temp_dir.name) / "test.sqlite3"),
        )
        pastscape.init_db()
        cls.client = pastscape.app.test_client()
        with pastscape.get_db() as db:
            db.execute(
                "INSERT OR REPLACE INTO administrators (username, password_hash) VALUES (?, ?)",
                ("test-admin", generate_password_hash("test-admin-password-2026")),
            )

    @classmethod
    def tearDownClass(cls):
        cls.temp_dir.cleanup()

    def setUp(self):
        with self.client.session_transaction() as browser_session:
            browser_session.clear()
        with pastscape.get_db() as db:
            db.execute("DELETE FROM messages")

    def csrf_token(self, path):
        response = self.client.get(path)
        self.assertEqual(response.status_code, 200)
        match = re.search(rb'name="csrf_token" value="([^"]+)"', response.data)
        self.assertIsNotNone(match)
        return match.group(1).decode("ascii")

    def test_primary_pages_render(self):
        for path in (
            "/",
            "/places",
            "/map",
            "/history",
            "/culture",
            "/festivals",
            "/gallery",
            "/travel-guide",
            "/about",
            "/contact",
        ):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)

    def test_homepage_uses_credited_kolaramma_photograph(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Kolaramma_temple_at_Kolar", response.data)
        self.assertIn(b"commons.wikimedia.org/wiki/File:Kolaramma_temple", response.data)
        self.assertIn(b"Illustrative image", response.data)

    def test_place_search_and_detail(self):
        response = self.client.get("/places?q=Antharagange")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Antharagange", response.data)
        self.assertNotIn(b"Kolar Gold Fields", response.data)
        self.assertEqual(self.client.get("/places/antharagange").status_code, 200)
        self.assertEqual(self.client.get("/places/not-a-place").status_code, 404)

    def test_contact_message_is_saved(self):
        csrf_token = self.csrf_token("/contact")
        response = self.client.post(
            "/contact",
            data={
                "csrf_token": csrf_token,
                "name": "A Traveller",
                "email": "traveller@example.com",
                "subject": "A local story",
                "message": "I would like to share a story about Kolar.",
            },
        )
        self.assertEqual(response.status_code, 302)
        with pastscape.get_db() as db:
            row = db.execute(
                "SELECT name, email, subject FROM messages"
            ).fetchone()
        self.assertEqual(tuple(row), ("A Traveller", "traveller@example.com", "A local story"))

    def test_invalid_contact_message_is_not_saved(self):
        csrf_token = self.csrf_token("/contact")
        response = self.client.post(
            "/contact",
            data={
                "csrf_token": csrf_token,
                "name": "",
                "email": "not-an-email",
                "subject": "",
                "message": "",
            },
        )
        self.assertEqual(response.status_code, 400)
        with pastscape.get_db() as db:
            count = db.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        self.assertEqual(count, 0)

    def test_admin_routes_require_authentication_and_hash_passwords(self):
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login", response.headers["Location"])
        with pastscape.get_db() as db:
            password_hash = db.execute(
                "SELECT password_hash FROM administrators WHERE username = 'test-admin'"
            ).fetchone()[0]
        self.assertNotEqual(password_hash, "test-admin-password-2026")
        self.assertTrue(password_hash.startswith("scrypt:"))

    def test_admin_login_unlocks_dashboard_and_management_pages(self):
        csrf_token = self.csrf_token("/admin/login")
        response = self.client.post(
            "/admin/login",
            data={
                "csrf_token": csrf_token,
                "username": "test-admin",
                "password": "test-admin-password-2026",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get("/admin").status_code, 200)
        for path in (
            "/admin/destinations",
            "/admin/events",
            "/admin/gallery",
            "/admin/feedback",
            "/admin/archive",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 200)

    def test_requested_destinations_have_detailed_pages(self):
        requested_slugs = {
            "kolaramma-temple",
            "someshwara-temple",
            "antharagange",
            "kurudumale",
            "narasimha-teertha",
            "anjaneya-temple-mulbagal",
            "avani-temples",
            "virupakshi",
            "bangaru-tirupati",
            "markandeya-hill-bangarpet",
            "budikote",
        }
        with pastscape.get_db() as db:
            slugs = {
                row["slug"] for row in db.execute("SELECT slug FROM places")
            }
        self.assertTrue(requested_slugs.issubset(slugs))

        for slug in requested_slugs:
            with self.subTest(slug=slug):
                response = self.client.get("/places/" + slug)
                self.assertEqual(response.status_code, 200)
                self.assertIn(b"Historical", response.data)
                self.assertIn(b"Cultural", response.data)
                self.assertIn(b"Architecture", response.data)
                self.assertIn(b"Google Maps directions", response.data)

    def test_explore_kolar_has_all_places_and_only_sourced_pins(self):
        self.assertEqual(self.client.get("/explore-kolar").status_code, 200)
        self.assertEqual(self.client.get("/map").status_code, 200)
        response = self.client.get("/api/places")
        self.assertEqual(response.status_code, 200)
        places = {place["slug"]: place for place in response.get_json()}
        requested_slugs = {
            "kolaramma-temple",
            "someshwara-temple",
            "antharagange",
            "kurudumale",
            "narasimha-teertha",
            "anjaneya-temple-mulbagal",
            "avani-temples",
            "virupakshi",
            "bangaru-tirupati",
            "markandeya-hill-bangarpet",
            "budikote",
        }
        self.assertTrue(requested_slugs.issubset(places))
        for slug in requested_slugs:
            place = places[slug]
            if place["latitude"] is not None:
                self.assertTrue(place["coordinate_source"], slug)
        self.assertIsNone(places["narasimha-teertha"]["latitude"])
        self.assertIsNone(places["markandeya-hill-bangarpet"]["longitude"])
        self.assertEqual(places["kurudumale"]["coordinate_precision"], "locality")

    def test_existing_database_migrates_to_nullable_coordinates(self):
        database_path = Path(self.temp_dir.name) / "legacy.sqlite3"
        connection = sqlite3.connect(database_path)
        connection.execute(
            """CREATE TABLE places (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                location TEXT NOT NULL,
                description TEXT NOT NULL,
                history TEXT NOT NULL,
                image TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                hours TEXT NOT NULL,
                best_time TEXT NOT NULL,
                highlights TEXT NOT NULL,
                address TEXT NOT NULL
            )"""
        )
        connection.execute(
            """CREATE TABLE visitor_feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                place_slug TEXT NOT NULL,
                rating INTEGER NOT NULL,
                review TEXT NOT NULL DEFAULT '',
                suggestion TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"""
        )
        connection.execute(
            """INSERT INTO visitor_feedback (place_slug, rating, review)
            VALUES ('legacy-place', 4, 'Historic review')"""
        )
        connection.execute(
            """INSERT INTO places
            (slug, name, category, location, description, history, image,
             latitude, longitude, hours, best_time, highlights, address)
            VALUES ('legacy-place', 'Legacy Place', 'Heritage', 'Kolar',
                    'Description', 'History', 'image.jpg', 13.0, 78.0,
                    'Daylight', 'Winter', 'Highlights', 'Kolar')"""
        )
        connection.commit()
        connection.close()

        database_before_test = pastscape.app.config["DATABASE"]
        pastscape.app.config["DATABASE"] = str(database_path)
        try:
            pastscape.init_db()
            with pastscape.get_db() as db:
                latitude = {
                    row["name"]: row
                    for row in db.execute("PRAGMA table_info(places)")
                }["latitude"]
                legacy = db.execute(
                    "SELECT name, latitude, longitude FROM places WHERE slug = 'legacy-place'"
                ).fetchone()
                feedback = db.execute(
                    """SELECT destination_slug, rating, review, status
                    FROM visitor_feedback"""
                ).fetchone()
            self.assertEqual(latitude["notnull"], 0)
            self.assertEqual(tuple(legacy), ("Legacy Place", 13.0, 78.0))
            self.assertEqual(
                tuple(feedback),
                ("legacy-place", 4, "Historic review", "pending"),
            )
        finally:
            pastscape.app.config["DATABASE"] = database_before_test


if __name__ == "__main__":
    unittest.main()
