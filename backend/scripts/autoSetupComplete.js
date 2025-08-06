const pool = require('../config/database');
const bcrypt = require('bcryptjs');

const setupCompleteSystem = async () => {
  const client = await pool.connect();
  
  try {
    console.log('🚀 Setting up complete bus booking system...');
    
    await client.query('BEGIN');
    
    // 1. Create admin user if not exists
    const adminPassword = await bcrypt.hash('admin123', 12);
    await client.query(`
      INSERT INTO users (first_name, last_name, email, phone, password_hash, role, is_verified)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (email) DO NOTHING
    `, ['System', 'Admin', 'admin@tanzaniabus.com', '255712345678', adminPassword, 'admin', true]);
    
    // 2. Create sample routes
    const routeInserts = [
      ['Dar es Salaam to Arusha Express', 'Dar es Salaam', 'Arusha', 640, 8.5, 35000],
      ['Mbeya to Mwanza Direct', 'Mbeya', 'Mwanza', 850, 12, 45000],
      ['Dodoma to Moshi Highway', 'Dodoma', 'Moshi', 420, 6, 28000],
      ['Iringa to Songea Route', 'Iringa', 'Songea', 380, 5.5, 22000]
    ];
    
    for (const route of routeInserts) {
      await client.query(`
        INSERT INTO routes (route_name, origin, destination, distance_km, estimated_duration_hours, base_fare)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING
      `, route);
    }
    
    // 3. Create buses with seats
    const busInserts = [
      ['TB001', 'T101ABC', 'executive', 45, { wifi: true, ac: true, charging: true, entertainment: true }],
      ['TB002', 'T102DEF', 'normal', 52, { wifi: false, ac: true, charging: false, entertainment: false }],
      ['TB003', 'T103GHI', 'luxury', 35, { wifi: true, ac: true, charging: true, entertainment: true, meals: true }]
    ];
    
    for (const bus of busInserts) {
      const busResult = await client.query(`
        INSERT INTO buses (bus_number, plate_number, bus_type, capacity, amenities)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (bus_number) DO NOTHING
        RETURNING id
      `, [bus[0], bus[1], bus[2], bus[3], JSON.stringify(bus[4])]);
      
      // Create seats for this bus
      if (busResult.rows.length > 0) {
        const busId = busResult.rows[0].id;
        const capacity = bus[3];
        const seatsPerRow = bus[2] === 'luxury' ? 3 : 4;
        const rows = Math.ceil(capacity / seatsPerRow);
        
        let seatNumber = 1;
        for (let row = 1; row <= rows; row++) {
          for (let col = 1; col <= seatsPerRow && seatNumber <= capacity; col++) {
            await client.query(`
              INSERT INTO seats (bus_id, seat_number, row_number, column_number, seat_type)
              VALUES ($1, $2, $3, $4, $5)
              ON CONFLICT (bus_id, seat_number) DO NOTHING
            `, [
              busId,
              seatNumber.toString().padStart(2, '0'),
              row,
              col,
              bus[2] === 'luxury' ? 'premium' : 'standard'
            ]);
            seatNumber++;
          }
        }
      }
    }
    
    // 4. Get route and bus IDs for schedules
    const routesResult = await client.query('SELECT id, origin, destination FROM routes ORDER BY created_at LIMIT 4');
    const busesResult = await client.query('SELECT id, bus_number FROM buses ORDER BY created_at LIMIT 3');
    
    if (routesResult.rows.length > 0 && busesResult.rows.length > 0) {
      // 5. Create schedules linking buses to routes
      const scheduleInserts = [
        [routesResult.rows[0].id, busesResult.rows[0].id, '06:00', '14:30', [1,2,3,4,5,6,7], '2024-01-01', null, 1.0],
        [routesResult.rows[0].id, busesResult.rows[1].id, '14:00', '22:30', [1,3,5,7], '2024-01-01', null, 1.2],
        [routesResult.rows[1].id, busesResult.rows[2].id, '08:00', '20:00', [1,2,3,4,5,6,7], '2024-01-01', null, 1.1]
      ];
      
      for (const schedule of scheduleInserts) {
        await client.query(`
          INSERT INTO schedules (route_id, bus_id, departure_time, arrival_time, days_of_week, effective_from, effective_until, fare_modifier)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT DO NOTHING
        `, schedule);
      }
      
      // 6. Generate trips for the next 30 days
      const schedulesResult = await client.query('SELECT * FROM schedules WHERE status = $1', ['active']);
      
      for (const schedule of schedulesResult.rows) {
        for (let i = 0; i < 30; i++) {
          const tripDate = new Date();
          tripDate.setDate(tripDate.getDate() + i);
          
          const dayOfWeek = tripDate.getDay() || 7; // Sunday = 7, Monday = 1, etc.
          
          if (schedule.days_of_week.includes(dayOfWeek)) {
            const departureDatetime = new Date(tripDate);
            const [depHour, depMin] = schedule.departure_time.split(':');
            departureDatetime.setHours(parseInt(depHour), parseInt(depMin), 0, 0);
            
            const arrivalDatetime = new Date(tripDate);
            const [arrHour, arrMin] = schedule.arrival_time.split(':');
            arrivalDatetime.setHours(parseInt(arrHour), parseInt(arrMin), 0, 0);
            
            // If arrival is next day
            if (arrivalDatetime < departureDatetime) {
              arrivalDatetime.setDate(arrivalDatetime.getDate() + 1);
            }
            
            // Get bus capacity
            const busCapacity = await client.query(
              'SELECT capacity FROM buses WHERE id = $1',
              [schedule.bus_id]
            );
            
            // Get route base fare
            const routeFare = await client.query(
              'SELECT base_fare FROM routes WHERE id = $1',
              [schedule.route_id]
            );
            
            const totalFare = (routeFare.rows[0]?.base_fare || 35000) * schedule.fare_modifier;
            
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
              totalFare
            ]);
          }
        }
      }
    }
    
    await client.query('COMMIT');
    
    console.log('✅ Complete system setup finished!');
    console.log('📋 SYSTEM READY:');
    console.log('  - Routes: Created');
    console.log('  - Buses: Created with seats');
    console.log('  - Schedules: Buses assigned to routes');
    console.log('  - Trips: Generated for next 30 days');
    console.log('  - Admin: admin@tanzaniabus.com / admin123');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error setting up system:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Run the setup
if (require.main === module) {
  setupCompleteSystem().then(() => {
    console.log('🎉 Complete system setup completed!');
    process.exit(0);
  }).catch(error => {
    console.error('💥 System setup failed:', error);
    process.exit(1);
  });
}

module.exports = setupCompleteSystem;