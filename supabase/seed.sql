-- Medlivo Initial Seed Data (Doctors, Availability, and Verified Reviews)
-- Run after applying migrations 001, 002, and 003 in Supabase SQL Editor.

insert into public.doctors (
  id, full_name, specialty, qualification, experience_years,
  consultation_fee_pkr, clinic_name, clinic_address, city,
  rating, review_count, image_url, about, languages
) values
(
  'dr-ayesha-khan',
  'Dr. Ayesha Khan',
  'Cardiology',
  'MBBS, FCPS (Cardiology)',
  14,
  3500,
  'Shifa Heart & Medical Centre',
  'Plot 14, F-8 Markaz',
  'Islamabad',
  4.9,
  218,
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=600&q=80',
  'Senior consultant cardiologist specializing in preventive cardiology, hypertension management, echocardiography, and women''s cardiovascular health.',
  array['English', 'Urdu']
),
(
  'dr-bilal-ahmed',
  'Dr. Bilal Ahmed',
  'Dermatology',
  'MBBS, FCPS (Dermatology)',
  11,
  2500,
  'Gulberg Skin & Laser Clinic',
  '88-B, Main Boulevard, Gulberg III',
  'Lahore',
  4.8,
  174,
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=80',
  'Board-certified dermatologist treating acne, eczema, hair loss, and clinical skin allergies with evidence-based protocols.',
  array['English', 'Urdu', 'Punjabi']
),
(
  'dr-sana-tariq',
  'Dr. Sana Tariq',
  'Pediatrics',
  'MBBS, MRCPCH (UK), FCPS',
  12,
  2800,
  'Clifton Child Care Clinic',
  'Suite 204, Clifton Block 4',
  'Karachi',
  4.9,
  263,
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=600&q=80',
  'Dedicated pediatrician focusing on newborn care, childhood immunizations, nutrition counseling, and pediatric respiratory infections.',
  array['English', 'Urdu']
),
(
  'dr-usman-farooq',
  'Dr. Usman Farooq',
  'Orthopedics',
  'MBBS, MS (Orthopedics), FACS',
  16,
  4000,
  'DHA Ortho & Joint Care',
  'Commercial Lane 3, DHA Phase 5',
  'Lahore',
  4.7,
  142,
  'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=600&q=80',
  'Consultant orthopedic & sports injury surgeon experienced in knee arthroscopy, joint preservation, and fracture rehabilitation.',
  array['English', 'Urdu', 'Punjabi']
),
(
  'dr-hina-qureshi',
  'Dr. Hina Qureshi',
  'Neurology',
  'MBBS, FCPS (Neurology)',
  10,
  3200,
  'NeuroWellness Centre',
  'Saddar Medical Plaza, Bank Road',
  'Rawalpindi',
  4.8,
  119,
  'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=600&q=80',
  'Neurologist specializing in chronic migraine management, epilepsy care, neuropathy, and stroke rehabilitation.',
  array['English', 'Urdu']
),
(
  'dr-omer-saeed',
  'Dr. Omer Saeed',
  'General Medicine',
  'MBBS, FCPS (Medicine), MRCP',
  9,
  1800,
  'MedCare Family Polyclinic',
  'PECHS Block 6, Shahrah-e-Faisal',
  'Karachi',
  4.6,
  195,
  'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=600&q=80',
  'Internal medicine physician focused on diabetes care, thyroid disorders, seasonal fevers, and comprehensive preventive health checkups.',
  array['English', 'Urdu']
),
(
  'dr-mariam-zahid',
  'Dr. Mariam Zahid',
  'Ophthalmology',
  'MBBS, FCPS (Ophthalmology), FRCS',
  13,
  3000,
  'ClearSight Eye Institute',
  'Blue Area, Jinnah Avenue',
  'Islamabad',
  4.9,
  156,
  'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=600&q=80',
  'Consultant ophthalmologist offering LASIK evaluations, cataract microsurgery, glaucoma screening, and pediatric eye exams.',
  array['English', 'Urdu']
),
(
  'dr-danish-ali',
  'Dr. Danish Ali',
  'Pulmonology',
  'MBBS, FCPS (Pulmonology)',
  8,
  2200,
  'BreathWell Chest Clinic',
  'Johar Town, Block H2',
  'Lahore',
  4.7,
  88,
  'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=600&q=80',
  'Chest & respiratory specialist treating asthma, allergic bronchitis, sleep apnea, and post-infectious lung recovery.',
  array['English', 'Urdu', 'Punjabi']
)
on conflict (id) do nothing;

-- Upcoming availability slots relative to current_date
insert into public.availability (doctor_id, available_date, time_slots) values
  ('dr-ayesha-khan', current_date, array['10:00 AM', '11:30 AM', '04:00 PM', '05:30 PM']),
  ('dr-ayesha-khan', current_date + 1, array['09:30 AM', '12:00 PM', '03:30 PM']),
  ('dr-bilal-ahmed', current_date, array['12:00 PM', '02:30 PM', '06:00 PM']),
  ('dr-bilal-ahmed', current_date + 2, array['11:00 AM', '01:00 PM', '04:30 PM']),
  ('dr-sana-tariq', current_date + 1, array['10:00 AM', '11:00 AM', '05:00 PM', '06:30 PM']),
  ('dr-usman-farooq', current_date, array['03:00 PM', '04:30 PM', '06:00 PM']),
  ('dr-hina-qureshi', current_date + 1, array['10:00 AM', '12:30 PM', '04:00 PM']),
  ('dr-omer-saeed', current_date, array['09:00 AM', '10:30 AM', '01:00 PM', '07:00 PM']),
  ('dr-mariam-zahid', current_date + 1, array['11:00 AM', '01:00 PM', '03:30 PM']),
  ('dr-danish-ali', current_date, array['04:00 PM', '05:30 PM', '07:00 PM'])
on conflict (doctor_id, available_date) do nothing;

-- Initial verified patient reviews
insert into public.reviews (doctor_id, patient_name, rating, comment, verified_visit)
values
  ('dr-ayesha-khan', 'Tariq Mahmood', 5, 'Very thorough ECG evaluation and clear explanation of blood pressure medication. Zero rush.', true),
  ('dr-bilal-ahmed', 'Amina Khalid', 5, 'Explained my skincare routine simply without pushing unnecessary expensive products.', true),
  ('dr-sana-tariq', 'Maham Siddiqui', 5, 'So gentle with kids! She answered every vaccination question patiently.', true),
  ('dr-usman-farooq', 'Kamran Sheikh', 5, 'Recommended structured physiotherapy before surgery—my knee recovery has been great.', true);
