const pool = require('../config/database');
const bcrypt = require('bcryptjs');

const seedSampleData = async () => {
  const client = await pool.connect();
  
  try {
    console.log('🌱 Seeding sample data for testing...');
    
    await client.query('BEGIN');
    
    // Sample Users with different roles
    const users = [
      {
        first_name: 'John',
        last_name: 'Admin',
        email: 'admin@tanzaniabus.com',
        phone: '255712345678',
        password: 'admin123',
        role: 'admin',
        is_verified: true
      },
      {
        first_name: 'Mary',
        last_name: 'Agent',
        email: 'agent@tanzaniabus.com',
        phone: '255723456789',
        password: 'agent123',
        role: 'agent',
        is_verified: true
      },
      {
        first_name: 'James',
        last_name: 'Driver',
        email: 'driver@tanzaniabus.com',
        phone: '255734567890',
        password: 'driver123',
        role: 'driver',
        is_verified: true
      },
      {
        first_name: 'Grace',
        last_name: 'Conductor',
        email: 'conductor@tanzaniabus.com',
        phone: '255745678901',
        password: 'conductor123',
        role: 'conductor',
        is_verified: true
      },
      {
        first_name: 'Peter',
        last_name: 'Mwangi',
        email: 'peter@example.com',
        phone: '255756789012',
        password: 'passenger123',
        role: 'passenger',
        is_verified: true
      },
      {
        first_name: 'Sarah',
        last_name: 'Kimani',
        email: 'sarah@example.com',
        phone: '255767890123',
        password: 'passenger123',
        role: 'passenger',
        is_verified: true
      },
      {
        first_name: 'Michael',
        last_name: 'Juma',
        email: 'michael@example.com',
        phone: '255778901234',
        password: 'passenger123',
        role: 'passenger',
        is_verified: false
      }
    ];
    
    console.log('Creating sample users...');
    for (const user of users) {
      const password_hash = await bcrypt.hash(user.password, 12);
      
      await client.query(`
        INSERT INTO users (first_name, last_name, email, phone, password_hash, role, is_verified)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (email) DO NOTHING
      `, [user.first_name, user.last_name, user.email, user.phone, password_hash, user.role, user.is_verified]);
    }
    
    // Sample Routes
    const routes = [
      {
        route_name: 'Dar es Salaam to Arusha Express',
        origin: 'Dar es Salaam',
        destination: 'Arusha',
        distance_km: 640,
        estimated_duration_hours: 8.5,
        base_fare: 35000
      },
      {
        route_name: 'Mbeya to Mwanza Direct',
        origin: 'Mbeya',
        destination: 'Mwanza',
        distance_km: 850,
        estimated_duration_hours: 12,
        base_fare: 45000
      },
      {
        route_name: 'Dodoma to Moshi Highway',
        origin: 'Dodoma',
        destination: 'Moshi',
        distance_km: 420,
        estimated_duration_hours: 6,
        base_fare: 28000
      },
      {
        route_name: 'Iringa to Songea Route',
        origin: 'Iringa',
        destination: 'Songea',
        distance_km: 380,
        estimated_duration_hours: 5.5,
        base_fare: 22000
      },
      {
        route_name: 'Mwanza to Bukoba Coastal',
        origin: 'Mwanza',
        destination: 'Bukoba',
        distance_km: 290,
        estimated_duration_hours: 4.5,
        base_fare: 18000
      }
    ];
    
    console.log('Creating sample routes...');
    for (const route of routes) {
      await client.query(`
        INSERT INTO routes (route_name, origin, destination, distance_km, estimated_duration_hours, base_fare)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING
      `, [route.route_name, route.origin, route.destination, route.distance_km, route.estimated_duration_hours, route.base_fare]);
    }
    
    // Sample Buses
    const buses = [
      {
        bus_number: 'TB001',
        plate_number: 'T101ABC',
        bus_type: 'executive',
        capacity: 45,
        amenities: { wifi: true, ac: true, charging: true, entertainment: true }
      },
      {
        bus_number: 'TB002',
        plate_number: 'T102DEF',
        bus_type: 'normal',
        capacity: 52,
        amenities: { wifi: false, ac: true, charging: false, entertainment: false }
      },
      {
        bus_number: 'TB003',
        plate_number: 'T103GHI',
        bus_type: 'luxury',
        capacity: 35,
        amenities: { wifi: true, ac: true, charging: true, entertainment: true, meals: true }
      },
      {
        bus_number: 'TB004',
        plate_number: 'T104JKL',
        bus_type: 'executive',
        capacity: 48,
        amenities: { wifi: true, ac: true, charging: true, entertainment: false }
      },
      {
        bus_number: 'TB005',
        plate_number: 'T105MNO',
        bus_type: 'normal',
        capacity: 55,
        amenities: { wifi: false, ac: true, charging: false, entertainment: false }
      }
    ];
    
    console.log('Creating sample buses...');
    for (const bus of buses) {
      const busResult = await client.query(`
        INSERT INTO buses (bus_number, plate_number, bus_type, capacity, amenities)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (bus_number) DO NOTHING
        RETURNING id
      `, [bus.bus_number, bus.plate_number, bus.bus_type, bus.capacity, JSON.stringify(bus.amenities)]);
      
      // Create seats for this bus
      if (busResult.rows.length > 0) {
        const busId = busResult.rows[0].id;
        const seatsPerRow = bus.bus_type === 'luxury' ? 3 : 4;
        const rows = Math.ceil(bus.capacity / seatsPerRow);
        
        let seatNumber = 1;
        for (let row = 1; row <= rows; row++) {
          for (let col = 1; col <= seatsPerRow && seatNumber <= bus.capacity; col++) {
            await client.query(`
              INSERT INTO seats (bus_id, seat_number, row_number, column_number, seat_type)
              VALUES ($1, $2, $3, $4, $5)
              ON CONFLICT (bus_id, seat_number) DO NOTHING
            `, [
              busId,
              seatNumber.toString().padStart(2, '0'),
              row,
              col,
              bus.bus_type === 'luxury' ? 'premium' : 'standard'
            ]);
            seatNumber++;
          }
        }
      }
    }
    
    // Sample Schedules
    const routesResult = await client.query('SELECT id FROM routes LIMIT 3');
    const busesResult = await client.query('SELECT id FROM buses LIMIT 3');
    
    if (routesResult.rows.length > 0 && busesResult.rows.length > 0) {
      const schedules = [
        {
          route_id: routesResult.rows[0].id,
          bus_id: busesResult.rows[0].id,
          departure_time: '06:00',
          arrival_time: '14:30',
          days_of_week: [1, 2, 3, 4, 5, 6, 7],
          effective_from: '2024-01-01',
          fare_modifier: 1.0
        },
        {
          route_id: routesResult.rows[0].id,
          bus_id: busesResult.rows[1].id,
          departure_time: '14:00',
          arrival_time: '22:30',
          days_of_week: [1, 3, 5, 7],
          effective_from: '2024-01-01',
          fare_modifier: 1.2
        },
        {
          route_id: routesResult.rows[1].id,
          bus_id: busesResult.rows[2].id,
          departure_time: '08:00',
          arrival_time: '20:00',
          days_of_week: [1, 2, 3, 4, 5, 6, 7],
          effective_from: '2024-01-01',
          fare_modifier: 1.1
        }
      ];
      
      console.log('Creating sample schedules...');
      for (const schedule of schedules) {
        await client.query(`
          INSERT INTO schedules (route_id, bus_id, departure_time, arrival_time, days_of_week, effective_from, fare_modifier)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT DO NOTHING
        `, [
          schedule.route_id,
          schedule.bus_id,
          schedule.departure_time,
          schedule.arrival_time,
          schedule.days_of_week,
          schedule.effective_from,
          schedule.fare_modifier
        ]);
      }
    }
    
    // Sample Trips for next 7 days
    const schedulesResult = await client.query('SELECT * FROM schedules LIMIT 3');
    
    console.log('Creating sample trips...');
    for (const schedule of schedulesResult.rows) {
      for (let i = 0; i < 7; i++) {
        const tripDate = new Date();
        tripDate.setDate(tripDate.getDate() + i);
        
        const dayOfWeek = tripDate.getDay() || 7;
        
        if (schedule.days_of_week.includes(dayOfWeek)) {
          const departureDatetime = new Date(tripDate);
          const [depHour, depMin] = schedule.departure_time.split(':');
          departureDatetime.setHours(parseInt(depHour), parseInt(depMin), 0, 0);
          
          const arrivalDatetime = new Date(tripDate);
          const [arrHour, arrMin] = schedule.arrival_time.split(':');
          arrivalDatetime.setHours(parseInt(arrHour), parseInt(arrMin), 0, 0);
          
          if (arrivalDatetime < departureDatetime) {
            arrivalDatetime.setDate(arrivalDatetime.getDate() + 1);
          }
          
          const busCapacity = await client.query(
            'SELECT capacity FROM buses WHERE id = $1',
            [schedule.bus_id]
          );
          
          await client.query(`
            INSERT INTO trips (
              schedule_id, trip_date, departure_datetime, arrival_datetime, 
              available_seats, total_fare
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (schedule_id, trip_date) DO NOTHING
          `, [
            schedule.id,
            tripDate.toISOString().split('T')[0],
            departureDatetime,
            arrivalDatetime,
            busCapacity.rows[0]?.capacity || 45,
            35000
          ]);
        }
      }
    }
    
    // Sample Promo Codes
    const promoCodes = [
      {
        code: 'WELCOME10',
        description: 'Welcome discount for new users',
        discount_type: 'percentage',
        discount_value: 10,
        min_booking_amount: 20000,
        max_discount_amount: 5000,
        usage_limit: 100,
        valid_from: '2024-01-01',
        valid_until: '2024-12-31'
      },
      {
        code: 'STUDENT50',
        description: 'Student discount',
        discount_type: 'fixed',
        discount_value: 5000,
        min_booking_amount: 25000,
        usage_limit: 50,
        valid_from: '2024-01-01',
        valid_until: '2024-12-31'
      },
      {
        code: 'HOLIDAY20',
        description: 'Holiday special discount',
        discount_type: 'percentage',
        discount_value: 20,
        min_booking_amount: 30000,
        max_discount_amount: 10000,
        usage_limit: 200,
        valid_from: '2024-01-01',
        valid_until: '2024-12-31'
      }
    ];
    
    console.log('Creating sample promo codes...');
    for (const promo of promoCodes) {
      await client.query(`
        INSERT INTO promo_codes (
          code, description, discount_type, discount_value, min_booking_amount,
          max_discount_amount, usage_limit, valid_from, valid_until
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (code) DO NOTHING
      `, [
        promo.code,
        promo.description,
        promo.discount_type,
        promo.discount_value,
        promo.min_booking_amount,
        promo.max_discount_amount,
        promo.usage_limit,
        promo.valid_from,
        promo.valid_until
      ]);
    }
    
    await client.query('COMMIT');
    
    console.log('✅ Sample data seeded successfully!');
    console.log('\n📋 TEST ACCOUNTS:');
    console.log('🔑 Admin: admin@tanzaniabus.com / admin123');
    console.log('🔑 Agent: agent@tanzaniabus.com / agent123');
    console.log('🔑 Driver: driver@tanzaniabus.com / driver123');
    console.log('🔑 Conductor: conductor@tanzaniabus.com / conductor123');
    console.log('🔑 Passenger: peter@example.com / passenger123');
    console.log('🔑 Passenger: sarah@example.com / passenger123');
    console.log('\n🎫 PROMO CODES:');
    console.log('💰 WELCOME10 - 10% off for new users');
    console.log('💰 STUDENT50 - TZS 5,000 off for students');
    console.log('💰 HOLIDAY20 - 20% off holiday special');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error seeding sample data:', error);
  } finally {
    client.release();
  }
};

// Run the seeding
if (require.main === module) {
  seedSampleData().then(() => {
    console.log('🎉 Sample data seeding completed!');
    process.exit(0);
  }).catch(error => {
    console.error('💥 Sample data seeding failed:', error);
    process.exit(1);
  });
}

module.exports = seedSampleData;