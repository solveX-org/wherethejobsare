from sqlalchemy import Column, String, Integer
from app.core.database import Base


class Role(Base):
    """Canonical role taxonomy"""

    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    normalized_title = Column(String(255), unique=True, nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)

    # Synonyms for mapping (JSON or comma-separated)
    synonyms = Column(String(1000), nullable=True)

    # Display order within category
    display_order = Column(Integer, default=0)
