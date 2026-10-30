import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime
from database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="security_engineer") # owner, admin, security_engineer, developer, viewer
    organization = Column(String(255), default="Acme Global Infrastructure")
    avatar = Column(String(50), default="AR")
    two_factor_enabled = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_login_at = Column(DateTime, default=datetime.utcnow)
