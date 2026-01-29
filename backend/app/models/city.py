from sqlalchemy import Column, String, Integer, Float
from app.core.database import Base


class City(Base):
    """Canonical city definitions"""

    __tablename__ = "cities"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    region = Column(String(100), nullable=True)

    # Geographic coordinates (optional, for future use)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    # Display order
    display_order = Column(Integer, default=0)
