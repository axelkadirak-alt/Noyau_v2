#!/usr/bin/env python3
"""
Backend API Testing for Fresh B2B Application
Tests all major endpoints: auth, products, orders, dashboard stats
"""
import requests
import sys
import json
from datetime import datetime, timezone

class FreshB2BAPITester:
    def __init__(self, base_url="https://halal-supply.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.user_type = None
        self.tests_run = 0
        self.tests_passed = 0
        
        # Test data
        self.test_user_supplier = {
            "email": f"test_supplier_{datetime.now().strftime('%H%M%S')}@test.com",
            "password": "TestPass123!",
            "name": "Test Fournisseur",
            "phone": "0612345678",
            "company_name": "Test Supply Co",
            "address": "123 Test Street, Paris",
            "user_type": "fournisseur"
        }
        
        self.test_user_buyer = {
            "email": f"test_buyer_{datetime.now().strftime('%H%M%S')}@test.com",
            "password": "TestPass123!",
            "name": "Test Supermarché",
            "phone": "0687654321",
            "company_name": "Test Market SARL",
            "address": "456 Market Avenue, Lyon",
            "user_type": "supermarche"
        }
        
        self.test_product = {
            "name": "Test Product - Riz Basmati",
            "category": "Céréales",
            "price_ht": 25.50,
            "price_promo": 22.00,
            "stock": 100,
            "moq": 5,
            "origin": "Inde",
            "description": "Riz basmati de qualité premium",
            "photo_url": "https://images.unsplash.com/photo-1586201375761-83865001e31c"
        }

    def print_test_result(self, test_name, success, details=""):
        """Print test result with formatting"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}")
        else:
            print(f"❌ {test_name} - {details}")

    def make_request(self, method, endpoint, data=None, auth_required=True):
        """Make HTTP request with common error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if auth_required and self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            
            return response
        except Exception as e:
            print(f"Request error: {str(e)}")
            return None

    def test_health_check(self):
        """Test API health endpoints"""
        print("\n🔍 Testing Health Endpoints...")
        
        # Test root endpoint
        response = self.make_request('GET', '', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Root endpoint (/api/)", success, 
                             f"Status: {response.status_code if response else 'No response'}")
        
        # Test health endpoint
        response = self.make_request('GET', 'health', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Health check (/api/health)", success,
                             f"Status: {response.status_code if response else 'No response'}")

    def test_user_registration(self):
        """Test user registration (supplier)"""
        print("\n🔍 Testing User Registration...")
        
        response = self.make_request('POST', 'auth/register', self.test_user_supplier, auth_required=False)
        
        if response and response.status_code == 200:
            try:
                data = response.json()
                if 'token' in data and 'user' in data:
                    self.token = data['token']
                    self.user_id = data['user']['user_id']
                    self.user_type = data['user']['user_type']
                    self.print_test_result("Supplier registration", True)
                else:
                    self.print_test_result("Supplier registration", False, "Missing token or user in response")
            except:
                self.print_test_result("Supplier registration", False, "Invalid JSON response")
        else:
            error_detail = ""
            if response:
                try:
                    error_detail = response.json().get('detail', f"Status {response.status_code}")
                except:
                    error_detail = f"Status {response.status_code}"
            self.print_test_result("Supplier registration", False, error_detail)

    def test_user_login(self):
        """Test user login"""
        print("\n🔍 Testing User Login...")
        
        login_data = {
            "email": self.test_user_supplier["email"],
            "password": self.test_user_supplier["password"]
        }
        
        response = self.make_request('POST', 'auth/login', login_data, auth_required=False)
        
        if response and response.status_code == 200:
            try:
                data = response.json()
                if 'token' in data and 'user' in data:
                    self.print_test_result("User login", True)
                else:
                    self.print_test_result("User login", False, "Missing token or user in response")
            except:
                self.print_test_result("User login", False, "Invalid JSON response")
        else:
            error_detail = ""
            if response:
                try:
                    error_detail = response.json().get('detail', f"Status {response.status_code}")
                except:
                    error_detail = f"Status {response.status_code}"
            self.print_test_result("User login", False, error_detail)

    def test_get_current_user(self):
        """Test getting current user info"""
        print("\n🔍 Testing Get Current User...")
        
        response = self.make_request('GET', 'auth/me')
        success = response and response.status_code == 200
        
        if success:
            try:
                user_data = response.json()
                if 'user_id' in user_data:
                    self.print_test_result("Get current user (/api/auth/me)", True)
                else:
                    self.print_test_result("Get current user (/api/auth/me)", False, "Missing user_id")
            except:
                self.print_test_result("Get current user (/api/auth/me)", False, "Invalid JSON")
        else:
            error_detail = f"Status: {response.status_code if response else 'No response'}"
            self.print_test_result("Get current user (/api/auth/me)", False, error_detail)

    def test_products_crud(self):
        """Test product CRUD operations"""
        print("\n🔍 Testing Products CRUD...")
        
        # Create product (requires fournisseur user)
        if self.user_type != "fournisseur":
            self.print_test_result("Product CRUD (skip - not supplier)", True, "Current user is not supplier")
            return
        
        # CREATE product
        response = self.make_request('POST', 'products', self.test_product)
        product_id = None
        
        if response and response.status_code == 200:
            try:
                product = response.json()
                product_id = product.get('product_id')
                self.print_test_result("Create product", bool(product_id))
            except:
                self.print_test_result("Create product", False, "Invalid JSON response")
        else:
            error_detail = f"Status: {response.status_code if response else 'No response'}"
            self.print_test_result("Create product", False, error_detail)
        
        if not product_id:
            return
        
        # READ product
        response = self.make_request('GET', f'products/{product_id}', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Get single product", success,
                             f"Status: {response.status_code if response else 'No response'}")
        
        # READ all products
        response = self.make_request('GET', 'products', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Get all products", success,
                             f"Status: {response.status_code if response else 'No response'}")
        
        # UPDATE product
        update_data = {**self.test_product, "price_ht": 30.00}
        response = self.make_request('PUT', f'products/{product_id}', update_data)
        success = response and response.status_code == 200
        self.print_test_result("Update product", success,
                             f"Status: {response.status_code if response else 'No response'}")
        
        # DELETE product
        response = self.make_request('DELETE', f'products/{product_id}')
        success = response and response.status_code == 200
        self.print_test_result("Delete product", success,
                             f"Status: {response.status_code if response else 'No response'}")

    def test_orders_flow(self):
        """Test orders creation and management"""
        print("\n🔍 Testing Orders Flow...")
        
        # This requires both supplier and buyer, simplified test
        if self.user_type != "fournisseur":
            self.print_test_result("Orders flow (skip - not supplier)", True, "Current user is not supplier")
            return
        
        # Test GET orders (should work for authenticated user)
        response = self.make_request('GET', 'orders')
        success = response and response.status_code == 200
        self.print_test_result("Get orders list", success,
                             f"Status: {response.status_code if response else 'No response'}")

    def test_dashboard_stats(self):
        """Test dashboard stats (fournisseur only)"""
        print("\n🔍 Testing Dashboard Stats...")
        
        if self.user_type != "fournisseur":
            self.print_test_result("Dashboard stats (skip - not supplier)", True, "Current user is not supplier")
            return
        
        response = self.make_request('GET', 'dashboard/stats')
        success = response and response.status_code == 200
        
        if success:
            try:
                stats = response.json()
                required_fields = ['total_ca', 'orders_pending', 'orders_confirmed', 'orders_delivered']
                has_fields = all(field in stats for field in required_fields)
                self.print_test_result("Dashboard stats", has_fields,
                                     f"Missing required fields" if not has_fields else "")
            except:
                self.print_test_result("Dashboard stats", False, "Invalid JSON response")
        else:
            error_detail = f"Status: {response.status_code if response else 'No response'}"
            self.print_test_result("Dashboard stats", False, error_detail)

    def test_suppliers_list(self):
        """Test suppliers listing"""
        print("\n🔍 Testing Suppliers List...")
        
        response = self.make_request('GET', 'suppliers', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Get suppliers list", success,
                             f"Status: {response.status_code if response else 'No response'}")

    def test_categories(self):
        """Test categories endpoint"""
        print("\n🔍 Testing Categories...")
        
        response = self.make_request('GET', 'categories', auth_required=False)
        success = response and response.status_code == 200
        self.print_test_result("Get categories", success,
                             f"Status: {response.status_code if response else 'No response'}")

    def test_export_mock(self):
        """Test Google Sheets export (mocked)"""
        print("\n🔍 Testing Google Sheets Export...")
        
        if self.user_type != "fournisseur":
            self.print_test_result("Google Sheets export (skip - not supplier)", True, "Current user is not supplier")
            return
        
        response = self.make_request('POST', 'export/google-sheets', {})
        success = response and response.status_code == 200
        
        if success:
            try:
                export_data = response.json()
                has_mock_fields = 'status' in export_data and 'message' in export_data
                self.print_test_result("Google Sheets export (MOCKED)", has_mock_fields)
            except:
                self.print_test_result("Google Sheets export (MOCKED)", False, "Invalid JSON response")
        else:
            error_detail = f"Status: {response.status_code if response else 'No response'}"
            self.print_test_result("Google Sheets export (MOCKED)", False, error_detail)

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Fresh B2B Backend API Tests")
        print(f"🌐 Testing against: {self.api_url}")
        print("=" * 60)
        
        try:
            # Basic health checks
            self.test_health_check()
            
            # Authentication flow
            self.test_user_registration()
            if not self.token:
                print("❌ Cannot continue without authentication token")
                return False
            
            self.test_user_login()
            self.test_get_current_user()
            
            # Core functionality
            self.test_products_crud()
            self.test_orders_flow()
            self.test_dashboard_stats()
            
            # Supporting endpoints
            self.test_suppliers_list()
            self.test_categories()
            self.test_export_mock()
            
        except Exception as e:
            print(f"💥 Test execution error: {str(e)}")
            return False
        
        # Final results
        print("\n" + "=" * 60)
        print(f"📊 TEST RESULTS: {self.tests_passed}/{self.tests_run} tests passed")
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if success_rate >= 80:
            print("✅ Backend API tests PASSED")
            return True
        else:
            print("❌ Backend API tests FAILED")
            return False

def main():
    """Main test execution"""
    tester = FreshB2BAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())