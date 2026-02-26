from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import httpx
import json
from openai import AsyncOpenAI

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'fresh-b2b-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24 * 7  # 7 days

# n8n Webhook Configuration
N8N_WEBHOOK_URL = os.environ.get('N8N_WEBHOOK_URL')

# OpenAI Configuration
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')
openai_client = AsyncOpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

# Create the main app
app = FastAPI(title="Fresh B2B - API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class UserBase(BaseModel):
    email: EmailStr
    name: str
    phone: Optional[str] = None
    
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None
    user_type: str  # "fournisseur" or "supermarche"
    company_name: str
    address: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    phone: Optional[str] = None
    user_type: str
    company_name: str
    address: Optional[str] = None
    picture: Optional[str] = None
    created_at: datetime

class ProductCreate(BaseModel):
    name: str
    category: str
    price_ht: float
    price_promo: Optional[float] = None
    stock: int
    photo_url: Optional[str] = None
    moq: int = 1  # Minimum Order Quantity
    origin: Optional[str] = None
    description: Optional[str] = None

class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    product_id: str
    supplier_id: str
    name: str
    category: str
    price_ht: float
    price_promo: Optional[float] = None
    stock: int
    photo_url: Optional[str] = None
    moq: int = 1
    origin: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class OrderItemCreate(BaseModel):
    product_id: str
    quantity: int
    price_unit: float

class OrderCreate(BaseModel):
    supplier_id: str
    items: List[OrderItemCreate]
    notes: Optional[str] = None

class OrderItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    price_unit: float
    total: float

class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")
    order_id: str
    order_number: str
    buyer_id: str
    buyer_name: str
    supplier_id: str
    supplier_name: str
    items: List[OrderItem]
    total_ht: float
    status: str  # "en_attente", "confirmee", "livree", "annulee"
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class StoreCreate(BaseModel):
    name: str
    address: str
    phone: Optional[str] = None

class Store(BaseModel):
    model_config = ConfigDict(extra="ignore")
    store_id: str
    owner_id: str
    name: str
    address: str
    phone: Optional[str] = None
    created_at: datetime

# ===================== PREDICTION MODELS =====================

class PredictionCreate(BaseModel):
    period: str  # "day", "week", "month"
    start_date: str
    end_date: str
    predicted_ca: float
    predicted_orders: int
    top_products: List[dict]  # [{"name": "...", "predicted_qty": 100, "confidence": 0.85}]
    alerts: List[dict]  # [{"type": "low_stock", "product": "...", "message": "..."}]
    trends: List[dict]  # [{"category": "...", "trend": "up/down", "percentage": 15}]
    confidence_score: float  # 0-1
    ai_insights: Optional[str] = None  # GPT analysis text

class Prediction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    prediction_id: str
    supplier_id: str
    period: str
    start_date: str
    end_date: str
    predicted_ca: float
    predicted_orders: int
    top_products: List[dict]
    alerts: List[dict]
    trends: List[dict]
    confidence_score: float
    ai_insights: Optional[str] = None
    created_at: str

# ===================== AUTH HELPERS =====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str, email: str, user_type: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "user_type": user_type,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_jwt_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expiré")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token invalide")

async def get_current_user(request: Request) -> dict:
    # Check cookie first
    session_token = request.cookies.get("session_token")
    if session_token:
        session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
                if user:
                    return user
    
    # Check Authorization header
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
        try:
            payload = decode_jwt_token(token)
            user = await db.users.find_one({"user_id": payload["user_id"]}, {"_id": 0})
            if user:
                return user
        except:
            pass
    
    raise HTTPException(status_code=401, detail="Non authentifié")

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_pw = hash_password(user_data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "password": hashed_pw,
        "name": user_data.name,
        "phone": user_data.phone,
        "user_type": user_data.user_type,
        "company_name": user_data.company_name,
        "address": user_data.address,
        "picture": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_jwt_token(user_id, user_data.email, user_data.user_type)
    
    # Get user without _id and password fields to avoid serialization issues
    created_user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password": 0})
    
    return {"token": token, "user": created_user}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    
    token = create_jwt_token(user["user_id"], user["email"], user["user_type"])
    
    user_response = {k: v for k, v in user.items() if k != "password"}
    
    return {"token": token, "user": user_response}

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for session_token (Google OAuth)"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id requis")
    
    # Call Emergent Auth to get user data
    async with httpx.AsyncClient() as client_http:
        auth_response = await client_http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
    
    if auth_response.status_code != 200:
        raise HTTPException(status_code=401, detail="Session invalide")
    
    auth_data = auth_response.json()
    email = auth_data.get("email")
    name = auth_data.get("name")
    picture = auth_data.get("picture")
    session_token = auth_data.get("session_token")
    
    # Find or create user
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user info
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    else:
        # Create new user (default to supermarche)
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "user_type": "supermarche",
            "company_name": name,
            "phone": None,
            "address": None,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
    
    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    user_response = {k: v for k, v in user.items() if k != "password"}
    return {"user": user_response}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    user_response = {k: v for k, v in user.items() if k not in ["password", "_id"]}
    return user_response

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Déconnexion réussie"}

@api_router.put("/auth/profile")
async def update_profile(request: Request, user: dict = Depends(get_current_user)):
    body = await request.json()
    allowed_fields = ["name", "phone", "company_name", "address", "user_type"]
    update_data = {k: v for k, v in body.items() if k in allowed_fields}
    
    if update_data:
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": update_data}
        )
    
    updated_user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0, "password": 0})
    return updated_user

# ===================== PRODUCTS ROUTES =====================

@api_router.post("/products", response_model=Product)
async def create_product(product: ProductCreate, user: dict = Depends(get_current_user)):
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Seuls les fournisseurs peuvent créer des produits")
    
    product_id = f"prod_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc).isoformat()
    
    product_doc = {
        "product_id": product_id,
        "supplier_id": user["user_id"],
        **product.model_dump(),
        "created_at": now,
        "updated_at": now
    }
    
    await db.products.insert_one(product_doc)
    # Remove _id added by MongoDB before creating response
    product_doc.pop("_id", None)
    return Product(**product_doc)

@api_router.get("/products")
async def get_products(
    supplier_id: Optional[str] = None,
    category: Optional[str] = None,
    search: Optional[str] = None
):
    query = {}
    if supplier_id:
        query["supplier_id"] = supplier_id
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    products = await db.products.find(query, {"_id": 0}).to_list(1000)
    return products

@api_router.get("/products/{product_id}")
async def get_product(product_id: str):
    product = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    return product

@api_router.put("/products/{product_id}")
async def update_product(product_id: str, product: ProductCreate, user: dict = Depends(get_current_user)):
    existing = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    
    if existing["supplier_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    update_data = {
        **product.model_dump(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.products.update_one({"product_id": product_id}, {"$set": update_data})
    updated = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    return updated

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, user: dict = Depends(get_current_user)):
    existing = await db.products.find_one({"product_id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    
    if existing["supplier_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    await db.products.delete_one({"product_id": product_id})
    return {"message": "Produit supprimé"}

@api_router.get("/categories")
async def get_categories():
    categories = await db.products.distinct("category")
    return categories

@api_router.get("/my-products")
async def get_my_products(user: dict = Depends(get_current_user)):
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    products = await db.products.find({"supplier_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    return products

# ===================== ORDERS ROUTES =====================

async def generate_order_number():
    today = datetime.now(timezone.utc).strftime("%Y%m%d")
    count = await db.orders.count_documents({"order_number": {"$regex": f"^CMD-{today}"}})
    return f"CMD-{today}-{str(count + 1).zfill(4)}"

async def send_order_to_n8n(order_data: dict):
    """Send order data to n8n webhook for Google Sheets integration"""
    if not N8N_WEBHOOK_URL:
        logger.info("N8N_WEBHOOK_URL not configured, skipping webhook")
        return
    
    try:
        # Prepare items as readable string
        items_str = "; ".join([
            f"{item['product_name']} x{item['quantity']} ({item['total']}€)"
            for item in order_data.get("items", [])
        ])
        
        payload = {
            "order_number": order_data.get("order_number"),
            "buyer_name": order_data.get("buyer_name"),
            "supplier_name": order_data.get("supplier_name"),
            "total_ht": order_data.get("total_ht"),
            "status": order_data.get("status"),
            "items": items_str,
            "items_count": len(order_data.get("items", [])),
            "notes": order_data.get("notes") or "",
            "created_at": order_data.get("created_at"),
            "event_type": "new_order"
        }
        
        async with httpx.AsyncClient(timeout=10.0) as client_http:
            response = await client_http.post(N8N_WEBHOOK_URL, json=payload)
            logger.info(f"n8n webhook response: {response.status_code}")
            return response.status_code == 200
    except Exception as e:
        logger.error(f"Error sending to n8n: {e}")
        return False

@api_router.post("/orders")
async def create_order(order: OrderCreate, user: dict = Depends(get_current_user)):
    if user["user_type"] != "supermarche":
        raise HTTPException(status_code=403, detail="Seuls les supermarchés peuvent passer des commandes")
    
    # Get supplier info
    supplier = await db.users.find_one({"user_id": order.supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Fournisseur non trouvé")
    
    # Build order items with product names
    order_items = []
    total_ht = 0
    
    for item in order.items:
        product = await db.products.find_one({"product_id": item.product_id}, {"_id": 0})
        if not product:
            raise HTTPException(status_code=404, detail=f"Produit {item.product_id} non trouvé")
        
        item_total = item.quantity * item.price_unit
        order_items.append({
            "product_id": item.product_id,
            "product_name": product["name"],
            "quantity": item.quantity,
            "price_unit": item.price_unit,
            "total": item_total
        })
        total_ht += item_total
    
    order_id = f"order_{uuid.uuid4().hex[:12]}"
    order_number = await generate_order_number()
    now = datetime.now(timezone.utc).isoformat()
    
    order_doc = {
        "order_id": order_id,
        "order_number": order_number,
        "buyer_id": user["user_id"],
        "buyer_name": user["company_name"],
        "supplier_id": order.supplier_id,
        "supplier_name": supplier["company_name"],
        "items": order_items,
        "total_ht": total_ht,
        "status": "en_attente",
        "notes": order.notes,
        "created_at": now,
        "updated_at": now
    }
    
    await db.orders.insert_one(order_doc)
    # Remove _id added by MongoDB before returning
    order_doc.pop("_id", None)
    
    # Send to n8n webhook (non-blocking)
    await send_order_to_n8n(order_doc)
    
    return order_doc

@api_router.get("/orders")
async def get_orders(user: dict = Depends(get_current_user)):
    if user["user_type"] == "fournisseur":
        query = {"supplier_id": user["user_id"]}
    else:
        query = {"buyer_id": user["user_id"]}
    
    orders = await db.orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return orders

@api_router.get("/orders/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Commande non trouvée")
    
    # Check access
    if order["buyer_id"] != user["user_id"] and order["supplier_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    return order

@api_router.put("/orders/{order_id}/status")
async def update_order_status(order_id: str, request: Request, user: dict = Depends(get_current_user)):
    body = await request.json()
    new_status = body.get("status")
    
    if new_status not in ["en_attente", "confirmee", "livree", "annulee"]:
        raise HTTPException(status_code=400, detail="Statut invalide")
    
    order = await db.orders.find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Commande non trouvée")
    
    # Only supplier can update status (except cancel)
    if new_status != "annulee" and order["supplier_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    # Buyer can only cancel
    if new_status == "annulee" and order["buyer_id"] != user["user_id"] and order["supplier_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    await db.orders.update_one(
        {"order_id": order_id},
        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    updated = await db.orders.find_one({"order_id": order_id}, {"_id": 0})
    return updated

# ===================== DASHBOARD / STATS =====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user: dict = Depends(get_current_user)):
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    supplier_id = user["user_id"]
    
    # Get all orders for this supplier
    orders = await db.orders.find({"supplier_id": supplier_id}, {"_id": 0}).to_list(1000)
    
    # Calculate stats
    total_ca = sum(o["total_ht"] for o in orders if o["status"] != "annulee")
    orders_pending = len([o for o in orders if o["status"] == "en_attente"])
    orders_confirmed = len([o for o in orders if o["status"] == "confirmee"])
    orders_delivered = len([o for o in orders if o["status"] == "livree"])
    
    # Today's stats
    today = datetime.now(timezone.utc).date().isoformat()
    today_orders = [o for o in orders if o["created_at"][:10] == today]
    ca_today = sum(o["total_ht"] for o in today_orders if o["status"] != "annulee")
    
    # This week
    week_start = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    week_orders = [o for o in orders if o["created_at"] >= week_start]
    ca_week = sum(o["total_ht"] for o in week_orders if o["status"] != "annulee")
    
    # This month
    month_start = datetime.now(timezone.utc).replace(day=1).isoformat()
    month_orders = [o for o in orders if o["created_at"] >= month_start]
    ca_month = sum(o["total_ht"] for o in month_orders if o["status"] != "annulee")
    
    # Top products
    product_sales = {}
    for order in orders:
        if order["status"] != "annulee":
            for item in order["items"]:
                pid = item["product_id"]
                if pid not in product_sales:
                    product_sales[pid] = {"name": item["product_name"], "quantity": 0, "revenue": 0}
                product_sales[pid]["quantity"] += item["quantity"]
                product_sales[pid]["revenue"] += item["total"]
    
    top_products = sorted(product_sales.values(), key=lambda x: x["revenue"], reverse=True)[:5]
    
    # Active clients
    active_clients = len(set(o["buyer_id"] for o in orders))
    
    return {
        "total_ca": total_ca,
        "ca_today": ca_today,
        "ca_week": ca_week,
        "ca_month": ca_month,
        "orders_pending": orders_pending,
        "orders_confirmed": orders_confirmed,
        "orders_delivered": orders_delivered,
        "orders_total": len(orders),
        "top_products": top_products,
        "active_clients": active_clients
    }

@api_router.get("/dashboard/clients")
async def get_clients(user: dict = Depends(get_current_user)):
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    # Get unique buyers from orders
    orders = await db.orders.find({"supplier_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    
    client_stats = {}
    for order in orders:
        buyer_id = order["buyer_id"]
        if buyer_id not in client_stats:
            client_stats[buyer_id] = {
                "buyer_id": buyer_id,
                "buyer_name": order["buyer_name"],
                "orders_count": 0,
                "total_spent": 0,
                "last_order": order["created_at"]
            }
        client_stats[buyer_id]["orders_count"] += 1
        if order["status"] != "annulee":
            client_stats[buyer_id]["total_spent"] += order["total_ht"]
        if order["created_at"] > client_stats[buyer_id]["last_order"]:
            client_stats[buyer_id]["last_order"] = order["created_at"]
    
    return list(client_stats.values())

# ===================== SUPPLIERS LIST =====================

@api_router.get("/suppliers")
async def get_suppliers():
    suppliers = await db.users.find(
        {"user_type": "fournisseur"},
        {"_id": 0, "password": 0}
    ).to_list(1000)
    return suppliers

# ===================== EXPORT (n8n Integration) =====================

@api_router.post("/export/google-sheets")
async def export_to_google_sheets(user: dict = Depends(get_current_user)):
    """Export orders to Google Sheets via n8n webhook"""
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    # Get orders
    orders = await db.orders.find({"supplier_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    
    # Send each order to n8n for Google Sheets
    exported_count = 0
    if N8N_WEBHOOK_URL:
        for order in orders:
            try:
                items_str = "; ".join([
                    f"{item['product_name']} x{item['quantity']} ({item['total']}€)"
                    for item in order.get("items", [])
                ])
                
                payload = {
                    "order_number": order.get("order_number"),
                    "buyer_name": order.get("buyer_name"),
                    "supplier_name": order.get("supplier_name"),
                    "total_ht": order.get("total_ht"),
                    "status": order.get("status"),
                    "items": items_str,
                    "items_count": len(order.get("items", [])),
                    "notes": order.get("notes") or "",
                    "created_at": order.get("created_at"),
                    "event_type": "export_batch"
                }
                
                async with httpx.AsyncClient(timeout=10.0) as client_http:
                    response = await client_http.post(N8N_WEBHOOK_URL, json=payload)
                    if response.status_code == 200:
                        exported_count += 1
            except Exception as e:
                logger.error(f"Error exporting order {order.get('order_number')}: {e}")
    
    export_data = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "orders_count": len(orders),
        "exported_count": exported_count,
        "webhook_configured": bool(N8N_WEBHOOK_URL),
        "status": "success" if exported_count > 0 or not N8N_WEBHOOK_URL else "partial",
        "message": f"{exported_count} commande(s) envoyée(s) vers Google Sheets via n8n." if N8N_WEBHOOK_URL else "Webhook n8n non configuré."
    }
    
    return export_data

# ===================== PREDICTIONS =====================

@api_router.post("/predictions/webhook")
async def receive_prediction_webhook(request: Request):
    """Webhook to receive predictions from n8n AI analysis"""
    try:
        data = await request.json()
        
        # Validate required fields
        supplier_id = data.get("supplier_id")
        if not supplier_id:
            raise HTTPException(status_code=400, detail="supplier_id requis")
        
        prediction_id = f"pred_{uuid.uuid4().hex[:12]}"
        now = datetime.now(timezone.utc).isoformat()
        
        prediction_doc = {
            "prediction_id": prediction_id,
            "supplier_id": supplier_id,
            "period": data.get("period", "week"),
            "start_date": data.get("start_date", now[:10]),
            "end_date": data.get("end_date", now[:10]),
            "predicted_ca": float(data.get("predicted_ca", 0)),
            "predicted_orders": int(data.get("predicted_orders", 0)),
            "top_products": data.get("top_products", []),
            "alerts": data.get("alerts", []),
            "trends": data.get("trends", []),
            "confidence_score": float(data.get("confidence_score", 0.7)),
            "ai_insights": data.get("ai_insights"),
            "created_at": now
        }
        
        await db.predictions.insert_one(prediction_doc)
        prediction_doc.pop("_id", None)
        
        logger.info(f"Prediction received for supplier {supplier_id}: {prediction_id}")
        return {"status": "success", "prediction_id": prediction_id}
    
    except Exception as e:
        logger.error(f"Error receiving prediction: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/predictions")
async def get_predictions(user: dict = Depends(get_current_user)):
    """Get predictions for the current supplier"""
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    predictions = await db.predictions.find(
        {"supplier_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    return predictions

@api_router.get("/predictions/latest")
async def get_latest_prediction(user: dict = Depends(get_current_user)):
    """Get the latest prediction for the current supplier"""
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    prediction = await db.predictions.find_one(
        {"supplier_id": user["user_id"]},
        {"_id": 0},
        sort=[("created_at", -1)]
    )
    
    if not prediction:
        # Return default/empty prediction
        return {
            "prediction_id": None,
            "period": "week",
            "predicted_ca": 0,
            "predicted_orders": 0,
            "top_products": [],
            "alerts": [],
            "trends": [],
            "confidence_score": 0,
            "ai_insights": "Aucune prédiction disponible. Configurez le workflow n8n pour générer des prédictions.",
            "created_at": None
        }
    
    return prediction

@api_router.get("/predictions/history")
async def get_prediction_history(
    user: dict = Depends(get_current_user),
    limit: int = 10
):
    """Get prediction history with actual vs predicted comparison"""
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    predictions = await db.predictions.find(
        {"supplier_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    # Get actual orders for comparison
    orders = await db.orders.find(
        {"supplier_id": user["user_id"], "status": {"$ne": "annulee"}},
        {"_id": 0}
    ).to_list(1000)
    
    # Calculate actual CA per week for comparison
    weekly_actual = {}
    for order in orders:
        week = order["created_at"][:10]  # Just date for simplicity
        if week not in weekly_actual:
            weekly_actual[week] = {"ca": 0, "orders": 0}
        weekly_actual[week]["ca"] += order["total_ht"]
        weekly_actual[week]["orders"] += 1
    
    return {
        "predictions": predictions,
        "actuals": weekly_actual
    }

@api_router.post("/predictions/generate")
async def generate_predictions_with_ai(user: dict = Depends(get_current_user)):
    """Generate predictions using OpenAI GPT based on order history"""
    if user["user_type"] != "fournisseur":
        raise HTTPException(status_code=403, detail="Réservé aux fournisseurs")
    
    if not openai_client:
        raise HTTPException(status_code=503, detail="OpenAI non configuré")
    
    try:
        # Get order history for this supplier
        orders = await db.orders.find(
            {"supplier_id": user["user_id"], "status": {"$ne": "annulee"}},
            {"_id": 0}
        ).sort("created_at", -1).to_list(200)
        
        if len(orders) < 3:
            raise HTTPException(status_code=400, detail="Pas assez de données (minimum 3 commandes)")
        
        # Prepare data summary for GPT
        total_ca = sum(o["total_ht"] for o in orders)
        unique_clients = len(set(o["buyer_id"] for o in orders))
        
        # Product stats
        product_stats = {}
        for order in orders:
            for item in order.get("items", []):
                name = item["product_name"]
                if name not in product_stats:
                    product_stats[name] = {"qty": 0, "revenue": 0}
                product_stats[name]["qty"] += item["quantity"]
                product_stats[name]["revenue"] += item["total"]
        
        top_products = sorted(product_stats.items(), key=lambda x: x[1]["revenue"], reverse=True)[:5]
        
        # Daily CA for trend analysis
        daily_ca = {}
        for order in orders:
            date = order["created_at"][:10]
            daily_ca[date] = daily_ca.get(date, 0) + order["total_ht"]
        
        # Build prompt
        data_summary = f"""
Données de ventes pour {user.get('company_name', 'le fournisseur')}:
- Commandes totales: {len(orders)}
- CA total: {total_ca:.2f}€
- Clients uniques: {unique_clients}
- Valeur moyenne commande: {total_ca/len(orders):.2f}€
- Top 5 produits: {json.dumps([{"name": p[0], "qty": p[1]["qty"], "revenue": p[1]["revenue"]} for p in top_products], ensure_ascii=False)}
- CA par jour (derniers jours): {json.dumps(dict(list(daily_ca.items())[-14:]), ensure_ascii=False)}
"""
        
        # Call GPT
        response = await openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": """Tu es un analyste de données expert pour un grossiste alimentaire ethnique en France (halal, afro, asiatique). 
Tu analyses les données de ventes et génères des prédictions précises.
Réponds UNIQUEMENT avec un JSON valide, sans markdown, sans backticks."""
                },
                {
                    "role": "user",
                    "content": f"""{data_summary}

Génère une prédiction pour la SEMAINE PROCHAINE. Réponds avec ce JSON exact:
{{
  "predicted_ca": [nombre estimé],
  "predicted_orders": [nombre estimé],
  "top_products": [{{"name": "nom", "predicted_qty": nombre, "confidence": 0.XX}}, ...],
  "alerts": [{{"type": "high_demand|low_stock|seasonal", "product": "nom", "message": "description"}}, ...],
  "trends": [{{"category": "catégorie", "trend": "up|down|stable", "percentage": nombre}}, ...],
  "confidence_score": 0.XX,
  "ai_insights": "Ton analyse détaillée en 2-3 phrases en français"
}}"""
                }
            ],
            temperature=0.7,
            max_tokens=1000
        )
        
        # Parse GPT response
        gpt_response = response.choices[0].message.content.strip()
        
        # Clean response (remove markdown if present)
        if gpt_response.startswith("```"):
            gpt_response = gpt_response.split("```")[1]
            if gpt_response.startswith("json"):
                gpt_response = gpt_response[4:]
        gpt_response = gpt_response.strip()
        
        try:
            prediction_data = json.loads(gpt_response)
        except json.JSONDecodeError as e:
            logger.error(f"GPT response parse error: {e}, response: {gpt_response}")
            # Fallback prediction
            prediction_data = {
                "predicted_ca": total_ca / len(orders) * 7,
                "predicted_orders": len(orders) // 4,
                "top_products": [{"name": p[0], "predicted_qty": p[1]["qty"] // 4, "confidence": 0.7} for p in top_products[:3]],
                "alerts": [],
                "trends": [{"category": "Général", "trend": "stable", "percentage": 0}],
                "confidence_score": 0.6,
                "ai_insights": "Prédiction basée sur la moyenne historique. Plus de données amélioreront la précision."
            }
        
        # Save prediction to database
        prediction_id = f"pred_{uuid.uuid4().hex[:12]}"
        now = datetime.now(timezone.utc)
        next_week = now + timedelta(days=7)
        
        prediction_doc = {
            "prediction_id": prediction_id,
            "supplier_id": user["user_id"],
            "period": "week",
            "start_date": now.strftime("%Y-%m-%d"),
            "end_date": next_week.strftime("%Y-%m-%d"),
            "predicted_ca": float(prediction_data.get("predicted_ca", 0)),
            "predicted_orders": int(prediction_data.get("predicted_orders", 0)),
            "top_products": prediction_data.get("top_products", []),
            "alerts": prediction_data.get("alerts", []),
            "trends": prediction_data.get("trends", []),
            "confidence_score": float(prediction_data.get("confidence_score", 0.7)),
            "ai_insights": prediction_data.get("ai_insights", ""),
            "created_at": now.isoformat()
        }
        
        await db.predictions.insert_one(prediction_doc)
        prediction_doc.pop("_id", None)
        
        logger.info(f"AI Prediction generated for {user['user_id']}: {prediction_id}")
        
        return {
            "status": "success",
            "message": "Prédictions générées avec succès!",
            "prediction": prediction_doc
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating AI predictions: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur lors de la génération: {str(e)}")

# ===================== HEALTH CHECK =====================

@api_router.get("/")
async def root():
    return {"message": "Fresh B2B API - Bienvenue!", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
