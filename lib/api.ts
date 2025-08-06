const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface ApiResponse<T = any> {
  data?: T;
  message?: string;
  error?: string;
}

class ApiClient {
  private baseURL: string;
  private token: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    
    // Get token from localStorage if available
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('token');
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('token', token);
      } else {
        localStorage.removeItem('token');
      }
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'An error occurred');
      }

      return { data };
    } catch (error) {
      console.error('API request failed:', error);
      return { error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  // Auth endpoints
  async register(userData: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
    preferred_language?: string;
  }) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(credentials: { email: string; password: string }) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    
    if (response.data?.token) {
      this.setToken(response.data.token);
    }
    
    return response;
  }

  async logout() {
    this.setToken(null);
  }

  async getProfile() {
    return this.request('/auth/profile');
  }

  async updateProfile(profileData: any) {
    return this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async changePassword(passwordData: {
    current_password: string;
    new_password: string;
  }) {
    return this.request('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify(passwordData),
    });
  }

  // Routes endpoints
  async getRoutes(params?: { origin?: string; destination?: string }) {
    const queryString = params ? new URLSearchParams(params).toString() : '';
    return this.request(`/routes${queryString ? `?${queryString}` : ''}`);
  }

  async getPopularRoutes() {
    return this.request('/routes/popular');
  }

  async getRoute(id: string) {
    return this.request(`/routes/${id}`);
  }

  // Booking endpoints
  async searchTrips(params: {
    origin: string;
    destination: string;
    date: string;
    passengers?: number;
  }) {
    const queryString = new URLSearchParams(params as any).toString();
    return this.request(`/bookings/search?${queryString}`);
  }

  async getTripDetails(tripId: string) {
    return this.request(`/bookings/trips/${tripId}`);
  }

  async createBooking(bookingData: {
    trip_id: string;
    passenger_name: string;
    passenger_phone: string;
    passenger_email?: string;
    seat_numbers: string[];
    promo_code?: string;
    special_requests?: string;
  }) {
    return this.request('/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  }

  async getBooking(reference: string) {
    return this.request(`/bookings/${reference}`);
  }

  async getUserBookings(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return this.request(`/bookings/user/history${queryString ? `?${queryString}` : ''}`);
  }

  async cancelBooking(reference: string, reason?: string) {
    return this.request(`/bookings/${reference}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  }

  // Payment endpoints
  async initiatePayment(paymentData: {
    booking_id: string;
    phone_number: string;
    amount: number;
  }) {
    return this.request('/payments/mpesa/initiate', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  }

  async getPaymentStatus(transactionId: string) {
    return this.request(`/payments/status/${transactionId}`);
  }

  // Admin endpoints
  async getDashboardStats() {
    return this.request('/admin/dashboard/stats');
  }

  async getAdminBookings(params?: {
    status?: string;
    route_id?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return this.request(`/admin/bookings${queryString ? `?${queryString}` : ''}`);
  }

  async updateBookingStatus(bookingId: string, status: string, notes?: string) {
    return this.request(`/admin/bookings/${bookingId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, notes }),
    });
  }

  // Bus management
  async getBuses(params?: {
    status?: string;
    bus_type?: string;
    page?: number;
    limit?: number;
  }) {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return this.request(`/buses${queryString ? `?${queryString}` : ''}`);
  }

  async getBus(id: string) {
    return this.request(`/buses/${id}`);
  }

  async createBus(busData: any) {
    return this.request('/buses', {
      method: 'POST',
      body: JSON.stringify(busData),
    });
  }

  async updateBus(id: string, busData: any) {
    return this.request(`/buses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(busData),
    });
  }

  // Route management
  async createRoute(routeData: any) {
    return this.request('/routes', {
      method: 'POST',
      body: JSON.stringify(routeData),
    });
  }

  async updateRoute(id: string, routeData: any) {
    return this.request(`/routes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(routeData),
    });
  }

  async deleteRoute(id: string) {
    return this.request(`/routes/${id}`, {
      method: 'DELETE',
    });
  }

  // User management (Admin only)
  async getUsers(params?: {
    role?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return this.request(`/users${queryString ? `?${queryString}` : ''}`);
  }

  async getUser(id: string) {
    return this.request(`/users/${id}`);
  }

  async createUser(userData: any) {
    return this.request('/users', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async updateUser(id: string, userData: any) {
    return this.request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  }

  async deleteUser(id: string) {
    return this.request(`/users/${id}`, {
      method: 'DELETE',
    });
  }

  async changeUserPassword(id: string, newPassword: string) {
    return this.request(`/users/${id}/password`, {
      method: 'PUT',
      body: JSON.stringify({ new_password: newPassword }),
    });
  }

  // Schedule management
  async getSchedules(params?: any) {
    const queryString = params ? new URLSearchParams(params).toString() : '';
    return this.request(`/schedules${queryString ? `?${queryString}` : ''}`);
  }

  async createSchedule(scheduleData: any) {
    return this.request('/schedules', {
      method: 'POST',
      body: JSON.stringify(scheduleData),
    });
  }

  async updateSchedule(id: string, scheduleData: any) {
    return this.request(`/schedules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(scheduleData),
    });
  }

  async deleteSchedule(id: string) {
    return this.request(`/schedules/${id}`, {
      method: 'DELETE',
    });
  }

  // Trip management
  async getTrips(params?: any) {
    const queryString = params ? new URLSearchParams(params).toString() : '';
    return this.request(`/trips${queryString ? `?${queryString}` : ''}`);
  }

  async generateTrips(tripData: any) {
    return this.request('/trips/generate', {
      method: 'POST',
      body: JSON.stringify(tripData),
    });
  }

  async updateTripStatus(tripId: string, status: string, notes?: string) {
    return this.request(`/driver/trip/${tripId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, notes }),
    });
  }

  // Driver/Conductor endpoints
  async getTodayManifest() {
    return this.request('/driver/manifest/today');
  }

  async getTripPassengers(tripId: string) {
    return this.request(`/driver/trip/${tripId}/passengers`);
  }

  async checkInPassenger(bookingId: string, checkedIn: boolean) {
    return this.request(`/driver/passenger/${bookingId}/checkin`, {
      method: 'PUT',
      body: JSON.stringify({ checked_in: checkedIn }),
    });
  }
  // Notifications
  async getNotifications(params?: {
    page?: number;
    limit?: number;
    unread_only?: boolean;
  }) {
    const queryString = params ? new URLSearchParams(params as any).toString() : '';
    return this.request(`/notifications${queryString ? `?${queryString}` : ''}`);
  }

  async markNotificationRead(id: string) {
    return this.request(`/notifications/${id}/read`, {
      method: 'PUT',
    });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/mark-all-read', {
      method: 'PUT',
    });
  }
}

export const api = new ApiClient(API_BASE_URL);
export default api;