import unittest
from types import SimpleNamespace
from unittest.mock import patch

from bson import ObjectId
from fastapi import HTTPException, Response

from app.core.security import create_access_token, verify_password
from app.dependencies import get_current_user
from app.routers.auth import (
    LoginRequest,
    RegisterRequest,
    UserResponse,
    login,
    logout,
    register,
)


class MemoryUsers:
    def __init__(self) -> None:
        self.documents: dict[str, dict] = {}

    async def find_one(self, query: dict, projection: dict | None = None) -> dict | None:
        if "email" in query:
            return self.documents.get(query["email"])
        return next(
            (user for user in self.documents.values() if user["_id"] == query["_id"]),
            None,
        )

    async def insert_one(self, user: dict) -> SimpleNamespace:
        user["_id"] = ObjectId()
        self.documents[user["email"]] = user.copy()
        return SimpleNamespace(inserted_id=user["_id"])


class AuthTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.users = MemoryUsers()
        self.database = SimpleNamespace(users=self.users)

    async def register_user(self) -> tuple[Response, UserResponse]:
        response = Response()
        payload = RegisterRequest(
            full_name="  Workshop Student  ",
            email="STUDENT@example.com",
            password="correct horse battery staple",
        )
        with patch("app.routers.auth.get_db", return_value=self.database):
            user = await register(payload, response)
        return response, user

    async def test_register_hashes_password_and_sets_http_only_cookie(self) -> None:
        response, user = await self.register_user()

        stored_user = self.users.documents["student@example.com"]
        self.assertNotEqual(
            stored_user["password_hash"],
            "correct horse battery staple",
        )
        self.assertTrue(
            verify_password(
                "correct horse battery staple",
                stored_user["password_hash"],
            )
        )
        self.assertEqual(user.full_name, "Workshop Student")
        self.assertEqual(user.email, "student@example.com")
        self.assertNotIn("password_hash", user.model_dump())
        cookie = response.headers["set-cookie"].lower()
        self.assertIn("access_token=", cookie)
        self.assertIn("httponly", cookie)
        self.assertIn("samesite=lax", cookie)

    async def test_duplicate_registration_returns_conflict(self) -> None:
        await self.register_user()
        payload = RegisterRequest(
            full_name="Another Name",
            email="student@example.com",
            password="correct horse battery staple",
        )

        with patch("app.routers.auth.get_db", return_value=self.database):
            with self.assertRaises(HTTPException) as raised:
                await register(payload, Response())

        self.assertEqual(raised.exception.status_code, 409)

    async def test_login_checks_password_and_sets_cookie(self) -> None:
        await self.register_user()
        good_response = Response()
        with patch("app.routers.auth.get_db", return_value=self.database):
            user = await login(
                LoginRequest(
                    email="student@example.com",
                    password="correct horse battery staple",
                ),
                good_response,
            )
            self.assertEqual(user.full_name, "Workshop Student")
            self.assertIn("access_token=", good_response.headers["set-cookie"])

            with self.assertRaises(HTTPException) as raised:
                await login(
                    LoginRequest(
                        email="student@example.com",
                        password="incorrect password",
                    ),
                    Response(),
                )

        self.assertEqual(raised.exception.status_code, 401)

    async def test_login_rejects_malformed_stored_password_hash(self) -> None:
        self.users.documents["student@example.com"] = {
            "_id": ObjectId(),
            "email": "student@example.com",
            "full_name": "Workshop Student",
            "password_hash": "not-a-valid-hash",
        }
        with patch("app.routers.auth.get_db", return_value=self.database):
            with self.assertRaises(HTTPException) as raised:
                await login(
                    LoginRequest(
                        email="student@example.com",
                        password="correct horse battery staple",
                    ),
                    Response(),
                )

        self.assertEqual(raised.exception.status_code, 401)

    async def test_current_user_rejects_missing_and_invalid_tokens(self) -> None:
        for token in (None, "not-a-valid-token"):
            with self.subTest(token=token):
                with self.assertRaises(HTTPException) as raised:
                    await get_current_user(token)
                self.assertEqual(raised.exception.status_code, 401)

    async def test_current_user_loads_user_from_valid_token(self) -> None:
        _, user = await self.register_user()
        token = create_access_token(user.id)
        with patch("app.dependencies.get_db", return_value=self.database):
            current_user = await get_current_user(token)

        self.assertEqual(current_user["id"], user.id)
        self.assertEqual(current_user["email"], "student@example.com")
        self.assertEqual(current_user["full_name"], "Workshop Student")

    async def test_logout_clears_the_access_token_cookie(self) -> None:
        response = Response()
        await logout(response)

        cookie = response.headers["set-cookie"].lower()
        self.assertIn("access_token=", cookie)
        self.assertIn("max-age=0", cookie)


if __name__ == "__main__":
    unittest.main()
