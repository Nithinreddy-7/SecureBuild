"""
CLI utility to bootstrap or promote an administrative SecureBuild operator account.
Usage:
    ./venv/bin/python3 create_admin.py --email you@company.com --name "Your Name" --role owner
"""
import argparse
import asyncio
import getpass
from sqlalchemy import select

import config  # noqa: F401
from database import engine, Base, AsyncSessionLocal
from models.user import User
from utils.auth import ALLOWED_ROLES, hash_password


async def upsert_admin(email: str, name: str, password: str, role: str) -> None:
    if role not in ALLOWED_ROLES:
        raise ValueError(f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}")
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")

    normalized_email = email.strip().lower()
    clean_name = name.strip() or normalized_email.split("@")[0]
    initials = "".join(p[0].upper() for p in clean_name.split()[:2]) or "AD"

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).filter(User.email == normalized_email))
        user = result.scalar_one_or_none()

        if user:
            user.name = clean_name
            user.hashed_password = hash_password(password)
            user.role = role
            user.is_active = True
            await db.commit()
            print(f"Updated existing user '{normalized_email}' with role '{role}'.")
        else:
            user = User(
                email=normalized_email,
                name=clean_name,
                hashed_password=hash_password(password),
                role=role,
                organization="Acme Global Infrastructure",
                avatar=initials,
                two_factor_enabled=True,
                is_active=True,
            )
            db.add(user)
            await db.commit()
            print(f"Created new user '{normalized_email}' with role '{role}'.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote a SecureBuild operator account.")
    parser.add_argument("--email", required=True, help="Account email address")
    parser.add_argument("--name", default="", help="Display name")
    parser.add_argument("--password", default="", help="Account password (min 8 chars; prompted if omitted)")
    parser.add_argument("--role", default="owner", choices=sorted(ALLOWED_ROLES), help="RBAC role (default: owner)")
    args = parser.parse_args()

    password = args.password or getpass.getpass("Password (min 8 chars): ")
    asyncio.run(upsert_admin(args.email, args.name, password, args.role))


if __name__ == "__main__":
    main()
