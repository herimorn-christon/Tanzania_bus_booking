const pool = require('../config/database');

const createTables = async () => {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Setting up database tables...');
    
    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(20) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'passenger' CHECK (role IN ('passenger', 'admin', 'agent', 'driver', 'conductor')),
        is_verified BOOLEAN DEFAULT false,
        verification_token VARCHAR(255),
        reset_token VARCHAR(255),
        reset_token_expires TIMESTAMP,
        preferred_language VARCHAR(5) DEFAULT 'en',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Routes table
    await client.query(`
      CREATE TABLE IF NOT EXISTS routes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        route_name VARCHAR(255) NOT NULL,
        origin VARCHAR(100) NOT NULL,
        destination VARCHAR(100) NOT NULL,
        distance_km DECIMAL(8,2) NOT NULL,
        estimated_duration_hours DECIMAL(4,2) NOT NULL,
        base_fare DECIMAL(10,2) NOT NULL,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Route stages table (intermediate stops)
    await client.query(`
      CREATE TABLE IF NOT EXISTS route_stages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        route_id UUID REFERENCES routes(id) ON DELETE CASCADE,
        stage_name VARCHAR(100) NOT NULL,
        stage_order INTEGER NOT NULL,
        distance_from_origin DECIMAL(8,2) NOT NULL,
        duration_from_origin_hours DECIMAL(4,2) NOT NULL,
        fare_from_origin DECIMAL(10,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Buses table
    await client.query(`
      CREATE TABLE IF NOT EXISTS buses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bus_number VARCHAR(50) UNIQUE NOT NULL,
        plate_number VARCHAR(20) UNIQUE NOT NULL,
        bus_type VARCHAR(20) DEFAULT 'normal' CHECK (bus_type IN ('normal', 'executive', 'luxury')),
        capacity INTEGER NOT NULL,
        amenities JSONB DEFAULT '{}',
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'retired')),
        last_service_date DATE,
        next_service_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seat layout table
    await client.query(`
      CREATE TABLE IF NOT EXISTS seats (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bus_id UUID REFERENCES buses(id) ON DELETE CASCADE,
        seat_number VARCHAR(10) NOT NULL,
        row_number INTEGER NOT NULL,
        column_number INTEGER NOT NULL,
        seat_type VARCHAR(20) DEFAULT 'standard' CHECK (seat_type IN ('standard', 'premium', 'vip')),
        is_available BOOLEAN DEFAULT true,
        UNIQUE(bus_id, seat_number)
      )
    `);

    // Schedules table (bus assignments to routes)
    await client.query(`
      CREATE TABLE IF NOT EXISTS schedules (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        route_id UUID REFERENCES routes(id) ON DELETE CASCADE,
        bus_id UUID REFERENCES buses(id) ON DELETE CASCADE,
        departure_time TIME NOT NULL,
        arrival_time TIME NOT NULL,
        days_of_week INTEGER[] NOT NULL, -- [1,2,3,4,5,6,7] for Mon-Sun
        effective_from DATE NOT NULL,
        effective_until DATE,
        fare_modifier DECIMAL(5,2) DEFAULT 1.00, -- multiplier for base fare
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Trips table (specific schedule instances)
    await client.query(`
      CREATE TABLE IF NOT EXISTS trips (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        schedule_id UUID REFERENCES schedules(id) ON DELETE CASCADE,
        trip_date DATE NOT NULL,
        departure_datetime TIMESTAMP NOT NULL,
        arrival_datetime TIMESTAMP NOT NULL,
        actual_departure TIMESTAMP,
        actual_arrival TIMESTAMP,
        available_seats INTEGER NOT NULL,
        total_fare DECIMAL(10,2) NOT NULL,
        status VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'boarding', 'departed', 'arrived', 'cancelled')),
        driver_id UUID REFERENCES users(id),
        conductor_id UUID REFERENCES users(id),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(schedule_id, trip_date)
      )
    `);

    // Bookings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        booking_reference VARCHAR(20) UNIQUE NOT NULL,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        trip_id UUID REFERENCES trips(id) ON DELETE CASCADE,
        passenger_name VARCHAR(200) NOT NULL,
        passenger_phone VARCHAR(20) NOT NULL,
        passenger_email VARCHAR(255),
        seat_numbers TEXT[] NOT NULL,
        total_amount DECIMAL(10,2) NOT NULL,
        booking_status VARCHAR(20) DEFAULT 'pending' CHECK (booking_status IN ('pending', 'confirmed', 'cancelled', 'refunded', 'completed')),
        payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
        payment_method VARCHAR(20),
        promo_code VARCHAR(20),
        discount_amount DECIMAL(10,2) DEFAULT 0,
        booking_source VARCHAR(20) DEFAULT 'online' CHECK (booking_source IN ('online', 'agent', 'walk-in')),
        special_requests TEXT,
        checked_in BOOLEAN DEFAULT false,
        check_in_time TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Payments table
    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
        transaction_id VARCHAR(100) UNIQUE NOT NULL,
        payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('mpesa', 'tigo-pesa', 'airtel-money', 'bank', 'cash')),
        amount DECIMAL(10,2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'TZS',
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled', 'refunded')),
        external_reference VARCHAR(100),
        payment_gateway_response JSONB,
        paid_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Mobile money transactions table
    await client.query(`
      CREATE TABLE IF NOT EXISTS mobile_money_transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
        phone_number VARCHAR(20) NOT NULL,
        provider VARCHAR(20) NOT NULL CHECK (provider IN ('mpesa', 'tigo-pesa', 'airtel-money')),
        checkout_request_id VARCHAR(100),
        merchant_request_id VARCHAR(100),
        mpesa_receipt_number VARCHAR(100),
        transaction_date TIMESTAMP,
        result_code INTEGER,
        result_description TEXT,
        callback_data JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Promo codes table
    await client.query(`
      CREATE TABLE IF NOT EXISTS promo_codes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(20) UNIQUE NOT NULL,
        description TEXT,
        discount_type VARCHAR(10) CHECK (discount_type IN ('percentage', 'fixed')),
        discount_value DECIMAL(10,2) NOT NULL,
        min_booking_amount DECIMAL(10,2) DEFAULT 0,
        max_discount_amount DECIMAL(10,2),
        usage_limit INTEGER,
        used_count INTEGER DEFAULT 0,
        valid_from DATE NOT NULL,
        valid_until DATE NOT NULL,
        applicable_routes UUID[], -- array of route IDs
        is_active BOOLEAN DEFAULT true,
        created_by UUID REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Notifications table
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(20) DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
        is_read BOOLEAN DEFAULT false,
        action_url VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // System logs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        level VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        meta JSONB,
        user_id UUID REFERENCES users(id),
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes for better performance
    await client.query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_trips_date ON trips(trip_date)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_bookings_reference ON bookings(booking_reference)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id)`);

    console.log('✅ Database tables created successfully!');
    
  } catch (error) {
    console.error('❌ Error setting up database:', error);
  } finally {
    client.release();
  }
};

// Run the setup
createTables().then(() => {
  console.log('🎉 Database setup completed!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Database setup failed:', error);
  process.exit(1);
});