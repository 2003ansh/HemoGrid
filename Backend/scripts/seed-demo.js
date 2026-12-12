/**
 * Wipe Hemo_Grid collections and insert showcase demo data.
 *
 * Usage (from Backend/):
 *   npm run seed:demo
 *
 * Hospital login phone (also the local dev direct-login number):
 *   +919178662419
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { User } from '../src/modules/users/user.model.js';
import { Provider } from '../src/modules/providers/provider.model.js';
import { Donor } from '../src/modules/donors/donor.model.js';
import { EmergencyRequest } from '../src/modules/emergency-requests/request.model.js';
import { FacilityAvailability } from '../src/modules/hospitals/facility.model.js';
import { HospitalRequest } from '../src/modules/hospitals/hospital-request.model.js';
import {
  BloodResource,
  OxygenResource,
  IcuResource,
} from '../src/modules/resources/resource.models.js';
import {
  Allocation,
  DonorResponse,
} from '../src/modules/allocations/allocation.model.js';
import { Session } from '../src/modules/auth/session.model.js';
import { OtpChallenge } from '../src/modules/auth/otp.model.js';
import { AuditLog } from '../src/modules/admin/audit.model.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../.env') });

const HOSPITAL_PHONE = '+919178662419';

/** Bhubaneswar hub — [longitude, latitude] */
const HUB = [85.8245, 20.2961];

function point(lng, lat) {
  return { type: 'Point', coordinates: [lng, lat] };
}

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function wipe() {
  const collections = [
    User,
    Provider,
    Donor,
    EmergencyRequest,
    FacilityAvailability,
    HospitalRequest,
    BloodResource,
    OxygenResource,
    IcuResource,
    Allocation,
    DonorResponse,
    Session,
    OtpChallenge,
    AuditLog,
  ];
  for (const model of collections) {
    await model.deleteMany({});
  }
}

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Set it in Backend/.env');
  }

  await mongoose.connect(uri);
  console.log('Connected. Clearing collections…');
  await wipe();

  // --- Users ---
  const [
    hospitalUser,
    adminUser,
    patientPriya,
    patientRahul,
    patientAnanya,
    donorArjun,
    donorNeha,
    donorVikram,
    donorSneha,
    donorRohan,
    donorKavya,
    donorAmit,
    secondHospitalUser,
    bloodBankUser,
    thirdHospitalUser,
  ] = await User.create([
    {
      phone: HOSPITAL_PHONE,
      name: 'Dr. Suresh Patnaik',
      email: 'desk@carebridge.hospital',
      role: 'PROVIDER',
      status: 'ACTIVE',
      address: 'CareBridge Multispecialty, Janpath, Bhubaneswar',
      location: point(...HUB),
    },
    {
      phone: '+919900001111',
      name: 'HemoGrid Admin',
      email: 'admin@hemogrid.app',
      role: 'ADMIN',
      status: 'ACTIVE',
      address: 'HemoGrid Ops, Infocity, Bhubaneswar',
      location: point(85.81, 20.31),
    },
    {
      phone: '+919876543210',
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      role: 'USER',
      status: 'ACTIVE',
      address: 'Nayapalli, Bhubaneswar',
      location: point(85.812, 20.301),
      privacy: { sharePhoneWithProviders: true, appearInDonorSearch: true },
    },
    {
      phone: '+919811122233',
      name: 'Rahul Das',
      email: 'rahul.das@example.com',
      role: 'USER',
      status: 'ACTIVE',
      address: 'Patia, Bhubaneswar',
      location: point(85.835, 20.355),
    },
    {
      phone: '+919822233344',
      name: 'Ananya Mohanty',
      email: 'ananya.m@example.com',
      role: 'USER',
      status: 'ACTIVE',
      address: 'Saheed Nagar, Bhubaneswar',
      location: point(85.842, 20.29),
    },
    {
      phone: '+919833344455',
      name: 'Arjun Mehta',
      email: 'arjun.mehta@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Chandrasekharpur, Bhubaneswar',
      location: point(85.828, 20.33),
      privacy: { sharePhoneWithProviders: false, appearInDonorSearch: true },
    },
    {
      phone: '+919844455566',
      name: 'Neha Rout',
      email: 'neha.rout@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Unit-4, Bhubaneswar',
      location: point(85.835, 20.275),
      privacy: { sharePhoneWithProviders: true, appearInDonorSearch: true },
    },
    {
      phone: '+919855566677',
      name: 'Vikram Singh',
      email: 'vikram.singh@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Khandagiri, Bhubaneswar',
      location: point(85.78, 20.26),
    },
    {
      phone: '+919866677788',
      name: 'Sneha Priyadarshini',
      email: 'sneha.p@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Old Town, Bhubaneswar',
      location: point(85.855, 20.24),
    },
    {
      phone: '+919877788899',
      name: 'Rohan Jena',
      email: 'rohan.jena@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Bomikhal, Bhubaneswar',
      location: point(85.86, 20.28),
    },
    {
      phone: '+919888899900',
      name: 'Kavya Mishra',
      email: 'kavya.mishra@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Rasulgarh, Bhubaneswar',
      location: point(85.87, 20.3),
    },
    {
      phone: '+919899900011',
      name: 'Amit Behera',
      email: 'amit.behera@example.com',
      role: 'DONOR',
      status: 'ACTIVE',
      address: 'Cuttack Road, Bhubaneswar',
      location: point(85.86, 20.32),
    },
    {
      phone: '+919911122233',
      name: 'Apollo Desk',
      email: 'ops@apollo-bbsr.example',
      role: 'PROVIDER',
      status: 'ACTIVE',
      address: 'Apollo Hospitals, Sainik School Rd',
      location: point(85.81, 20.305),
    },
    {
      phone: '+919922233344',
      name: 'RedCross Blood Bank',
      email: 'bank@redcross-bbsr.example',
      role: 'PROVIDER',
      status: 'ACTIVE',
      address: 'Indian Red Cross, Unit-9, Bhubaneswar',
      location: point(85.82, 20.285),
    },
    {
      phone: '+919933344455',
      name: 'AIIMS Desk',
      email: 'ops@aiims-bbsr.example',
      role: 'PROVIDER',
      status: 'ACTIVE',
      address: 'AIIMS Bhubaneswar, Sijua',
      location: point(85.79, 20.22),
    },
  ]);

  // --- Providers ---
  const [careBridge, apollo, redCross, aiims] = await Provider.create([
    {
      user: hospitalUser._id,
      category: 'HOSPITAL',
      name: 'CareBridge Multispecialty Hospital',
      address: 'Plot 12, Janpath, Near Master Canteen, Bhubaneswar, Odisha 751001',
      location: point(...HUB),
      verificationStatus: 'VERIFIED',
      verificationNote: 'Demo seed — verified for showcase',
      documents: [
        {
          documentType: 'Hospital registration',
          originalName: 'carebridge-registration.pdf',
        },
      ],
    },
    {
      user: secondHospitalUser._id,
      category: 'HOSPITAL',
      name: 'Apollo Hospitals Bhubaneswar',
      address: 'Plot No. 251, Sainik School Road, Bhubaneswar, Odisha 751005',
      location: point(85.81, 20.305),
      verificationStatus: 'VERIFIED',
      verificationNote: 'Demo seed',
    },
    {
      user: bloodBankUser._id,
      category: 'BLOOD_BANK',
      name: 'Red Cross Regional Blood Centre',
      address: 'Unit-9, Near AG Square, Bhubaneswar, Odisha 751022',
      location: point(85.82, 20.285),
      verificationStatus: 'VERIFIED',
      verificationNote: 'Demo seed',
    },
    {
      user: thirdHospitalUser._id,
      category: 'HOSPITAL',
      name: 'AIIMS Bhubaneswar',
      address: 'Sijua, Patrapada, Bhubaneswar, Odisha 751019',
      location: point(85.79, 20.22),
      verificationStatus: 'VERIFIED',
      verificationNote: 'Demo seed',
    },
  ]);

  // --- Facility beds / oxygen (hospital browser) ---
  await FacilityAvailability.create([
    {
      provider: careBridge._id,
      icuAvailable: 6,
      icuTotal: 12,
      wardAvailable: 18,
      wardTotal: 40,
      oxygenCylinders: 24,
      oxygenLiters: 1800,
    },
    {
      provider: apollo._id,
      icuAvailable: 3,
      icuTotal: 20,
      wardAvailable: 12,
      wardTotal: 60,
      oxygenCylinders: 40,
      oxygenLiters: 3200,
    },
    {
      provider: aiims._id,
      icuAvailable: 9,
      icuTotal: 30,
      wardAvailable: 25,
      wardTotal: 80,
      oxygenCylinders: 55,
      oxygenLiters: 5000,
    },
  ]);

  // --- Provider inventory (blood / ICU / oxygen resources) ---
  await BloodResource.create([
    { provider: careBridge._id, bloodGroup: 'O+', availableUnits: 22, reservedUnits: 2 },
    { provider: careBridge._id, bloodGroup: 'O-', availableUnits: 8, reservedUnits: 0 },
    { provider: careBridge._id, bloodGroup: 'A+', availableUnits: 14, reservedUnits: 1 },
    { provider: careBridge._id, bloodGroup: 'B+', availableUnits: 11, reservedUnits: 0 },
    { provider: careBridge._id, bloodGroup: 'AB+', availableUnits: 5, reservedUnits: 0 },
    { provider: redCross._id, bloodGroup: 'O+', availableUnits: 45, reservedUnits: 3 },
    { provider: redCross._id, bloodGroup: 'A+', availableUnits: 30, reservedUnits: 0 },
    { provider: redCross._id, bloodGroup: 'B+', availableUnits: 28, reservedUnits: 2 },
    { provider: redCross._id, bloodGroup: 'A-', availableUnits: 9, reservedUnits: 0 },
    { provider: apollo._id, bloodGroup: 'O+', availableUnits: 18, reservedUnits: 0 },
    { provider: apollo._id, bloodGroup: 'B-', availableUnits: 4, reservedUnits: 0 },
  ]);

  await IcuResource.create([
    {
      provider: careBridge._id,
      availableBeds: 6,
      reservedBeds: 0,
      totalBeds: 12,
      facilityCapabilities: ['Ventilator', 'Isolation', 'Cardiac monitoring'],
    },
    {
      provider: apollo._id,
      availableBeds: 3,
      reservedBeds: 1,
      totalBeds: 20,
      facilityCapabilities: ['Ventilator', 'Neonatal'],
    },
    {
      provider: aiims._id,
      availableBeds: 9,
      reservedBeds: 0,
      totalBeds: 30,
      facilityCapabilities: ['Trauma', 'Ventilator', 'Dialysis'],
    },
  ]);

  await OxygenResource.create([
    {
      provider: careBridge._id,
      supplyType: 'Medical oxygen cylinder',
      unit: 'CYLINDER',
      availableQuantity: 24,
      reservedQuantity: 0,
      capacity: 40,
    },
  ]);

  // --- Donors (for same-group matching demos) ---
  const lastDonationSafe = daysFromNow(-100);
  await Donor.create([
    {
      user: donorArjun._id,
      bloodGroup: 'O+',
      available: true,
      lastDonationDate: lastDonationSafe,
      verificationStatus: 'VERIFIED',
      location: point(85.828, 20.33),
    },
    {
      user: donorNeha._id,
      bloodGroup: 'O+',
      available: true,
      lastDonationDate: daysFromNow(-90),
      verificationStatus: 'VERIFIED',
      location: point(85.835, 20.275),
    },
    {
      user: donorVikram._id,
      bloodGroup: 'A+',
      available: true,
      lastDonationDate: daysFromNow(-120),
      verificationStatus: 'VERIFIED',
      location: point(85.78, 20.26),
    },
    {
      user: donorSneha._id,
      bloodGroup: 'B+',
      available: true,
      lastDonationDate: daysFromNow(-85),
      verificationStatus: 'VERIFIED',
      location: point(85.855, 20.24),
    },
    {
      user: donorRohan._id,
      bloodGroup: 'O-',
      available: true,
      lastDonationDate: daysFromNow(-110),
      verificationStatus: 'VERIFIED',
      location: point(85.86, 20.28),
    },
    {
      user: donorKavya._id,
      bloodGroup: 'AB+',
      available: false,
      lastDonationDate: daysFromNow(-20),
      verificationStatus: 'VERIFIED',
      location: point(85.87, 20.3),
    },
    {
      user: donorAmit._id,
      bloodGroup: 'O+',
      available: true,
      lastDonationDate: daysFromNow(-95),
      verificationStatus: 'VERIFIED',
      location: point(85.86, 20.32),
    },
  ]);

  // --- Emergency blood requests ---
  const [oPlusCritical, aPlusHigh, fulfilledOld] = await EmergencyRequest.create([
    {
      requester: patientPriya._id,
      category: 'BLOOD',
      quantity: 2,
      unit: 'UNIT',
      bloodGroup: 'O+',
      urgency: 'CRITICAL',
      requiredBy: hoursFromNow(6),
      expiresAt: daysFromNow(2),
      location: point(85.812, 20.301),
      address: 'Nayapalli Main Road, near Trident, Bhubaneswar',
      description: 'Urgent transfusion needed for trauma patient. Same-group O+ donors preferred.',
      status: 'MATCHING',
      allocatedQuantity: 0,
    },
    {
      requester: patientRahul._id,
      category: 'BLOOD',
      quantity: 1,
      unit: 'UNIT',
      bloodGroup: 'A+',
      urgency: 'HIGH',
      requiredBy: hoursFromNow(18),
      expiresAt: daysFromNow(3),
      location: point(85.835, 20.355),
      address: 'Infocity Square, Patia, Bhubaneswar',
      description: 'Scheduled surgery support — A+ units.',
      status: 'PENDING',
      allocatedQuantity: 0,
    },
    {
      requester: patientAnanya._id,
      category: 'BLOOD',
      quantity: 1,
      unit: 'UNIT',
      bloodGroup: 'B+',
      urgency: 'MEDIUM',
      requiredBy: daysFromNow(-1),
      expiresAt: daysFromNow(-0.5),
      location: point(85.842, 20.29),
      address: 'Saheed Nagar Market, Bhubaneswar',
      description: 'Earlier request — already fulfilled for demo history.',
      status: 'FULFILLED',
      allocatedQuantity: 1,
    },
  ]);

  // --- Hospital desk tickets (incoming for CareBridge) ---
  await HospitalRequest.create([
    {
      requester: patientPriya._id,
      provider: careBridge._id,
      resourceType: 'ICU',
      quantity: 1,
      unit: 'BED',
      note: 'Post-trauma ICU bed required tonight.',
      status: 'PENDING',
    },
    {
      requester: patientRahul._id,
      provider: careBridge._id,
      resourceType: 'OXYGEN',
      quantity: 2,
      unit: 'CYLINDER',
      note: 'Home oxygen support until admission.',
      status: 'PENDING',
    },
    {
      requester: patientAnanya._id,
      provider: careBridge._id,
      resourceType: 'GENERAL_WARD',
      quantity: 1,
      unit: 'BED',
      note: 'General ward bed for observation.',
      status: 'ACCEPTED',
      decisionReason: 'Bed allocated on floor 3.',
    },
    {
      requester: patientPriya._id,
      provider: apollo._id,
      resourceType: 'ICU',
      quantity: 1,
      unit: 'BED',
      note: 'Backup ICU request if CareBridge is full.',
      status: 'PENDING',
    },
  ]);

  console.log('\nDemo data ready.\n');
  console.log('────────────────────────────────────────');
  console.log(' HOSPITAL (your showcase account)');
  console.log(`  Phone: ${HOSPITAL_PHONE}`);
  console.log('  Name:  Dr. Suresh Patnaik');
  console.log('  Org:   CareBridge Multispecialty Hospital');
  console.log('  Role:  PROVIDER (VERIFIED)');
  console.log('  Tip:   Local NODE_ENV=development skips OTP for this phone.');
  console.log('────────────────────────────────────────');
  console.log(' Other useful phones');
  console.log('  Admin:          +919900001111');
  console.log('  Patient Priya:  +919876543210  (O+ CRITICAL request + ICU ticket)');
  console.log('  Patient Rahul:  +919811122233  (A+ request + oxygen ticket)');
  console.log('  Donor Arjun:    +919833344455  (O+ available)');
  console.log('  Donor Neha:     +919844455566  (O+ available)');
  console.log('────────────────────────────────────────');
  console.log(' Showcase flow');
  console.log('  1. Login as hospital → Hospital desk (pending ICU + oxygen).');
  console.log('  2. Login as Priya → Requests / Same-Group Matches for O+.');
  console.log('  3. Hospitals page → CareBridge, Apollo, AIIMS beds & oxygen.');
  console.log(`  Seed refs: bloodReq=${oPlusCritical._id} aPlus=${aPlusHigh._id} done=${fulfilledOld._id}`);
  console.log('────────────────────────────────────────\n');

  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
