import React, { useEffect, useState } from 'react';
import { Car, Users, Snowflake, Fuel, CheckCircle2, Sparkles } from 'lucide-react';
import { ApiClient } from '../../api/client';
import { SectionHeading } from '../common/SectionHeading';

export function CarFleetSection({ onSelectVehicle }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    let mounted = true;
    ApiClient.getCarFleet()
      .then((res) => {
        if (mounted && res?.success && Array.isArray(res.vehicles)) {
          setVehicles(res.vehicles);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  if (loading || vehicles.length === 0) {
    return null;
  }

  const categories = ['All', ...Array.from(new Set(vehicles.map(v => v.category).filter(Boolean)))];
  const filtered = selectedCategory === 'All'
    ? vehicles
    : vehicles.filter(v => v.category === selectedCategory);

  return (
    <div style={{ marginTop: '4rem', paddingTop: '3rem', borderTop: '1px solid var(--color-border)' }}>
      <SectionHeading
        eyebrow="Verified Fleet & Transparent Tariffs"
        eyebrowVariant="amber"
        title="Our Sanitized Fleet & Rental Tariff"
        subtitle="Well-maintained AC Sedans, Mountain SUVs, 4WD Hill Cruisers, and Pushback Tempo Travellers with experienced drivers."
      />

      {categories.length > 2 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2rem' }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '7px 16px',
                borderRadius: '999px',
                border: selectedCategory === cat ? 'none' : '1px solid var(--color-border)',
                backgroundColor: selectedCategory === cat ? 'var(--color-primary)' : '#FFFFFF',
                color: selectedCategory === cat ? '#FFFFFF' : 'var(--color-text-secondary)',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
        {filtered.map((car) => (
          <div
            key={car.id}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--color-border)',
              overflow: 'hidden',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
          >
            <div style={{ position: 'relative', aspectRatio: '16 / 10', backgroundColor: '#F1F5F9', overflow: 'hidden' }}>
              <img
                src={car.image_url}
                alt={car.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  backgroundColor: 'rgba(14, 34, 53, 0.88)',
                  color: '#FFFFFF',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700
                }}
              >
                {car.category}
              </span>
              <span
                style={{
                  position: 'absolute',
                  bottom: '12px',
                  right: '12px',
                  backgroundColor: '#059669',
                  color: '#FFFFFF',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                }}
              >
                ₹{Number(car.price_per_day || 0).toLocaleString('en-IN')} / day
              </span>
            </div>

            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                {car.name}
              </h3>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#F8FAFC', padding: '4px 8px', borderRadius: '6px' }}>
                  <Users size={13} color="var(--color-secondary)" /> {car.seats} Seater
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#F8FAFC', padding: '4px 8px', borderRadius: '6px' }}>
                  <Snowflake size={13} color="#0284C7" /> {car.ac_type}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#F8FAFC', padding: '4px 8px', borderRadius: '6px' }}>
                  <Fuel size={13} color="#059669" /> {car.fuel_type}
                </span>
              </div>

              {car.price_per_km > 0 && (
                <div style={{ fontSize: '0.82rem', color: '#B45309', fontWeight: 700, backgroundColor: '#FFFBEB', padding: '6px 10px', borderRadius: '6px', border: '1px solid #FDE68A' }}>
                  ₹{Number(car.price_per_km).toLocaleString('en-IN')}/km • {car.base_fare_label || 'Outstation & Local'}
                </div>
              )}

              {car.description && (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)', lineHeight: 1.55, flex: 1 }}>
                  {car.description}
                </p>
              )}

              <button
                type="button"
                onClick={() => onSelectVehicle && onSelectVehicle(car)}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--color-primary)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Sparkles size={15} color="#F4A340" />
                <span>Book {car.name.split('(')[0].trim()}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default CarFleetSection;
