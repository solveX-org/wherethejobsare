"""Database seeding utilities"""
from sqlalchemy.orm import Session
from app.models import City, Role


def seed_cities(db: Session) -> int:
    """Seed the supported UK cities for this product."""
    cities_data = [
        {"slug": "london", "name": "London", "region": "Greater London", "display_order": 1},
        {"slug": "birmingham", "name": "Birmingham", "region": "West Midlands", "display_order": 2},
        {"slug": "manchester", "name": "Manchester", "region": "North West England", "display_order": 3},
        {"slug": "leeds", "name": "Leeds", "region": "Yorkshire", "display_order": 4},
        {"slug": "liverpool", "name": "Liverpool", "region": "North West England", "display_order": 5},
        {"slug": "sheffield", "name": "Sheffield", "region": "Yorkshire", "display_order": 6},
        {"slug": "bristol", "name": "Bristol", "region": "South West England", "display_order": 7},
        {"slug": "nottingham", "name": "Nottingham", "region": "East Midlands", "display_order": 8},
        {"slug": "leicester", "name": "Leicester", "region": "East Midlands", "display_order": 9},
        {"slug": "coventry", "name": "Coventry", "region": "West Midlands", "display_order": 10},
        {"slug": "newcastle", "name": "Newcastle upon Tyne", "region": "North East England", "display_order": 11},
        {"slug": "sunderland", "name": "Sunderland", "region": "North East England", "display_order": 12},
        {"slug": "wolverhampton", "name": "Wolverhampton", "region": "West Midlands", "display_order": 13},
        {"slug": "derby", "name": "Derby", "region": "East Midlands", "display_order": 14},
        {"slug": "edinburgh", "name": "Edinburgh", "region": "Scotland", "display_order": 15},
        {"slug": "glasgow", "name": "Glasgow", "region": "Scotland", "display_order": 16},
        {"slug": "aberdeen", "name": "Aberdeen", "region": "Scotland", "display_order": 17},
        {"slug": "dundee", "name": "Dundee", "region": "Scotland", "display_order": 18},
        {"slug": "cardiff", "name": "Cardiff", "region": "Wales", "display_order": 19},
        {"slug": "swansea", "name": "Swansea", "region": "Wales", "display_order": 20},
        {"slug": "newport", "name": "Newport", "region": "Wales", "display_order": 21},
        {"slug": "belfast", "name": "Belfast", "region": "Northern Ireland", "display_order": 22},
        {"slug": "derry", "name": "Derry", "region": "Northern Ireland", "display_order": 23},
        {"slug": "cambridge", "name": "Cambridge", "region": "East of England", "display_order": 24},
        {"slug": "southampton", "name": "Southampton", "region": "South East England", "display_order": 25},
        {"slug": "norwich", "name": "Norwich", "region": "East of England", "display_order": 26},
        {"slug": "reading", "name": "Reading", "region": "South East England", "display_order": 27},
        {"slug": "oxford", "name": "Oxford", "region": "South East England", "display_order": 28},
        {"slug": "bournemouth", "name": "Bournemouth", "region": "South West England", "display_order": 29},
        {"slug": "brighton", "name": "Brighton", "region": "South East England", "display_order": 30},
    ]

    count = 0
    for city_data in cities_data:
        # Check if already exists
        existing = db.query(City).filter(City.slug == city_data["slug"]).first()
        if not existing:
            city = City(**city_data)
            db.add(city)
            count += 1

    db.commit()
    return count


def seed_roles(db: Session) -> int:
    """Seed initial role taxonomy with common UK job roles"""
    roles_data = [
        # Technology & Engineering
        {"normalized_title": "Software Engineer", "category": "Technology & Engineering", "synonyms": "Developer,Programmer,Software Developer"},
        {"normalized_title": "Data Analyst", "category": "Data & Analytics", "synonyms": "Data Scientist,Business Analyst,Analytics Specialist"},
        {"normalized_title": "DevOps Engineer", "category": "Technology & Engineering", "synonyms": "Site Reliability Engineer,Infrastructure Engineer"},
        {"normalized_title": "Product Manager", "category": "Product & Project Management", "synonyms": "Product Owner,Technical Product Manager"},
        {"normalized_title": "UX Designer", "category": "Design & Creative", "synonyms": "UI Designer,Product Designer,User Experience Designer"},

        # Business & Finance
        {"normalized_title": "Accountant", "category": "Finance & Accounting", "synonyms": "Financial Accountant,Management Accountant"},
        {"normalized_title": "Financial Analyst", "category": "Finance & Accounting", "synonyms": "Investment Analyst,Finance Analyst"},
        {"normalized_title": "Sales Manager", "category": "Sales & Business Development", "synonyms": "Business Development Manager,Account Manager"},
        {"normalized_title": "Marketing Manager", "category": "Marketing & Communications", "synonyms": "Digital Marketing Manager,Brand Manager"},

        # Healthcare
        {"normalized_title": "Nurse", "category": "Healthcare", "synonyms": "Registered Nurse,Staff Nurse,Healthcare Assistant"},
        {"normalized_title": "Doctor", "category": "Healthcare", "synonyms": "Physician,General Practitioner,Medical Officer"},
        {"normalized_title": "Pharmacist", "category": "Healthcare", "synonyms": "Clinical Pharmacist,Hospital Pharmacist"},

        # Education
        {"normalized_title": "Teacher", "category": "Education & Training", "synonyms": "Primary Teacher,Secondary Teacher,Educator"},
        {"normalized_title": "Teaching Assistant", "category": "Education & Training", "synonyms": "Classroom Assistant,Learning Support Assistant"},

        # Operations & Logistics
        {"normalized_title": "Operations Manager", "category": "Operations & Logistics", "synonyms": "General Manager,Operations Director"},
        {"normalized_title": "Warehouse Operative", "category": "Operations & Logistics", "synonyms": "Warehouse Worker,Logistics Operative"},
        {"normalized_title": "Driver", "category": "Transportation", "synonyms": "Delivery Driver,HGV Driver,Van Driver"},

        # Customer Service
        {"normalized_title": "Customer Service Representative", "category": "Customer Service & Support", "synonyms": "Customer Service Advisor,Support Agent"},
        {"normalized_title": "Receptionist", "category": "Administrative & Office", "synonyms": "Front Desk,Office Administrator"},

        # Hospitality & Retail
        {"normalized_title": "Chef", "category": "Hospitality & Catering", "synonyms": "Cook,Head Chef,Sous Chef"},
        {"normalized_title": "Retail Assistant", "category": "Retail & Sales", "synonyms": "Shop Assistant,Sales Assistant,Store Associate"},
        {"normalized_title": "Bar Staff", "category": "Hospitality & Catering", "synonyms": "Bartender,Bar Person"},

        # Legal
        {"normalized_title": "Solicitor", "category": "Legal", "synonyms": "Lawyer,Legal Advisor"},
        {"normalized_title": "Paralegal", "category": "Legal", "synonyms": "Legal Assistant,Legal Executive"},

        # HR
        {"normalized_title": "HR Manager", "category": "Human Resources", "synonyms": "Human Resources Manager,People Manager"},
        {"normalized_title": "Recruiter", "category": "Human Resources", "synonyms": "Talent Acquisition,Recruitment Consultant"},

        # Engineering (Non-Software)
        {"normalized_title": "Civil Engineer", "category": "Engineering", "synonyms": "Structural Engineer,Construction Engineer"},
        {"normalized_title": "Mechanical Engineer", "category": "Engineering", "synonyms": "Design Engineer,Manufacturing Engineer"},
        {"normalized_title": "Electrical Engineer", "category": "Engineering", "synonyms": "Electronics Engineer,Control Engineer"},
    ]

    count = 0
    for i, role_data in enumerate(roles_data):
        # Check if already exists
        existing = db.query(Role).filter(
            Role.normalized_title == role_data["normalized_title"]
        ).first()

        if not existing:
            role = Role(
                normalized_title=role_data["normalized_title"],
                category=role_data["category"],
                synonyms=role_data.get("synonyms"),
                display_order=i + 1
            )
            db.add(role)
            count += 1

    db.commit()
    return count


def seed_all(db: Session) -> dict:
    """Seed all initial data"""
    return {
        "cities": seed_cities(db),
        "roles": seed_roles(db),
    }
